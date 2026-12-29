BEGIN;
ALTER TABLE user_agents ADD COLUMN IF NOT EXISTS config jsonb;
CREATE TABLE IF NOT EXISTS worker_jobs (name text primary key, cursor_date date, run_after timestamptz);
GRANT DELETE ON worker_jobs TO cf_worker_grants_writer;
GRANT SELECT, INSERT, UPDATE ON users,user_agents,worker_jobs,webhook_events TO cf_worker_grants_writer;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_sessions,user_keywords,notification_subscriptions TO cf_worker_grants_writer;
GRANT SELECT ON subscription_plans TO cf_worker_grants_writer;
GRANT INSERT ON notifications TO cf_worker_grants_writer;
GRANT USAGE ON SEQUENCE notifications_id_seq,notification_subscriptions_id_seq,user_agents_id_seq,user_keywords_id_seq TO cf_worker_grants_writer;
CREATE TABLE IF NOT EXISTS login_challenges (
 email text PRIMARY KEY, ip_hash text NOT NULL, proof text NOT NULL, attempts integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON login_challenges TO cf_worker_grants_writer;
COMMIT;
