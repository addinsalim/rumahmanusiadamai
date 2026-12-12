-- CreateTable
CREATE TABLE `site_sections` (
    `id` CHAR(36) NOT NULL,
    `section_key` VARCHAR(80) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `description` VARCHAR(300) NULL,
    `content` JSON NOT NULL,
    `is_published` BOOLEAN NOT NULL DEFAULT true,
    `updated_by` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `site_sections_section_key_key`(`section_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
