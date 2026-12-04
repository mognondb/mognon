-- Tipo de conta: 'independente' (só o dono acessa) ou 'acompanhada' (acesso compartilhado entre o cliente e a CM).
ALTER TABLE users ADD COLUMN kind TEXT NOT NULL DEFAULT 'independente' CHECK (kind IN ('independente','acompanhada'));
ALTER TABLE users ADD COLUMN cm_access INTEGER NOT NULL DEFAULT 0;   -- 1 = a equipe da CM pode abrir os dados (o cliente pode revogar)
