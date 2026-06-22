ALTER TABLE `users`
    ADD COLUMN `terms_accepted_at` DATETIME(3) NULL,
    ADD COLUMN `privacy_accepted_at` DATETIME(3) NULL,
    ADD COLUMN `legal_version` VARCHAR(40) NULL;
