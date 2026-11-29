import { FormEvent, useState } from 'react'
import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  Skeleton,
} from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { useAuth, useFetch, usePageMeta, useToast } from '../hooks'
import { localize, localizeRelativeTime, localizeTopic, useT } from '../i18n'
import { CommunityPost } from '../types'
import { go } from '../utils/router'

const CATEGORIES = [
  'All Posts',
  'Solution Showcase',
  'Algorithm Strategy',
  'Bug Bounties',
  'Guild Tavern',
] as const

export function CommunityPage() {
  const { t, language } = useT()
  const toast = useToast()

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'All Posts':
        return t('community.catAll')
      case 'Solution Showcase':
        return t('community.catShowcase')
      case 'Algorithm Strategy':
        return t('community.catStrategy')
      case 'Bug Bounties':
        return t('community.catBug')
      case 'Guild Tavern':
        return t('community.catTavern')
      default:
        return cat
    }
  }

  usePageMeta({
    title: t('community.title'),
    description: t('community.metaDesc'),
  })

  const [category, setCategory] = useState<string>('All Posts')
  const [search, setSearch] = useState('')
  const [upvotedIds, setUpvotedIds] = useState<number[]>([])
  const [openCommentsId, setOpenCommentsId] = useState<number | null>(101)
  const [commentDraft, setCommentDraft] = useState<Record<number, string>>({})
  const [showComposer, setShowComposer] = useState(false)

  // Composer state
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState<CommunityPost['category']>('Solution Showcase')
  const [newExcerpt, setNewExcerpt] = useState('')
  const [newCode, setNewCode] = useState('')
  const [newTags, setNewTags] = useState('Arrays, Python')

  const { user } = useAuth()

  // useFetch tích hợp tải bài viết thật từ SQLite (gộp cùng bài mẫu khởi đầu)
  const {
    data: fetchedPosts,
    loading,
    error,
    retry,
    setData: setPosts,
  } = useFetch<CommunityPost[]>(async () => {
    // Real posts only: a failed request shows the error state with retry, never sample posts
    const res = await fetch('/api/community/posts', { credentials: 'same-origin' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = await res.json()
    if (Array.isArray(json?.upvotedIds)) {
      setUpvotedIds(json.upvotedIds)
    }
    return Array.isArray(json?.posts) ? (json.posts as CommunityPost[]) : []
  }, [])

  const posts = fetchedPosts || []

  const isFiltered = Boolean(search.trim() || category !== 'All Posts')
  const resetFilters = () => {
    setSearch('')
    setCategory('All Posts')
  }

  const filteredPosts = posts.filter((p) => {
    const matchCat = category === 'All Posts' || p.category === category
    const q = search.toLowerCase()
    const matchQuery =
      localize(p.title, 'vi').toLowerCase().includes(q) ||
      localize(p.title, 'en').toLowerCase().includes(q) ||
      localize(p.excerpt, 'vi').toLowerCase().includes(q) ||
      localize(p.excerpt, 'en').toLowerCase().includes(q) ||
      p.tags.some(
        (tag) =>
          tag.toLowerCase().includes(q) ||
          localizeTopic(tag, 'vi').toLowerCase().includes(q)
      )
    return matchCat && matchQuery
  })

  /** Community writes need an account; guests are sent to sign in instead of getting local-only posts. */
  const requireSignIn = () => {
    if (user) return true
    toast.info(t('community.signInRequiredTitle'), t('community.signInRequiredMsg'))
    go('/login')
    return false
  }

  const readError = async (res: Response) => {
    const json = await res.json().catch(() => null)
    return String(json?.error || t('community.actionFailedMsg'))
  }

  const handleUpvote = async (id: number) => {
    if (!requireSignIn()) return
    const already = upvotedIds.includes(id)
    const applyVote = (voted: boolean, delta: number) => {
      setUpvotedIds((prev) => (voted ? [...prev.filter((x) => x !== id), id] : prev.filter((x) => x !== id)))
      setPosts((prev) =>
        (prev || []).map((p) => (p.id === id ? { ...p, upvotes: Math.max(0, p.upvotes + delta) } : p))
      )
    }
    applyVote(!already, already ? -1 : 1) // optimistic
    try {
      const res = await fetch(`/api/community/posts/${id}/vote`, {
        method: 'POST',
        credentials: 'same-origin',
      })
      if (!res.ok) throw new Error(await readError(res))
      const json = await res.json()
      setUpvotedIds((prev) =>
        json.upvoted ? [...prev.filter((x) => x !== id), id] : prev.filter((x) => x !== id)
      )
      setPosts((prev) =>
        (prev || []).map((p) => (p.id === id ? { ...p, upvotes: Number(json.upvotes ?? p.upvotes) } : p))
      )
    } catch (err) {
      applyVote(already, already ? 1 : -1) // roll back
      toast.error(t('community.actionFailedTitle'), err instanceof Error ? err.message : undefined)
    }
  }

  const handleAddComment = async (postId: number) => {
    const text = (commentDraft[postId] || '').trim()
    if (!text || !requireSignIn()) return
    try {
      const res = await fetch(`/api/community/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ content: text }),
      })
      if (!res.ok) throw new Error(await readError(res))
      const json = await res.json()
      setPosts((prev) =>
        (prev || []).map((p) => (p.id === postId ? { ...p, comments: [...p.comments, json.comment] } : p))
      )
      setCommentDraft((prev) => ({ ...prev, [postId]: '' }))
    } catch (err) {
      toast.error(t('community.actionFailedTitle'), err instanceof Error ? err.message : undefined)
    }
  }

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || !newExcerpt.trim() || !requireSignIn()) return

    const tags = newTags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)

    try {
      const res = await fetch('/api/community/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          category: newCategory,
          title: newTitle.trim(),
          excerpt: newExcerpt.trim(),
          codeSnippet: newCode.trim() || '',
          tags,
        }),
      })
      if (!res.ok) throw new Error(await readError(res))
      const json = await res.json()
      setPosts((prev) => [json.post as CommunityPost, ...(prev || [])])
      setNewTitle('')
      setNewExcerpt('')
      setNewCode('')
      setShowComposer(false)
    } catch (err) {
      // Keep the draft so nothing typed is lost
      toast.error(t('community.actionFailedTitle'), err instanceof Error ? err.message : undefined)
    }
  }

  return (
    <>
      <Header />
      <main className="page judge-page community-page">
        <div className="page-title">
          <div>
            <span className="eyebrow">{t('community.eyebrow')}</span>
            <h1>{t('community.heading')}</h1>
            <p>{t('community.subtitle')}</p>
          </div>
          <div className="community-cta-box">
            <Button onClick={() => setShowComposer(!showComposer)}>
              {showComposer ? t('community.closeEditorBtn') : t('community.newDiscussionBtn')}
            </Button>
          </div>
        </div>

        {/* New Post Composer Drawer */}
        {showComposer && (
          <form className="community-composer" onSubmit={handleCreatePost}>
            <h3>{t('community.composerTitle')}</h3>
            <div className="composer-row">
              <label>
                {t('community.titleLabel')}
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={t('community.titlePlaceholder')}
                />
              </label>
              <label>
                {t('community.categoryLabel')}
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as CommunityPost['category'])
                  }
                >
                  <option value="Solution Showcase">{t('community.catShowcase')}</option>
                  <option value="Algorithm Strategy">{t('community.catStrategy')}</option>
                  <option value="Bug Bounties">{t('community.catBug')}</option>
                  <option value="Guild Tavern">{t('community.catTavern')}</option>
                </select>
              </label>
            </div>
            <label>
              {t('community.contentLabel')}
              <textarea
                required
                rows={3}
                value={newExcerpt}
                onChange={(e) => setNewExcerpt(e.target.value)}
                placeholder={t('community.contentPlaceholder')}
              />
            </label>
            <div className="composer-row">
              <label>
                {t('community.codeLabel')}
                <textarea
                  rows={3}
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="def solve(nums): ..."
                />
              </label>
              <label>
                {t('community.tagsLabel')}
                <input
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="Arrays, Hash Map, Python"
                />
              </label>
            </div>
            <div className="composer-actions">
              <Button type="submit">{t('community.publishBtn')}</Button>
              <Button variant="secondary" onClick={() => setShowComposer(false)}>
                {t('community.cancelBtn')}
              </Button>
            </div>
          </form>
        )}

        {/* Filter & Search Controls */}
        <div className="filters">
          <label className="searchbox">
            <Icon name="search" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('community.searchPlaceholder')}
            />
          </label>
          <div className="segmented">
            {CATEGORIES.map((c) => (
              <button
                type="button"
                key={c}
                className={category === c ? 'active' : ''}
                onClick={() => setCategory(c)}
              >
                {getCategoryLabel(c)}
              </button>
            ))}
          </div>
          {isFiltered && (
            <button
              type="button"
              className="tag tag-clickable"
              onClick={resetFilters}
              title={t('community.clearFilterTitle')}
            >
              {t('community.clearFilterBtn')}
            </button>
          )}
        </div>

        <div className="community-grid">
          <div className="community-feed">
            {error ? (
              <ErrorState
                title={t('community.errorTitle')}
                error={error}
                onRetry={retry}
              />
            ) : loading ? (
              <div
                aria-busy="true"
                aria-label={t('community.loadingAria')}
                style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
              >
                {Array.from({ length: 3 }).map((_, i) => (
                  <article className="community-card" key={i} style={{ padding: '1.25rem' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        marginBottom: '1rem',
                      }}
                    >
                      <Skeleton width="2.5rem" height="2.5rem" borderRadius="50%" />
                      <div style={{ flex: 1 }}>
                        <Skeleton width="8rem" height="1rem" style={{ marginBottom: '0.25rem' }} />
                        <Skeleton width="12rem" height="0.75rem" />
                      </div>
                    </div>
                    <Skeleton width="75%" height="1.4rem" style={{ marginBottom: '0.75rem' }} />
                    <Skeleton width="100%" height="0.9rem" style={{ marginBottom: '0.35rem' }} />
                    <Skeleton width="90%" height="0.9rem" style={{ marginBottom: '1rem' }} />
                    <Skeleton width="100%" height="3.5rem" style={{ marginBottom: '1rem' }} />
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Skeleton width="6rem" height="1.75rem" borderRadius="var(--radius-sm)" />
                      <Skeleton width="6rem" height="1.75rem" borderRadius="var(--radius-sm)" />
                    </div>
                  </article>
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
              <EmptyState
                title={t(isFiltered ? 'community.emptyTitle' : 'community.noPostsTitle')}
                message={t(isFiltered ? 'community.emptyMsg' : 'community.noPostsMsg')}
                actionText={isFiltered ? t('common.clearFilter') : undefined}
                onAction={isFiltered ? resetFilters : undefined}
              />
            ) : (
              filteredPosts.map((post) => {
                const isUpvoted = upvotedIds.includes(post.id)
                const commentsOpen = openCommentsId === post.id

                return (
                  <article className="community-card card-3d-hover" key={post.id}>
                    <div className="comm-card-head">
                      <div className="comm-author">
                        <span className="comm-avatar">{post.avatar}</span>
                        <div>
                          <b>{post.author}</b>
                          <small>
                            Lv.{post.level} · {localizeRelativeTime(post.timeAgo, language)}
                          </small>
                        </div>
                      </div>
                      <span className="comm-cat-badge">{getCategoryLabel(post.category)}</span>
                    </div>

                    <h2>{localize(post.title, language)}</h2>
                    <p>{localize(post.excerpt, language)}</p>

                    {post.codeSnippet && (
                      <pre className="comm-code-block">{post.codeSnippet}</pre>
                    )}

                    <div className="comm-tags">
                      {post.tags.map((tag) => (
                        <button
                          type="button"
                          key={tag}
                          className="tag tag-clickable"
                          onClick={() => setSearch(tag)}
                        >
                          #{localizeTopic(tag, language)}
                        </button>
                      ))}
                    </div>

                    <div className="comm-card-foot">
                      <button
                        type="button"
                        className={`comm-action-btn ${isUpvoted ? 'upvoted' : ''}`}
                        onClick={() => handleUpvote(post.id)}
                      >
                        {t('community.upvotesCount', { count: post.upvotes })}
                      </button>
                      <button
                        type="button"
                        className="comm-action-btn"
                        onClick={() =>
                          setOpenCommentsId(commentsOpen ? null : post.id)
                        }
                      >
                        {t('community.repliesCount', { count: post.comments.length })}
                      </button>
                      <button
                        type="button"
                        className="comm-action-btn"
                        onClick={() => go('/problems')}
                      >
                        {t('community.tryRelatedProblems')}
                      </button>
                    </div>

                    {commentsOpen && (
                      <div className="comm-comments-box">
                        {post.comments.map((c, idx) => (
                          <div className="comm-comment-item" key={idx}>
                            <b>{c.author}</b>{' '}
                            <span>· {localizeRelativeTime(c.time, language)}</span>
                            <p>{localize(c.text, language)}</p>
                          </div>
                        ))}
                        <div className="comm-comment-input">
                          <input
                            value={commentDraft[post.id] || ''}
                            onChange={(e) =>
                              setCommentDraft((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder={t('community.replyPlaceholder')}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleAddComment(post.id)
                            }}
                          />
                          <Button onClick={() => handleAddComment(post.id)}>
                            {t('community.replyBtn')}
                          </Button>
                        </div>
                      </div>
                    )}
                  </article>
                )
              })
            )}
          </div>

          <aside className="community-sidebar">
            <details className="comm-side-card">
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                {t('community.guidelinesTitle')}
              </summary>
              <ul className="tavern-rules" style={{ marginTop: '0.75rem' }}>
                <li>
                  <b>{t('community.rule1Title')}</b> {t('community.rule1Desc')}
                </li>
                <li>
                  <b>{t('community.rule2Title')}</b> {t('community.rule2Desc')}
                </li>
                <li>
                  <b>{t('community.rule3Title')}</b> {t('community.rule3Desc')}
                </li>
              </ul>
            </details>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  )
}
