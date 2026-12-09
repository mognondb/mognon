-- Verificação em duas etapas (TOTP) para a equipe da CM e quem quiser ativar: segredo do app autenticador,
-- códigos de recuperação (guardados só como hash) e o último período aceito (impede reusar o mesmo código).
ALTER TABLE users ADD COLUMN totp_secret TEXT;
ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN totp_last INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN totp_recovery TEXT;
