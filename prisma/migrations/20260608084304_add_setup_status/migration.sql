-- AlterTable
ALTER TABLE `users` ADD COLUMN `setup_status` ENUM('Pending', 'Completed', 'Inprogress') NOT NULL DEFAULT 'Pending';
