import { expect, test } from '@playwright/test'

test.describe('E2E: Complete Online Judge Flow & Theme Persistence', () => {
  test('1. Lọc bài, vào Workspace, Run code, Submit và kiểm tra kết quả Accepted ở Submissions', async ({
    page,
  }) => {
    // Submissions are stored under an authenticated account.
    const username = `e2e_${Date.now()}`
    await page.goto('/register')
    await page.locator('#auth-username').fill(username)
    await page.locator('input[type="email"]').fill(`${username}@example.test`)
    await page.locator('input[type="password"]').fill('StudyDemo42')
    await page.locator('form button[type="submit"]').click()
    await expect(page).toHaveURL(/\/problems$/)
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
    await expect(page.getByText('Accepted', { exact: true }).first()).toBeVisible()

    // 5. Bấm nút Submit để nộp bài lên Online Judge
    const submitBtn = page.locator('button').filter({ hasText: /Submit/i }).first()
    await expect(submitBtn).toBeVisible()
    const [submission] = await Promise.all([
      page.waitForResponse((response) =>
        response.url().endsWith('/api/submissions') && response.request().method() === 'POST'
      ),
      submitBtn.click(),
    ])
    expect(await submission.json()).toMatchObject({ verdict: 'Accepted' })
    await expect(page.getByText('Accepted', { exact: true }).first()).toBeVisible()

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
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')

    // Bấm nút chuyển sang Dark mode trên Header
    const darkBtn = page.getByRole('button', { name: /^(Tối|Dark)$/ })
    await darkBtn.click()

    // Kiểm tra thuộc tính data-theme="dark" trên thẻ <html>
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // Tải lại trang (F5 / Reload)
    await page.reload()

    // Kiểm tra data-theme vẫn giữ nguyên giá trị "dark" sau khi tải lại (Zero FOUC)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // Chuyển lại sang Light mode
    const lightBtn = page.getByRole('button', { name: /^(Sáng|Light)$/ })
    await lightBtn.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    // Tải lại trang một lần nữa
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })
})

test('workspace renders real samples and keeps sample input read-only', async ({ page }) => {
  await page.goto('/problems/binary-search')
  await expect(page.getByRole('heading', { name: /Binary Search|Tìm kiếm nhị phân/i })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^(Ví dụ|Example) 1$/ })).toBeVisible()
  const sampleInput = page.getByRole('textbox', { name: /Dữ liệu đầu vào|Input Parameters/i })
  await expect(sampleInput).toHaveValue(/^\[/)
  await expect(sampleInput).toHaveAttribute('readonly', '')
})

test('chat renders user and assistant messages as text', async ({ page }) => {
  const userText = "Learner's <b>sample</b>"
  const assistantText = 'Example <b>hint</b>'
  await page.route('**/api/chat*', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { messages: [] } })
    } else {
      await route.fulfill({ json: { reply: assistantText } })
    }
  })

  await page.goto('/problems/two-sum')
  await page.getByRole('button', { name: /^(Gợi ý AI|Academic Hint)$/i }).click()
  const chat = page.locator('.oj-chat-box')
  await chat.getByRole('textbox').fill(userText)
  await chat.getByRole('button', { name: /Gửi|Send/i }).click()
  await expect(chat.getByText(userText, { exact: true })).toBeVisible()
  await expect(chat.getByText(assistantText, { exact: true })).toBeVisible()
  await expect(chat.locator('.oj-msg-bubble b')).toHaveCount(0)
})
