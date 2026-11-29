-- File: database/migrations/007_resync_post_upvotes.sql
-- community_posts.upvotes used to start at 1 with no matching vote row and was not decremented
-- when a voter's account was deleted. Recompute every post's count from the votes table, which
-- is now the single source of truth (the column is kept in sync on every vote change).

UPDATE community_posts
SET upvotes = (
  SELECT COUNT(*) FROM community_post_votes v WHERE v.post_id = community_posts.id
);
