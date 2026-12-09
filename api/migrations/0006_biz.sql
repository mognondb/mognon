-- Negócio compartilhado (MEI em sociedade): cada sócio continua com a sua conta, o seu CNPJ e os seus dados;
-- o quadro junta só as receitas e despesas do MEI que cada um decide mostrar. Separado da casa: a mesma pessoa
-- pode estar numa casa e num negócio ao mesmo tempo.
CREATE TABLE biz_groups (
  id         TEXT PRIMARY KEY,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE biz_members (
  biz_id     TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('invited','active')),
  invited_by TEXT,
  nickname   TEXT,                                                            -- como o sócio aparece no quadro
  share      TEXT,                                                            -- JSON: {detail}
  created_at INTEGER NOT NULL,
  PRIMARY KEY (biz_id, user_id)
);
CREATE INDEX idx_bm_user ON biz_members (user_id, status);
