-- AlterTable
ALTER TABLE `users` ADD COLUMN `fcm_token` TEXT NULL;

-- CreateTable
CREATE TABLE `match_requests` (
    `id` VARCHAR(191) NOT NULL,
    `user_a_id` VARCHAR(191) NOT NULL,
    `user_b_id` VARCHAR(191) NOT NULL,
    `a_response` ENUM('pending', 'like', 'pass') NOT NULL DEFAULT 'pending',
    `b_response` ENUM('pending', 'like', 'pass') NOT NULL DEFAULT 'pending',
    `common_tags` VARCHAR(512) NOT NULL DEFAULT '[]',
    `notified_at` DATETIME(3) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `status` ENUM('pending', 'matched', 'expired') NOT NULL DEFAULT 'pending',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `match_requests_user_a_id_idx`(`user_a_id`),
    INDEX `match_requests_user_b_id_idx`(`user_b_id`),
    INDEX `match_requests_status_expires_at_idx`(`status`, `expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `match_requests` ADD CONSTRAINT `match_requests_user_a_id_fkey` FOREIGN KEY (`user_a_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `match_requests` ADD CONSTRAINT `match_requests_user_b_id_fkey` FOREIGN KEY (`user_b_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
