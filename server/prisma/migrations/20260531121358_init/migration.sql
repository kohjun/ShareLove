-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `firebase_uid` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL DEFAULT '',
    `birth_date` DATE NULL,
    `gender` ENUM('male', 'female', 'other') NULL,
    `region` VARCHAR(191) NULL,
    `profile_image_url` TEXT NULL,
    `subscription_tier` ENUM('free', 'premium') NOT NULL DEFAULT 'free',
    `daily_notify_count` INTEGER NOT NULL DEFAULT 0,
    `notify_reset_at` DATETIME(3) NULL,
    `onboarded` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_phone_key`(`phone`),
    UNIQUE INDEX `users_firebase_uid_key`(`firebase_uid`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_tags` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` VARCHAR(191) NOT NULL,
    `tag_category` ENUM('food', 'hobby', 'lifestyle', 'mbti') NOT NULL,
    `tag_value` VARCHAR(191) NOT NULL,

    INDEX `user_tags_user_id_idx`(`user_id`),
    UNIQUE INDEX `user_tags_user_id_tag_category_tag_value_key`(`user_id`, `tag_category`, `tag_value`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_preferences` (
    `user_id` VARCHAR(191) NOT NULL,
    `target_gender` ENUM('male', 'female', 'other') NOT NULL,
    `age_min` INTEGER NOT NULL,
    `age_max` INTEGER NOT NULL,

    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_tags` ADD CONSTRAINT `user_tags_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_preferences` ADD CONSTRAINT `user_preferences_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
