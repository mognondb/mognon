-- O Que Resta: banco da mesa de jogo, no mesmo projeto Supabase do caderno.
-- 1) Troque as duas palavras no fim do arquivo (código da mesa e código do mestre).
-- 2) Cole tudo em SQL Editor › New query e clique em Run.
-- Não mexe nas tabelas do caderno nem na configuração de login dele.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.rpg_config (
  id int primary key check (id = 1),
  codigo_mesa text not null,
  codigo_mestre text not null
);
create table if not exists public.rpg_jogadores (
  id uuid primary key default extensions.gen_random_uuid(),
  nome text not null,
  senha text not null,
  mestre boolean not null default false,
  erros int not null default 0,
  bloqueado_ate timestamptz
);
create unique index if not exists rpg_jogadores_nome on public.rpg_jogadores (lower(nome));
create table if not exists public.rpg_sessoes (
  token uuid primary key default extensions.gen_random_uuid(),
  jogador uuid not null references public.rpg_jogadores(id) on delete cascade,
  criada timestamptz not null default now()
);
create table if not exists public.rpg_docs (
  caminho text primary key,
  data jsonb not null default '{}'::jsonb,
  atualizado timestamptz not null default now()
);

-- Ninguém acessa as tabelas diretamente: tudo passa pelas funções abaixo.
alter table public.rpg_config enable row level security;
alter table public.rpg_jogadores enable row level security;
alter table public.rpg_sessoes enable row level security;
alter table public.rpg_docs enable row level security;
revoke all on public.rpg_config, public.rpg_jogadores, public.rpg_sessoes, public.rpg_docs from anon, authenticated;

-- Entrar ou criar conta
create or replace function public.rpg_entrar(p_nome text, p_senha text, p_codigo text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare j rpg_jogadores; c rpg_config; t uuid; chefe boolean;
begin
  p_nome := btrim(coalesce(p_nome, ''));
  if length(p_nome) < 2 or length(p_nome) > 30 or length(coalesce(p_senha, '')) < 4 or length(p_senha) > 72 then
    return jsonb_build_object('erro', 'Nome com 2 a 30 letras e senha com pelo menos 4.');
  end if;
  if p_codigo is null then
    select * into j from rpg_jogadores where lower(nome) = lower(p_nome) for update;
    if j.id is null then return jsonb_build_object('erro', 'Nome ou senha não conferem.'); end if;
    if j.bloqueado_ate > now() then return jsonb_build_object('erro', 'Muitas tentativas. Espere 15 minutos.'); end if;
    if j.senha <> crypt(p_senha, j.senha) then
      update rpg_jogadores set erros = case when erros >= 4 then 0 else erros + 1 end,
        bloqueado_ate = case when erros >= 4 then now() + interval '15 minutes' else null end where id = j.id;
      return jsonb_build_object('erro', 'Nome ou senha não conferem.');
    end if;
    update rpg_jogadores set erros = 0, bloqueado_ate = null where id = j.id;
  else
    select * into c from rpg_config where id = 1;
    if c.id is null or crypt('TROQUE-codigo-do-mestre', c.codigo_mestre) = c.codigo_mestre then
      return jsonb_build_object('erro', 'A mesa ainda não foi configurada: troque os códigos no SQL.');
    end if;
    if crypt(p_codigo, c.codigo_mestre) = c.codigo_mestre then chefe := true;
    elsif crypt(p_codigo, c.codigo_mesa) = c.codigo_mesa then chefe := false;
    else perform pg_sleep(1); return jsonb_build_object('erro', 'Código da mesa não confere.'); end if;
    if (select count(*) from rpg_jogadores) >= 40 then return jsonb_build_object('erro', 'A mesa está cheia.'); end if;
    if exists (select 1 from rpg_jogadores where lower(nome) = lower(p_nome)) then
      return jsonb_build_object('erro', 'Esse nome já existe. Escolha outro ou use Entrar.');
    end if;
    insert into rpg_jogadores (nome, senha, mestre) values (p_nome, crypt(p_senha, gen_salt('bf')), chefe) returning * into j;
  end if;
  insert into rpg_sessoes (jogador) values (j.id) returning token into t;
  return jsonb_build_object('token', t, 'id', j.id, 'nome', j.nome, 'mestre', j.mestre);
end $$;

create or replace function public.rpg_quem(p_token uuid) returns public.rpg_jogadores
language sql security definer set search_path = public as $$
  select j.* from rpg_sessoes s join rpg_jogadores j on j.id = s.jogador
  where s.token = p_token and s.criada > now() - interval '180 days'
$$;

-- Ler: o mestre vê tudo; o jogador vê a própria ficha e o que é da mesa
create or replace function public.rpg_ler(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare j rpg_jogadores;
begin
  j := rpg_quem(p_token);
  if j.id is null then return jsonb_build_object('erro', 'sessao'); end if;
  return jsonb_build_object('docs', coalesce((select jsonb_object_agg(d.caminho, d.data) from rpg_docs d
    where j.mestre or d.caminho like 'mesa/%' or d.caminho = 'fichas/' || j.id), '{}'::jsonb));
end $$;

-- Gravar: o mestre grava tudo; o jogador só a própria ficha
create or replace function public.rpg_gravar(p_token uuid, p_caminho text, p_data jsonb, p_juntar boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare j rpg_jogadores;
begin
  j := rpg_quem(p_token);
  if j.id is null then return jsonb_build_object('erro', 'sessao'); end if;
  if p_caminho !~ '^(fichas|mesa|mestre)/[a-z0-9-]{1,40}$' or jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 60000 then
    return jsonb_build_object('erro', 'invalido');
  end if;
  if not j.mestre and p_caminho <> 'fichas/' || j.id then return jsonb_build_object('erro', 'proibido'); end if;
  insert into rpg_docs (caminho, data) values (p_caminho, p_data)
  on conflict (caminho) do update set data = case when p_juntar then rpg_docs.data || excluded.data else excluded.data end, atualizado = now();
  if pg_column_size((select data from rpg_docs where caminho = p_caminho)) > 60000 then raise exception 'grande demais'; end if;
  return '{}'::jsonb;
end $$;

create or replace function public.rpg_apagar(p_token uuid, p_caminho text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare j rpg_jogadores;
begin
  j := rpg_quem(p_token);
  if j.id is null then return jsonb_build_object('erro', 'sessao'); end if;
  if not j.mestre then return jsonb_build_object('erro', 'proibido'); end if;
  delete from rpg_docs where caminho = p_caminho;
  return '{}'::jsonb;
end $$;

revoke all on function public.rpg_quem(uuid) from public, anon, authenticated;
grant execute on function public.rpg_entrar(text, text, text), public.rpg_ler(uuid),
  public.rpg_gravar(uuid, text, jsonb, boolean), public.rpg_apagar(uuid, text) to anon, authenticated;

-- ▼▼▼ TROQUE AQUI antes de rodar ▼▼▼
-- código da mesa: você passa aos jogadores. código do mestre: só seu (use um longo).
insert into public.rpg_config (id, codigo_mesa, codigo_mestre)
values (1,
  extensions.crypt('TROQUE-codigo-da-mesa', extensions.gen_salt('bf')),
  extensions.crypt('TROQUE-codigo-do-mestre', extensions.gen_salt('bf')))
on conflict (id) do update set codigo_mesa = excluded.codigo_mesa, codigo_mestre = excluded.codigo_mestre;
