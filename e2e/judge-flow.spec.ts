import { expect, test } from '@playwright/test'

test.describe('E2E: Complete Online Judge Flow & Theme Persistence', () => {
  test('1. Lọc bài, vào Workspace, Run code, Submit và kiểm tra kết quả Accepted ở Submissions', async ({
    page,
  }) => {
    // 1. Mở trang danh sách bài tập /problems
    await page.goto('/problems')
    await expect(page).toHaveTitle(/Danh sách bài tập|Problem Catalog/i)

    // 2. Tìm kiếm và lọc bài tập
    const searchInput = page.locator('input[placeholder*="Search"], input[placeholder*="Tìm kiếm"]')
    await searchInput.fill('Two Sum')

    // Chọn bài tập Two Sum
    const twoSumCard = page.locator('text=Two Sum').first()
    await expect(twoSumCard).toBeVisible()
    await twoSumCard.click()

    // 3. Vào không gian làm bài Workspace (/problems/two-sum)
    await expect(page).toHaveURL(/.*\/problems\/two-sum/)
    await expect(page.locator('h1, h2, h3').filter({ hasText: 'Two Sum' }).first()).toBeVisible()

    // 3.5 Nhập lời giải Python Two Sum hợp lệ vào trình soạn thảo
    const editor = page.locator('textarea.editor-textarea').first()
    await editor.fill(
      'class Solution:\n    def solve(self, nums, target=None):\n        seen = {}\n        for i, x in enumerate(nums):\n            if target - x in seen:\n                return [seen[target - x], i]\n            seen[x] = i\n        return []\n'
    )

    // 4. Bấm nút Run để chạy test case mẫu
    const runBtn = page.locator('button').filter({ hasText: /Run/i }).first()
    await expect(runBtn).toBeVisible()
    await runBtn.click()

    // 5. Bấm nút Submit để nộp bài lên Online Judge
    const submitBtn = page.locator('button').filter({ hasText: /Submit/i }).first()
    await expect(submitBtn).toBeVisible()
    await submitBtn.click()

    // Chờ quá trình chấm bài hoàn tất (hiển thị Accepted)
    await expect(page.locator('text=Accepted').first()).toBeVisible({ timeout: 10000 })

    // 6. Chuyển sang trang lịch sử nộp bài /submissions
    await page.goto('/submissions')
    await expect(page).toHaveURL(/.*\/submissions/)

    // Xác nhận thấy bài nộp Two Sum với trạng thái Accepted trong bảng lịch sử
    const subRow = page.locator('table, .ranking, .mobile-table-card').filter({ hasText: 'Two Sum' }).first()
    await expect(subRow).toBeVisible()
    await expect(subRow.locator('text=Accepted').first()).toBeVisible()
  })

  test('2. Đổi giao diện Sáng / Tối và kiểm tra trạng thái theme còn nguyên sau khi tải lại', async ({
    page,
  }) => {
    await page.goto('/')

    // Bấm nút chuyển sang Dark mode trên Header
    const darkBtn = page.locator('button').filter({ hasText: /Tối|Dark/i }).first()
    await darkBtn.click()

    // Kiểm tra thuộc tính data-theme="dark" trên thẻ <html>
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // Tải lại trang (F5 / Reload)
    await page.reload()

    // Kiểm tra data-theme vẫn giữ nguyên giá trị "dark" sau khi tải lại (Zero FOUC)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // Chuyển lại sang Light mode
    const lightBtn = page.locator('button').filter({ hasText: /Sáng|Light/i }).first()
    await lightBtn.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    // Tải lại trang một lần nữa
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })
})
