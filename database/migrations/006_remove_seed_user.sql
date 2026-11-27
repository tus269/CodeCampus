-- File: database/migrations/006_remove_seed_user.sql
-- Removes the placeholder account seeded by 001_add_oj_schema.sql (alex_chen). It has no password,
-- cannot sign in, and showed up on the public leaderboard with made-up stats.
-- Matched on id + username + email so a real account can never be affected.
-- Rows in sessions/community/progress tables cascade via their foreign keys; tables without a
-- foreign key to users are cleaned explicitly.

DELETE FROM chat_messages
WHERE user_id = 1
  AND EXISTS (SELECT 1 FROM users WHERE id = 1 AND username = 'alex_chen' AND email = 'alex@codecampus.edu');

DELETE FROM submissions
WHERE user_id = 1
  AND EXISTS (SELECT 1 FROM users WHERE id = 1 AND username = 'alex_chen' AND email = 'alex@codecampus.edu');

DELETE FROM users
WHERE id = 1 AND username = 'alex_chen' AND email = 'alex@codecampus.edu';
