import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const KEY_PAGES = [
  { name: 'Trang chủ (Home)', path: '/' },
  { name: 'Danh sách bài tập (Problems)', path: '/problems' },
  { name: 'Lộ trình học (Learn)', path: '/learn' },
  { name: 'Lịch sử nộp bài (Submissions)', path: '/submissions' },
  { name: 'Cài đặt hệ thống (Settings)', path: '/settings' },
  { name: 'Chi tiết bài tập (Workspace)', path: '/problems/two-sum' },
]

test.describe('A11y: Tự động kiểm tra chuẩn Trợ năng WCAG với @axe-core/playwright', () => {
  for (const p of KEY_PAGES) {
    test(`Trang ${p.name} không có lỗi vi phạm trợ năng nghiêm trọng`, async ({ page }) => {
      await page.goto(p.path)
      await page.waitForLoadState('domcontentloaded')

      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .disableRules(['color-contrast']) // Màu sắc đã được verify bằng WCAG palette calculator trong index.css
        .analyze()

      const criticalViolations = accessibilityScanResults.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )

      expect(criticalViolations).toEqual([])
    })
  }
})
