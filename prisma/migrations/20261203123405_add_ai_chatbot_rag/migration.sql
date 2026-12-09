-- CreateTable
CREATE TABLE `chatbot_conversations` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NULL,
    `visitor_session_id` VARCHAR(128) NOT NULL,
    `visitor_name` VARCHAR(150) NULL,
    `visitor_email` VARCHAR(191) NULL,
    `title` VARCHAR(200) NOT NULL DEFAULT 'Percakapan Baru',
    `language` VARCHAR(10) NOT NULL DEFAULT 'id',
    `status` ENUM('AI_ACTIVE', 'WAITING_FOR_ADMIN', 'ASSIGNED_TO_ADMIN', 'RESOLVED', 'CLOSED') NOT NULL DEFAULT 'AI_ACTIVE',
    `assigned_admin_id` CHAR(36) NULL,
    `is_deleted_by_user` BOOLEAN NOT NULL DEFAULT false,
    `last_message_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `chatbot_conversations_visitor_session_id_is_deleted_by_user__idx`(`visitor_session_id`, `is_deleted_by_user`, `last_message_at`),
    INDEX `chatbot_conversations_user_id_is_deleted_by_user_last_messag_idx`(`user_id`, `is_deleted_by_user`, `last_message_at`),
    INDEX `chatbot_conversations_status_last_message_at_idx`(`status`, `last_message_at`),
    INDEX `chatbot_conversations_assigned_admin_id_status_idx`(`assigned_admin_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chatbot_messages` (
    `id` CHAR(36) NOT NULL,
    `conversation_id` CHAR(36) NOT NULL,
    `sender_type` ENUM('USER', 'AI', 'ADMIN', 'SYSTEM') NOT NULL,
    `sender_user_id` CHAR(36) NULL,
    `content` LONGTEXT NOT NULL,
    `citations_json` JSON NULL,
    `confidence_score` DOUBLE NULL,
    `response_time_ms` INTEGER NULL,
    `token_count` INTEGER NULL,
    `is_unanswered` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `chatbot_messages_conversation_id_created_at_idx`(`conversation_id`, `created_at`),
    INDEX `chatbot_messages_sender_type_is_unanswered_created_at_idx`(`sender_type`, `is_unanswered`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chatbot_feedback` (
    `id` CHAR(36) NOT NULL,
    `message_id` CHAR(36) NOT NULL,
    `conversation_id` CHAR(36) NOT NULL,
    `rating` ENUM('POSITIVE', 'NEGATIVE') NOT NULL,
    `comment` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `chatbot_feedback_message_id_key`(`message_id`),
    INDEX `chatbot_feedback_conversation_id_rating_idx`(`conversation_id`, `rating`),
    INDEX `chatbot_feedback_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chatbot_knowledge_sources` (
    `id` CHAR(36) NOT NULL,
    `title` VARCHAR(250) NOT NULL,
    `source_type` ENUM('WEBSITE_PAGE', 'ARTICLE', 'FAQ', 'PROGRAM_SERVICE', 'DOCUMENT', 'CUSTOM') NOT NULL,
    `source_url` VARCHAR(500) NULL,
    `raw_content` LONGTEXT NOT NULL,
    `content_hash` VARCHAR(64) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `index_status` ENUM('PENDING', 'INDEXING', 'INDEXED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `last_error` TEXT NULL,
    `chunk_count` INTEGER NOT NULL DEFAULT 0,
    `last_indexed_at` DATETIME(3) NULL,
    `created_by` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `chatbot_knowledge_sources_source_type_is_active_idx`(`source_type`, `is_active`),
    INDEX `chatbot_knowledge_sources_index_status_updated_at_idx`(`index_status`, `updated_at`),
    INDEX `chatbot_knowledge_sources_content_hash_idx`(`content_hash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chatbot_knowledge_chunks` (
    `id` CHAR(36) NOT NULL,
    `source_id` CHAR(36) NOT NULL,
    `chunk_index` INTEGER NOT NULL,
    `content` TEXT NOT NULL,
    `content_hash` VARCHAR(64) NOT NULL,
    `embedding_json` JSON NOT NULL,
    `embedding_model` VARCHAR(80) NOT NULL DEFAULT 'local-hybrid-384',
    `token_count` INTEGER NOT NULL DEFAULT 0,
    `metadata_json` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `chatbot_knowledge_chunks_is_active_source_id_idx`(`is_active`, `source_id`),
    UNIQUE INDEX `chatbot_knowledge_chunks_source_id_chunk_index_key`(`source_id`, `chunk_index`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chatbot_settings` (
    `id` VARCHAR(50) NOT NULL DEFAULT 'default',
    `bot_name` VARCHAR(100) NOT NULL DEFAULT 'Asisten RMD',
    `avatar_url` VARCHAR(500) NULL,
    `welcome_message_id` TEXT NOT NULL,
    `welcome_message_en` TEXT NOT NULL,
    `default_language` VARCHAR(10) NOT NULL DEFAULT 'auto',
    `widget_color` VARCHAR(20) NOT NULL DEFAULT '#118B44',
    `widget_position` VARCHAR(20) NOT NULL DEFAULT 'bottom-right',
    `ai_provider` ENUM('GEMINI', 'OPENAI') NOT NULL DEFAULT 'GEMINI',
    `ai_model` VARCHAR(80) NOT NULL DEFAULT 'gemini-2.5-flash',
    `temperature` DOUBLE NOT NULL DEFAULT 0.2,
    `max_tokens` INTEGER NOT NULL DEFAULT 800,
    `rate_limit_per_minute` INTEGER NOT NULL DEFAULT 20,
    `daily_message_limit` INTEGER NOT NULL DEFAULT 150,
    `handover_enabled` BOOLEAN NOT NULL DEFAULT true,
    `auto_handover_on_low_confidence` BOOLEAN NOT NULL DEFAULT true,
    `crawl_allowed_paths` VARCHAR(500) NOT NULL DEFAULT '/,/program,/campaign,/transparansi',
    `updated_by` CHAR(36) NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chatbot_admin_assignments` (
    `id` CHAR(36) NOT NULL,
    `conversation_id` CHAR(36) NOT NULL,
    `admin_user_id` CHAR(36) NOT NULL,
    `assigned_by` CHAR(36) NULL,
    `status` ENUM('ACTIVE', 'TRANSFERRED', 'RETURNED_TO_AI', 'CLOSED') NOT NULL DEFAULT 'ACTIVE',
    `note` TEXT NULL,
    `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ended_at` DATETIME(3) NULL,

    INDEX `chatbot_admin_assignments_conversation_id_status_idx`(`conversation_id`, `status`),
    INDEX `chatbot_admin_assignments_admin_user_id_status_idx`(`admin_user_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chatbot_analytics_events` (
    `id` CHAR(36) NOT NULL,
    `event_type` VARCHAR(60) NOT NULL,
    `conversation_id` CHAR(36) NULL,
    `language` VARCHAR(10) NULL,
    `query_text` VARCHAR(300) NULL,
    `metadata_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `chatbot_analytics_events_event_type_created_at_idx`(`event_type`, `created_at`),
    INDEX `chatbot_analytics_events_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `chatbot_conversations` ADD CONSTRAINT `chatbot_conversations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chatbot_conversations` ADD CONSTRAINT `chatbot_conversations_assigned_admin_id_fkey` FOREIGN KEY (`assigned_admin_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chatbot_messages` ADD CONSTRAINT `chatbot_messages_conversation_id_fkey` FOREIGN KEY (`conversation_id`) REFERENCES `chatbot_conversations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chatbot_messages` ADD CONSTRAINT `chatbot_messages_sender_user_id_fkey` FOREIGN KEY (`sender_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chatbot_feedback` ADD CONSTRAINT `chatbot_feedback_message_id_fkey` FOREIGN KEY (`message_id`) REFERENCES `chatbot_messages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chatbot_feedback` ADD CONSTRAINT `chatbot_feedback_conversation_id_fkey` FOREIGN KEY (`conversation_id`) REFERENCES `chatbot_conversations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chatbot_knowledge_sources` ADD CONSTRAINT `chatbot_knowledge_sources_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chatbot_knowledge_chunks` ADD CONSTRAINT `chatbot_knowledge_chunks_source_id_fkey` FOREIGN KEY (`source_id`) REFERENCES `chatbot_knowledge_sources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chatbot_admin_assignments` ADD CONSTRAINT `chatbot_admin_assignments_conversation_id_fkey` FOREIGN KEY (`conversation_id`) REFERENCES `chatbot_conversations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chatbot_admin_assignments` ADD CONSTRAINT `chatbot_admin_assignments_admin_user_id_fkey` FOREIGN KEY (`admin_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
