-- CreateTable
CREATE TABLE `program_documentations` (
    `id` CHAR(36) NOT NULL,
    `pillar_id` CHAR(36) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `activity_date` VARCHAR(60) NOT NULL,
    `location` VARCHAR(180) NOT NULL,
    `summary` TEXT NOT NULL,
    `metric` VARCHAR(120) NOT NULL,
    `tag` VARCHAR(80) NOT NULL,
    `image_url` VARCHAR(500) NULL,
    `is_published` BOOLEAN NOT NULL DEFAULT true,
    `created_by` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `program_documentations_pillar_id_is_published_created_at_idx`(`pillar_id`, `is_published`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `program_documentations` ADD CONSTRAINT `program_documentations_pillar_id_fkey` FOREIGN KEY (`pillar_id`) REFERENCES `pillars`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `program_documentations` ADD CONSTRAINT `program_documentations_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
