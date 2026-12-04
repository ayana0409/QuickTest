-- Consolidated idempotent constraints, columns, tables, and indexes
-- Previously managed by DatabaseConstraintFixer and DatabaseSchemaMigrator.

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'violation_logs') THEN
        ALTER TABLE violation_logs DROP CONSTRAINT IF EXISTS violation_logs_violation_type_check;
        ALTER TABLE violation_logs ADD CONSTRAINT violation_logs_violation_type_check
            CHECK (violation_type IN (
                'TAB_SWITCH',
                'EXIT_FULLSCREEN',
                'DEVTOOLS_OPEN',
                'COPY_PASTE',
                'COPY_PASTE_ATTEMPT',
                'TEACHER_DISQUALIFY',
                'WINDOW_BLUR',
                'MULTI_SCREEN_DETECTED',
                'NO_FACE_DETECTED',
                'MULTIPLE_FACES',
                'CAMERA_DISABLED'
            ));
        ALTER TABLE violation_logs ADD COLUMN IF NOT EXISTS evidence_url TEXT;
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users') THEN
        ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
        ALTER TABLE users ADD CONSTRAINT users_role_check
            CHECK (role IN ('TEACHER', 'STUDENT', 'ADMIN'));
        ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'questions') THEN
        ALTER TABLE questions ALTER COLUMN content DROP NOT NULL;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'answer_options') THEN
        ALTER TABLE answer_options ALTER COLUMN content DROP NOT NULL;
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'exams') THEN
        ALTER TABLE exams ADD COLUMN IF NOT EXISTS is_proctoring_enabled BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE exams ADD COLUMN IF NOT EXISTS is_camera_proctoring_enabled BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE exams ADD COLUMN IF NOT EXISTS max_violations INTEGER NOT NULL DEFAULT 5;
        ALTER TABLE exams ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT true;
        CREATE INDEX IF NOT EXISTS idx_exams_explore ON exams (status, is_private, end_time);
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;

CREATE TABLE IF NOT EXISTS system_logs (
    id UUID PRIMARY KEY,
    level VARCHAR(10) NOT NULL,
    module VARCHAR(60) NOT NULL,
    action VARCHAR(100) NOT NULL,
    status VARCHAR(10) NOT NULL,
    actor_id UUID,
    actor_username VARCHAR(100),
    actor_role VARCHAR(50),
    endpoint VARCHAR(255),
    http_method VARCHAR(10),
    ip_address VARCHAR(45),
    details TEXT,
    error_message TEXT,
    execution_time_ms BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_syslog_created_at ON system_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_syslog_module_action ON system_logs (module, action);
CREATE INDEX IF NOT EXISTS idx_syslog_actor ON system_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_syslog_level ON system_logs (level);
CREATE INDEX IF NOT EXISTS idx_syslog_status ON system_logs (status);
CREATE INDEX IF NOT EXISTS idx_syslog_fts ON system_logs USING GIN (
    to_tsvector('simple',
        coalesce(module, '') || ' ' ||
        coalesce(action, '') || ' ' ||
        coalesce(actor_username, '') || ' ' ||
        coalesce(ip_address, '') || ' ' ||
        coalesce(cast(actor_id as text), '') || ' ' ||
        coalesce(details, '') || ' ' ||
        coalesce(error_message, '')
    )
);

CREATE TABLE IF NOT EXISTS system_configs (
    id UUID PRIMARY KEY,
    config_key VARCHAR(128) NOT NULL UNIQUE,
    config_value TEXT NOT NULL,
    value_type VARCHAR(32) NOT NULL DEFAULT 'STRING',
    category VARCHAR(64) NOT NULL DEFAULT 'SYSTEM_GENERAL',
    label VARCHAR(255) NOT NULL,
    description TEXT,
    is_encrypted BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by VARCHAR(100),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_configs_key ON system_configs (config_key);
CREATE INDEX IF NOT EXISTS idx_system_configs_category ON system_configs (category);
