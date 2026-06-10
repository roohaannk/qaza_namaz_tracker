-- CreateTable
CREATE TABLE `DayRecord` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `monthRecordId` INTEGER NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `year` INTEGER NOT NULL,
    `month` INTEGER NOT NULL,
    `fajr` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `zohar` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `asar` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `maghrib` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `isha` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `allCompleted` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `DayRecord_userId_year_month_idx`(`userId`, `year`, `month`),
    INDEX `DayRecord_userId_date_idx`(`userId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MonthRecord` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `yearRecordId` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `month` INTEGER NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `isExpanded` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MonthRecord_userId_year_month_idx`(`userId`, `year`, `month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `QazaSummary` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `totalRemaining` INTEGER NOT NULL DEFAULT 0,
    `totalCompleted` INTEGER NOT NULL DEFAULT 0,
    `fajrRemaining` INTEGER NOT NULL DEFAULT 0,
    `fajrCompleted` INTEGER NOT NULL DEFAULT 0,
    `zoharRemaining` INTEGER NOT NULL DEFAULT 0,
    `zoharCompleted` INTEGER NOT NULL DEFAULT 0,
    `asarRemaining` INTEGER NOT NULL DEFAULT 0,
    `asarCompleted` INTEGER NOT NULL DEFAULT 0,
    `maghribRemaining` INTEGER NOT NULL DEFAULT 0,
    `maghribCompleted` INTEGER NOT NULL DEFAULT 0,
    `ishaRemaining` INTEGER NOT NULL DEFAULT 0,
    `ishaCompleted` INTEGER NOT NULL DEFAULT 0,
    `lastUpdated` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `QazaSummary_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `YearRecord` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `isExpanded` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `YearRecord_userId_year_idx`(`userId`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `DayRecord` ADD CONSTRAINT `DayRecord_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DayRecord` ADD CONSTRAINT `DayRecord_monthRecordId_fkey` FOREIGN KEY (`monthRecordId`) REFERENCES `MonthRecord`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MonthRecord` ADD CONSTRAINT `MonthRecord_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MonthRecord` ADD CONSTRAINT `MonthRecord_yearRecordId_fkey` FOREIGN KEY (`yearRecordId`) REFERENCES `YearRecord`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `QazaSummary` ADD CONSTRAINT `QazaSummary_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `YearRecord` ADD CONSTRAINT `YearRecord_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
