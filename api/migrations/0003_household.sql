-- Casa compartilhada: cada pessoa continua com a sua conta e os seus dados; a casa só junta o que cada um decide mostrar.
ALTER TABLE users ADD COLUMN handle TEXT;                                   -- nome de usuário único (opcional), alternativa ao e-mail
CREATE UNIQUE INDEX idx_users_handle ON users (handle COLLATE NOCASE) WHERE handle IS NOT NULL;

CREATE TABLE households (
  id         TEXT PRIMARY KEY,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE household_members (
  household_id TEXT NOT NULL,
  user_id      TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('invited','active')),
  invited_by   TEXT,
  nickname     TEXT,                                                          -- como a pessoa aparece na visão da casa
  share        TEXT,                                                          -- JSON: o que esta pessoa compartilha (contas, cartões, categorias, detalhe)
  created_at   INTEGER NOT NULL,
  PRIMARY KEY (household_id, user_id)
);
CREATE INDEX idx_hm_user ON household_members (user_id, status);
