ALTER TABLE `reports`
    DROP FOREIGN KEY `reports_reporter_id_fkey`,
    DROP FOREIGN KEY `reports_reported_id_fkey`;

ALTER TABLE `reports`
    MODIFY `reporter_id` VARCHAR(191) NULL,
    MODIFY `reported_id` VARCHAR(191) NULL;

ALTER TABLE `reports`
    ADD CONSTRAINT `reports_reporter_id_fkey`
        FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`)
        ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT `reports_reported_id_fkey`
        FOREIGN KEY (`reported_id`) REFERENCES `users`(`id`)
        ON DELETE SET NULL ON UPDATE CASCADE;
