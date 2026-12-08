-- Listas compartilhadas da casa (lista de mercado). Cada item carrega a hora da última edição, e o servidor junta
-- as edições de várias pessoas item a item, sem uma sobrescrever a outra.
CREATE TABLE household_lists (
  id           TEXT PRIMARY KEY,
  household_id TEXT NOT NULL,
  name         TEXT NOT NULL,
  items        TEXT NOT NULL DEFAULT '[]',
  created_by   TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  deleted_at   INTEGER
);
CREATE INDEX idx_hl_house ON household_lists (household_id, deleted_at);
