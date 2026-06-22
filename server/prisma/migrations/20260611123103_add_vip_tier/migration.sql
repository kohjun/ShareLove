-- AlterTable
ALTER TABLE `users` MODIFY `subscription_tier` ENUM('free', 'premium', 'vip') NOT NULL DEFAULT 'free';
