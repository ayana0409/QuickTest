-- Add google_subject_id column and extend auth_provider constraint for direct Google OAuth2 login.
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users') THEN
        ALTER TABLE users ADD COLUMN IF NOT EXISTS google_subject_id VARCHAR(128);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users (google_subject_id);

        ALTER TABLE users DROP CONSTRAINT IF EXISTS users_auth_provider_check;
        ALTER TABLE users ADD CONSTRAINT users_auth_provider_check
            CHECK (auth_provider IN ('LOCAL', 'QUICK_BITE_SSO', 'GOOGLE'));
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;
