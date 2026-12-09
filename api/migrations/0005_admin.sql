-- Administração da CM: bloqueio de conta e Pro concedido pela equipe (com validade opcional).
-- Tudo o que a equipe faz fica em audit_log (action 'admin_*'); o painel não tem como alterar esse registro.
ALTER TABLE users ADD COLUMN blocked_at INTEGER;       -- conta bloqueada pela equipe (impede login e derruba sessões)
ALTER TABLE users ADD COLUMN blocked_reason TEXT;
ALTER TABLE users ADD COLUMN pro_until INTEGER;        -- fim do Pro concedido (ms UTC); NULL = sem fim
ALTER TABLE users ADD COLUMN pro_note TEXT;            -- motivo da concessão
