import fs from 'fs'
import path from 'path'

const distDir = path.resolve('dist')
const indexPath = path.join(distDir, 'index.html')

if (!fs.existsSync(indexPath)) {
  console.log('[Prerender] dist/index.html not found, skipping prerender.')
  process.exit(0)
}

const baseHtml = fs.readFileSync(indexPath, 'utf8')

// 1. Semantic prerender HTML for Home (/)
const homePreContent = `
  <header class="header">
    <div class="logo"><b>CodeCampus</b></div>
    <nav class="nav">
      <a href="/problems">Problems</a>
      <a href="/learn">Learn</a>
      <a href="/contests">Contests</a>
      <a href="/community">Community</a>
      <a href="/leaderboard">Leaderboard</a>
    </nav>
  </header>
  <main class="cdx-hero">
    <div class="cdx-hero-content">
      <span class="eyebrow">ACADEMIC ONLINE JUDGE & PUSH YOUR CODING LIMITS</span>
      <h1>CodeCampus — Nền tảng Luyện thuật toán & Online Judge Học thuật</h1>
      <p>Hệ thống rèn luyện cấu trúc dữ liệu và giải thuật chuyên sâu kết hợp hành trình khám phá trực quan và trợ lý sư phạm AI.</p>
      <div class="hero-actions">
        <a href="/problems" class="button primary">Bắt đầu giải bài →</a>
        <a href="/learn" class="button outline">Khám phá lộ trình học</a>
      </div>
    </div>
  </main>
`

// 2. Semantic prerender HTML for Learn (/learn)
const learnPreContent = `
  <header class="header">
    <div class="logo"><b>CodeCampus</b></div>
    <nav class="nav">
      <a href="/problems">Problems</a>
      <a href="/learn" class="active">Learn</a>
      <a href="/contests">Contests</a>
      <a href="/community">Community</a>
    </nav>
  </header>
  <main class="page judge-page">
    <div class="page-title">
      <span class="eyebrow">ALGORITHM LEARNING REALMS</span>
      <h1>Lộ trình học tập thuật toán CodeCampus</h1>
      <p>Các hành trình cấu trúc dữ liệu và giải thuật từ cơ bản đến nâng cao theo phong cách khám phá trực quan.</p>
    </div>
  </main>
`

const normalizedHtml = baseHtml.replace(/<html\s+lang="[^"]*">/, '<html lang="vi">')

// Inject home prerender directly into dist/index.html
const prerenderedHome = normalizedHtml
  .replace(
    /<title>[^<]*<\/title>/,
    '<title>CodeCampus — Academic Online Judge &amp; Push your Coding Limits</title>'
  )
  .replace('<div id="root"></div>', `<div id="root">${homePreContent}</div>`)
fs.writeFileSync(indexPath, prerenderedHome, 'utf8')
console.log('[Prerender] Successfully generated prerendered HTML for / (dist/index.html)')

// Create dist/learn/index.html for /learn
const learnDir = path.join(distDir, 'learn')
if (!fs.existsSync(learnDir)) {
  fs.mkdirSync(learnDir, { recursive: true })
}
const prerenderedLearn = normalizedHtml
  .replace(/<title>[^<]*<\/title>/, '<title>Lộ trình học tập thuật toán · CodeCampus</title>')
  .replace(
    '<meta name="description" content="Nền tảng luyện tập lập trình thuật toán và chấm bài trực tuyến phong cách học thuật Navy & Ivory kết hợp hành trình khám phá trực quan." />',
    '<meta name="description" content="Khám phá các lộ trình học tập cấu trúc dữ liệu và giải thuật theo chủ đề từ nhập môn đến nâng cao trên CodeCampus." />'
  )
  .replace('<div id="root"></div>', `<div id="root">${learnPreContent}</div>`)

fs.writeFileSync(path.join(learnDir, 'index.html'), prerenderedLearn, 'utf8')
console.log('[Prerender] Successfully generated prerendered HTML for /learn (dist/learn/index.html)')
