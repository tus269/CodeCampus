-- File: database/migrations/002_auth_and_indexes.sql
-- Session storage & query indexes for concurrent multi-user traffic

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_submissions_problem_time ON submissions(problem_id, create_time DESC);
CREATE INDEX IF NOT EXISTS idx_chat_problem_id ON chat_messages(problem_id, id ASC);
