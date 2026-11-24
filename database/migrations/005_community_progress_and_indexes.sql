-- File: database/migrations/005_community_progress_and_indexes.sql
-- Persists Community posts/votes/comments, Contest registrations, Learn progress,
-- and adds missing per-user performance indexes for submissions and chat_messages.

CREATE TABLE IF NOT EXISTS community_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    author_name TEXT NOT NULL,
    author_avatar TEXT NOT NULL DEFAULT 'CC',
    author_level INTEGER NOT NULL DEFAULT 1,
    category TEXT NOT NULL DEFAULT 'Solution Showcase',
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    code_snippet TEXT DEFAULT '',
    tags_json TEXT NOT NULL DEFAULT '[]',
    upvotes INTEGER NOT NULL DEFAULT 1,
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    author_name TEXT NOT NULL,
    content TEXT NOT NULL,
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_post_votes (
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id, user_id),
    FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS contest_registrations (
    user_id INTEGER NOT NULL,
    contest_id TEXT NOT NULL,
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, contest_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_lesson_progress (
    user_id INTEGER NOT NULL,
    lesson_id TEXT NOT NULL,
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, lesson_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Performance indexes for per-user queries (P2)
CREATE INDEX IF NOT EXISTS idx_submissions_user_time ON submissions(user_id, create_time DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_user_result ON submissions(user_id, result, problem_id);
CREATE INDEX IF NOT EXISTS idx_chat_user_problem ON chat_messages(user_id, problem_id, id ASC);
CREATE INDEX IF NOT EXISTS idx_community_posts_time ON community_posts(create_time DESC);
CREATE INDEX IF NOT EXISTS idx_community_comments_post ON community_comments(post_id, id ASC);
