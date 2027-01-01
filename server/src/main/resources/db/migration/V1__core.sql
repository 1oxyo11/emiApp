CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 nickname text NOT NULL,
 settings jsonb NOT NULL DEFAULT '{}',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE consents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 type text NOT NULL,
 granted_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz CHECK (revoked_at >= granted_at)
);
CREATE UNIQUE INDEX active_grant ON consents(user_id,type) WHERE revoked_at IS NULL;
CREATE INDEX consent_owner ON consents(user_id);

CREATE TABLE conversations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 started_at timestamptz NOT NULL DEFAULT now(),
 summary bytea,
 UNIQUE(user_id,id)
);
CREATE INDEX conversation_time ON conversations(user_id,started_at);
CREATE TABLE messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 conversation_id uuid NOT NULL,
 role text NOT NULL CHECK(role IN ('user','assistant','system')),
 content bytea NOT NULL,
 risk_level smallint CHECK(risk_level BETWEEN 1 AND 3),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(user_id,conversation_id) REFERENCES conversations(user_id,id) ON DELETE CASCADE
);
CREATE INDEX message_time ON messages(user_id,conversation_id,created_at);
CREATE TABLE memories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 type text NOT NULL CHECK(type IN ('profile','event','relation','emotion')),
 content bytea NOT NULL,
 keywords text NOT NULL DEFAULT '',
 importance real NOT NULL CHECK(importance BETWEEN 0 AND 1),
 sensitivity smallint NOT NULL CHECK(sensitivity BETWEEN 1 AND 3),
 embedding vector(1024) NOT NULL CHECK(vector_norm(embedding)>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 last_recalled_at timestamptz
);
CREATE INDEX memory_owner ON memories(user_id,type);
CREATE INDEX memory_keywords ON memories USING gin(keywords gin_trgm_ops);
CREATE INDEX memory_cosine ON memories USING hnsw(embedding vector_cosine_ops)
 WITH (m=16,ef_construction=64);
CREATE TABLE emotion_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 source text NOT NULL CHECK(source IN ('chat','self','watch')),
 energy smallint NOT NULL CHECK(energy BETWEEN 0 AND 100),
 tags text[] NOT NULL DEFAULT '{}',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX emotion_time ON emotion_records(user_id,created_at);
CREATE TABLE risk_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 level smallint NOT NULL CHECK(level BETWEEN 1 AND 3),
 trigger_code text NOT NULL,
 action text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX risk_time ON risk_events(user_id,created_at);
CREATE TABLE weekly_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 week_start date NOT NULL,
 content jsonb NOT NULL,
 UNIQUE(user_id,week_start)
);
CREATE TABLE audit_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 actor text NOT NULL,
 action text NOT NULL,
 target text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_time ON audit_logs(created_at);
CREATE INDEX audit_owner ON audit_logs(user_id);

-- The application role must not own tables or bypass RLS.
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['users','consents','conversations','messages','memories',
 'emotion_records','risk_events','weekly_reports','audit_logs'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('CREATE POLICY owner_only ON %I USING
   (%I = nullif(current_setting(''app.user_id'',true),'''')::uuid)',
    t, CASE WHEN t='users' THEN 'id' ELSE 'user_id' END);
 END LOOP;
END $$;
