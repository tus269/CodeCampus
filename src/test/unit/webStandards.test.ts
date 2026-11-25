// @vitest-environment node
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(process.cwd())

function readCssFiles(): Array<{ rel: string; content: string }> {
  const dir = path.join(ROOT, 'src/styles')
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => ({
      rel: `src/styles/${f}`,
      content: fs.readFileSync(path.join(dir, f), 'utf8'),
    }))
}

describe('Web standards: manifest, CSS & document shell', () => {
  it('ships valid public/manifest.webmanifest and links it + theme-color in index.html', () => {
    const manifestPath = path.join(ROOT, 'public/manifest.webmanifest')
    expect(fs.existsSync(manifestPath)).toBe(true)

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    expect(manifest.name).toContain('CodeCampus')
    expect(manifest.short_name).toBe('CodeCampus')
    expect(manifest.display).toBe('standalone')
    expect(Array.isArray(manifest.icons)).toBe(true)
    expect(manifest.icons.length).toBeGreaterThan(0)

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    expect(indexHtml).toContain('rel="manifest"')
    expect(indexHtml).toContain('/manifest.webmanifest')
    expect(indexHtml).toContain('name="theme-color"')
  })

  it('contains zero `transition: all` anti-patterns across all stylesheets', () => {
    const offenders: string[] = []
    for (const { rel, content } of readCssFiles()) {
      content.split(/\r?\n/).forEach((line, idx) => {
        if (/transition\s*:\s*all\b/.test(line)) {
          offenders.push(`${rel}:${idx + 1}`)
        }
      })
    }
    expect(offenders).toEqual([])
  })

  it('pairs every `100vh` height rule with `100dvh` for mobile dynamic viewport safety', () => {
    const unpaired: string[] = []
    for (const { rel, content } of readCssFiles()) {
      const lines = content.split(/\r?\n/)
      lines.forEach((line, idx) => {
        if (/\b100vh\b/.test(line)) {
          const nextLine = lines[idx + 1] || ''
          if (!/\b100dvh\b/.test(nextLine)) {
            unpaired.push(`${rel}:${idx + 1}: ${line.trim()}`)
          }
        }
      })
    }
    expect(unpaired).toEqual([])
  })

  it('enables modern typography & scroll containment primitives (text-wrap: balance, tabular-nums, scroll-margin-top, overscroll-behavior: contain)', () => {
    const allCss = readCssFiles()
      .map((f) => f.content)
      .join('\n')
    expect(allCss).toMatch(/text-wrap\s*:\s*balance/)
    expect(allCss).toMatch(/font-variant-numeric\s*:\s*tabular-nums/)
    expect(allCss).toMatch(/scroll-margin-top\s*:/)
    expect(allCss).toMatch(/overscroll-behavior\s*:\s*contain/)
  })

  it('does not hardcode stale Mock rank badges in HomePage HUD', () => {
    const home = fs.readFileSync(path.join(ROOT, 'src/pages/HomePage.tsx'), 'utf8')
    expect(home).not.toContain('leaderboard.mockTag')
  })

  it('ships a real <html lang> and <title> in index.html and the prerendered pages', () => {
    const shell = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    expect(shell).toContain('<html lang="vi">')
    expect(shell).toMatch(/<title>CodeCampus[^<]+<\/title>/)

    const prerender = fs.readFileSync(path.join(ROOT, 'scripts/prerender.mjs'), 'utf8')
    expect(prerender).toContain('lang="vi"')
    expect(prerender).toContain('CodeCampus — Academic Online Judge')
  })
})
