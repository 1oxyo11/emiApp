-- Run as migration owner after V1. Provision emi_runtime separately as a restricted LOGIN.
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='emi_runtime' AND NOT rolsuper AND NOT rolbypassrls)
 THEN RAISE EXCEPTION 'Provision a restricted emi_runtime first'; END IF;
END $$;
GRANT USAGE ON SCHEMA public TO emi_runtime;
GRANT INSERT (id,nickname) ON users TO emi_runtime;
GRANT SELECT, INSERT (user_id,type), UPDATE (revoked_at) ON consents TO emi_runtime;
GRANT SELECT, INSERT (user_id,source,energy,tags), DELETE ON emotion_records TO emi_runtime;
