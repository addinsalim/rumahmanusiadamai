-- CreateTable
CREATE TABLE `organization_members` (
    `id` CHAR(36) NOT NULL,
    `group_type` ENUM('PENDIRI', 'PEMBINA', 'PENGAWAS', 'PENGURUS_HARIAN') NOT NULL,
    `role_title` VARCHAR(120) NOT NULL,
    `full_name` VARCHAR(200) NOT NULL,
    `subtitle` VARCHAR(200) NULL,
    `photo_url` LONGTEXT NULL,
    `is_highlighted` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `organization_members_group_type_is_active_sort_order_idx`(`group_type`, `is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
