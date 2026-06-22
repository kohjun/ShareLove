ALTER TABLE `users`
    ADD COLUMN `ai_consent_at` DATETIME(3) NULL,
    ADD COLUMN `ai_consent_version` VARCHAR(40) NULL;
