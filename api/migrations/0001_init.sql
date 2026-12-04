-- CM Finanças · esquema do banco (Cloudflare D1 / SQLite)
--
-- Convenções
--  * Valores em dinheiro: INTEGER em centavos (colunas *_cents). Nunca REAL.
--  * Datas: TEXT ISO (YYYY-MM-DD) para dias e YYYY-MM para competências.
--    Carimbos de tempo (updated_at, created_at...): INTEGER em milissegundos UTC.
--  * Ids são TEXT gerados pelo cliente (o app funciona offline), por isso a chave
--    primária das tabelas de dados é (user_id, id).
--  * Isolamento: TODA consulta de dados filtra por user_id.
--  * Sincronização: cada tabela de dados tem seq (contador por usuário, atribuído
--    pelo servidor), updated_at (relógio do cliente, resolve conflitos por "última
--    escrita vence") e deleted_at (exclusão lógica, para propagar a outros aparelhos).
--  * Sem FOREIGN KEY entre tabelas de dados: o sync pode entregar linhas fora de
--    ordem. A integridade é verificada pelas consultas de v_integridade_* e pelos
--    testes. FKs só existem nas tabelas de autenticação.
--  * extra: JSON com os campos raros/evolutivos do modelo do app, para o esquema
--    não precisar mudar a cada novo atributo.

-- ---------------------------------------------------------------- autenticação
CREATE TABLE users (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name        TEXT,
  plan        TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro')),
  password_hash TEXT,                              -- pbkdf2$iterações$sal$hash
  seq         INTEGER NOT NULL DEFAULT 0,          -- último seq de sync emitido
  created_at  INTEGER NOT NULL,
  deleted_at  INTEGER                              -- exclusão da conta (LGPD)
);

CREATE TABLE auth_failures (                       -- tentativas de login erradas (trava por e-mail)
  email       TEXT NOT NULL COLLATE NOCASE,
  at          INTEGER NOT NULL
);
CREATE INDEX idx_auth_failures ON auth_failures (email, at);

CREATE TABLE login_codes (                         -- login sem senha (código por e-mail)
  email       TEXT NOT NULL COLLATE NOCASE,
  code_hash   TEXT NOT NULL,
  expires_at  INTEGER NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (email, created_at)
);
CREATE INDEX idx_login_codes_exp ON login_codes (expires_at);

CREATE TABLE sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,                -- SHA-256 do token; o token nunca é guardado
  device      TEXT,
  created_at  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  revoked_at  INTEGER
);
CREATE INDEX idx_sessions_user ON sessions (user_id);

CREATE TABLE subscriptions (                       -- fonte da verdade do plano Pro
  user_id             TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan                TEXT NOT NULL CHECK (plan IN ('free','pro')),
  status              TEXT NOT NULL CHECK (status IN ('active','trialing','past_due','canceled')),
  provider            TEXT,                        -- ex.: hotmart, stripe
  provider_ref        TEXT,
  current_period_end  INTEGER,
  updated_at          INTEGER NOT NULL
);

CREATE TABLE audit_log (                           -- trilha de eventos sensíveis (login, exportação, exclusão)
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   TEXT,
  at        INTEGER NOT NULL,
  action    TEXT NOT NULL,
  detail    TEXT
);
CREATE INDEX idx_audit_user ON audit_log (user_id, at);

-- ------------------------------------------------------------------- dados
-- Colunas de sincronização repetidas em todas as tabelas de dados:
--   user_id, id, seq, updated_at, deleted_at, extra

CREATE TABLE people (                              -- modo casal/família
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT NOT NULL,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE accounts (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT NOT NULL,
  bank TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('corrente','poupanca','carteira','investimento')),
  color TEXT,
  initial_cents INTEGER NOT NULL DEFAULT 0,        -- saldo inicial
  owner_id TEXT,                                   -- people.id ('comum' = compartilhada)
  is_mei INTEGER NOT NULL DEFAULT 0 CHECK (is_mei IN (0,1)),
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE cards (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT NOT NULL,
  bank TEXT, brand TEXT, last4 TEXT,
  limit_cents INTEGER NOT NULL CHECK (limit_cents >= 0),
  closing_day INTEGER NOT NULL CHECK (closing_day BETWEEN 1 AND 31),
  due_day INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  pay_account_id TEXT,                             -- conta que paga a fatura
  color TEXT,
  owner_id TEXT,
  revolving_rate REAL,                             -- juros do rotativo, % ao mês
  is_corporate INTEGER NOT NULL DEFAULT 0 CHECK (is_corporate IN (0,1)),
  extra TEXT,                                      -- anuidade, cartões adicionais
  seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE purchases (                           -- compras no cartão (geram parcelas)
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  date TEXT NOT NULL,
  description TEXT NOT NULL,
  total_cents INTEGER NOT NULL,
  installments INTEGER NOT NULL DEFAULT 1 CHECK (installments BETWEEN 1 AND 99),
  category TEXT,
  is_refund INTEGER NOT NULL DEFAULT 0 CHECK (is_refund IN (0,1)),
  import_batch_id TEXT,
  external_id TEXT,                                -- id do banco (FITID) para evitar duplicidade
  extra TEXT,                                      -- tags, divisão, portador, anexo, antecipação...
  seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX idx_purchases_card_date ON purchases (user_id, card_id, date);
CREATE UNIQUE INDEX uq_purchases_external ON purchases (user_id, card_id, external_id)
  WHERE external_id IS NOT NULL AND deleted_at IS NULL;

CREATE TABLE transactions (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  date TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,                   -- positivo = entrada, negativo = saída
  category TEXT,
  account_id TEXT NOT NULL,
  is_business INTEGER CHECK (is_business IN (0,1)),-- NULL = herda da conta (MEI ou pessoal)
  kind TEXT NOT NULL DEFAULT 'normal'              -- derivado das marcações; serve para somar sem ler o JSON
       CHECK (kind IN ('normal','transfer','invoice_payment','investment','reimbursement','owner_draw')),
  transfer_group TEXT,                             -- as duas pernas de uma transferência
  invoice_card_id TEXT, invoice_month TEXT,        -- pagamento de fatura
  recurrence_id TEXT, recurrence_month TEXT,       -- ocorrência de recorrência confirmada
  debt_id TEXT,
  client_id TEXT,                                  -- cliente do MEI
  import_batch_id TEXT,
  external_id TEXT,
  extra TEXT,                                      -- tags, divisão, anexo, nota fiscal, estorno...
  seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX idx_tx_account_date ON transactions (user_id, account_id, date);
CREATE INDEX idx_tx_date ON transactions (user_id, date);
CREATE INDEX idx_tx_seq ON transactions (user_id, seq);
CREATE INDEX idx_tx_transfer ON transactions (user_id, transfer_group) WHERE transfer_group IS NOT NULL;
CREATE UNIQUE INDEX uq_tx_external ON transactions (user_id, account_id, external_id)
  WHERE external_id IS NOT NULL AND deleted_at IS NULL;

CREATE TABLE invoices (                            -- situação de cada fatura de cartão (competência = mês de fechamento)
  user_id TEXT NOT NULL, id TEXT NOT NULL,         -- id = '<card_id>|<YYYY-MM>'
  card_id TEXT NOT NULL,
  ref_month TEXT NOT NULL,
  paid INTEGER NOT NULL DEFAULT 0 CHECK (paid IN (0,1)),
  paid_on TEXT,
  account_id TEXT,
  payment_tx_id TEXT,
  extra TEXT,                                      -- pagamento parcial, rotativo
  seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX idx_invoices_card ON invoices (user_id, card_id, ref_month);

CREATE TABLE recurrences (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('in','out')),
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  category TEXT, account_id TEXT,
  day INTEGER NOT NULL CHECK (day BETWEEN 1 AND 31),
  start_month TEXT, end_month TEXT,
  is_variable INTEGER NOT NULL DEFAULT 0 CHECK (is_variable IN (0,1)),
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE debts (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT, creditor TEXT,
  installments INTEGER NOT NULL CHECK (installments >= 1),
  installment_cents INTEGER NOT NULL CHECK (installment_cents >= 0),
  monthly_rate REAL NOT NULL DEFAULT 0,            -- % ao mês
  due_day INTEGER, account_id TEXT,
  paid_before INTEGER NOT NULL DEFAULT 0,          -- parcelas pagas antes de usar o app
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE investments (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT, institution TEXT,
  invested_cents INTEGER NOT NULL DEFAULT 0,
  current_cents INTEGER NOT NULL DEFAULT 0,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE investment_history (                  -- valor ao fim de cada mês, para o patrimônio no tempo
  user_id TEXT NOT NULL, id TEXT NOT NULL,         -- id = '<investment_id>|<YYYY-MM>'
  investment_id TEXT NOT NULL,
  month TEXT NOT NULL,
  value_cents INTEGER NOT NULL,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX idx_invhist ON investment_history (user_id, investment_id, month);

CREATE TABLE goals (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT NOT NULL,
  target_cents INTEGER NOT NULL CHECK (target_cents > 0),
  current_cents INTEGER NOT NULL DEFAULT 0,
  deadline TEXT,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE budgets (                             -- limite mensal por categoria
  user_id TEXT NOT NULL, id TEXT NOT NULL,         -- id = categoria
  limit_cents INTEGER NOT NULL CHECK (limit_cents >= 0),
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

-- MEI (plano Pro) -------------------------------------------------------------
CREATE TABLE mei_clients (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT NOT NULL, document TEXT,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE mei_receivables (                     -- cobranças a receber
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  client_id TEXT,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  due_date TEXT NOT NULL,
  invoice_number TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','received')),
  tx_id TEXT,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX idx_recv_status ON mei_receivables (user_id, status, due_date);

CREATE TABLE mei_das (                             -- DAS pago por competência
  user_id TEXT NOT NULL, id TEXT NOT NULL,         -- id = YYYY-MM
  tx_id TEXT, paid_on TEXT,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

-- Diversos --------------------------------------------------------------------
CREATE TABLE appointments (                        -- consultorias agendadas com a CM
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  date TEXT NOT NULL, time TEXT, topic TEXT, contact TEXT, notes TEXT,
  status TEXT NOT NULL DEFAULT 'requested',
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE consents (                            -- consentimentos LGPD para compartilhar dados com a CM
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  granted_on TEXT NOT NULL,
  scopes TEXT NOT NULL,                            -- JSON: blocos de dados autorizados
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  revoked_on TEXT,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE settings (                            -- preferências do app, perfil do MEI, flags (JSON por chave)
  user_id TEXT NOT NULL, id TEXT NOT NULL,         -- id = 'prefs' | 'mei' | 'app'
  value TEXT NOT NULL,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

-- Anexos: o arquivo fica no R2; aqui só os metadados.
CREATE TABLE attachments (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  owner_kind TEXT NOT NULL CHECK (owner_kind IN ('transaction','purchase')),
  owner_id TEXT NOT NULL,
  filename TEXT, mime TEXT, size_bytes INTEGER,
  r2_key TEXT NOT NULL,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

-- Importação de extratos --------------------------------------------------------
CREATE TABLE import_batches (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('ofx','csv','manual_backup')),
  filename TEXT,
  target_kind TEXT NOT NULL CHECK (target_kind IN ('account','card')),
  target_id TEXT NOT NULL,
  rows_total INTEGER NOT NULL DEFAULT 0,
  rows_new INTEGER NOT NULL DEFAULT 0,
  rows_duplicate INTEGER NOT NULL DEFAULT 0,
  rows_skipped INTEGER NOT NULL DEFAULT 0,
  period_from TEXT, period_to TEXT,
  undone_at INTEGER,                               -- importação desfeita
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE import_rules (                        -- o app aprende: "UBER *TRIP" -> Transporte
  user_id TEXT NOT NULL, id TEXT NOT NULL,         -- id = descrição normalizada
  pattern TEXT NOT NULL,
  category TEXT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1,
  extra TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
  PRIMARY KEY (user_id, id)
);

-- Sync: leitura incremental (WHERE user_id = ? AND seq > ?)
CREATE INDEX idx_seq_accounts ON accounts (user_id, seq);
CREATE INDEX idx_seq_cards ON cards (user_id, seq);
CREATE INDEX idx_seq_purchases ON purchases (user_id, seq);
CREATE INDEX idx_seq_invoices ON invoices (user_id, seq);
CREATE INDEX idx_seq_recurrences ON recurrences (user_id, seq);
CREATE INDEX idx_seq_debts ON debts (user_id, seq);
CREATE INDEX idx_seq_investments ON investments (user_id, seq);
CREATE INDEX idx_seq_invhist ON investment_history (user_id, seq);
CREATE INDEX idx_seq_goals ON goals (user_id, seq);
CREATE INDEX idx_seq_budgets ON budgets (user_id, seq);
CREATE INDEX idx_seq_people ON people (user_id, seq);
CREATE INDEX idx_seq_mei_clients ON mei_clients (user_id, seq);
CREATE INDEX idx_seq_mei_recv ON mei_receivables (user_id, seq);
CREATE INDEX idx_seq_mei_das ON mei_das (user_id, seq);
CREATE INDEX idx_seq_appointments ON appointments (user_id, seq);
CREATE INDEX idx_seq_consents ON consents (user_id, seq);
CREATE INDEX idx_seq_settings ON settings (user_id, seq);
CREATE INDEX idx_seq_attachments ON attachments (user_id, seq);
CREATE INDEX idx_seq_import_batches ON import_batches (user_id, seq);
CREATE INDEX idx_seq_import_rules ON import_rules (user_id, seq);

-- ------------------------------------------------------------------ views
-- Saldo de cada conta = saldo inicial + soma dos lançamentos não excluídos.
CREATE VIEW v_account_balance AS
SELECT a.user_id, a.id AS account_id, a.name,
       a.initial_cents + COALESCE(SUM(t.amount_cents), 0) AS balance_cents
FROM accounts a
LEFT JOIN transactions t
       ON t.user_id = a.user_id AND t.account_id = a.id AND t.deleted_at IS NULL
WHERE a.deleted_at IS NULL
GROUP BY a.user_id, a.id;

-- Receitas e despesas por mês: ignora transferências, pagamentos de fatura,
-- aplicações, reembolsos e retiradas, e lançamentos do MEI (is_business ou conta MEI).
CREATE VIEW v_monthly_flow AS
SELECT t.user_id, substr(t.date, 1, 7) AS month,
       SUM(CASE WHEN t.amount_cents > 0 THEN t.amount_cents ELSE 0 END) AS income_cents,
       -SUM(CASE WHEN t.amount_cents < 0 THEN t.amount_cents ELSE 0 END) AS expense_cents
FROM transactions t
JOIN accounts a ON a.user_id = t.user_id AND a.id = t.account_id
WHERE t.deleted_at IS NULL AND t.kind = 'normal'
  AND COALESCE(t.is_business, a.is_mei) = 0
GROUP BY t.user_id, substr(t.date, 1, 7);

-- Verificações de integridade (devem retornar zero linhas).
CREATE VIEW v_integridade_orfaos AS
SELECT 'transactions.account_id' AS regra, t.user_id, t.id FROM transactions t
  WHERE t.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.user_id = t.user_id AND a.id = t.account_id AND a.deleted_at IS NULL)
UNION ALL
SELECT 'purchases.card_id', p.user_id, p.id FROM purchases p
  WHERE p.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM cards c WHERE c.user_id = p.user_id AND c.id = p.card_id AND c.deleted_at IS NULL)
UNION ALL
SELECT 'cards.pay_account_id', c.user_id, c.id FROM cards c
  WHERE c.deleted_at IS NULL AND c.pay_account_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.user_id = c.user_id AND a.id = c.pay_account_id AND a.deleted_at IS NULL)
UNION ALL
SELECT 'investment_history.investment_id', h.user_id, h.id FROM investment_history h
  WHERE h.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM investments i WHERE i.user_id = h.user_id AND i.id = h.investment_id AND i.deleted_at IS NULL);

-- Transferências devem ter exatamente duas pernas que somam zero.
CREATE VIEW v_integridade_transferencias AS
SELECT user_id, transfer_group, COUNT(*) AS pernas, SUM(amount_cents) AS soma_cents
FROM transactions
WHERE deleted_at IS NULL AND transfer_group IS NOT NULL
GROUP BY user_id, transfer_group
HAVING COUNT(*) <> 2 OR SUM(amount_cents) <> 0;
