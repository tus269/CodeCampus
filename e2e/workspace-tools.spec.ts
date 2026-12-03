import { expect, test } from '@playwright/test'

const openHint = /^(Gợi ý AI|Academic Hint)$/
const hideHint = /^(Ẩn|Hide)$/
const chatResizer = /Điều chỉnh chiều cao gợi ý AI|Resize Academic Hint height/

test('Tab and Shift+Tab edit indentation and Escape lets focus leave the editor', async ({ page }) => {
  await page.goto('/problems/two-sum')
  const editor = page.locator('.editor-textarea')
  await editor.fill('first\nsecond\nthird')
  await editor.press('ControlOrMeta+Home')
  await editor.press('Tab')
  await expect(editor).toHaveValue('    first\nsecond\nthird')
  await expect(editor).toBeFocused()
  await editor.press('ControlOrMeta+z')
  await expect(editor).toHaveValue('first\nsecond\nthird')

  // A selection ending at the next line start does not indent that next line.
  await editor.evaluate((element: HTMLTextAreaElement) => element.setSelectionRange(0, 13))
  await editor.press('Tab')
  await expect(editor).toHaveValue('    first\n    second\nthird')
  await editor.press('Shift+Tab')
  await expect(editor).toHaveValue('first\nsecond\nthird')
  await editor.press('Escape')
  await editor.press('Tab')
  await expect(editor).not.toBeFocused()
})

test('JavaScript uses two spaces and outdent handles pasted tabs', async ({ page }) => {
  await page.goto('/problems/two-sum')
  await page.locator('.editor-controls select').selectOption('JavaScript')
  const editor = page.locator('.editor-textarea')
  await editor.fill('\treturn 1')
  await editor.press('End')
  await editor.press('Shift+Tab')
  await expect(editor).toHaveValue('return 1')
  await editor.press('Home')
  await editor.press('Tab')
  await expect(editor).toHaveValue('  return 1')
})

test('Academic Hint can be resized, hidden, reopened, and keeps its transcript and size', async ({ page }) => {
  await page.route('**/api/chat*', (route) =>
    route.fulfill({ json: route.request().method() === 'GET' ? { messages: [] } : { reply: 'Try [3, 3].' } })
  )
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.goto('/problems/two-sum')
  const toggle = page.getByRole('button', { name: openHint })
  const editor = page.locator('.editor-textarea')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const chat = page.locator('.oj-chat-box')
  const split = page.getByRole('separator', { name: chatResizer })
  await expect(split).toHaveAttribute('aria-valuenow', '45')
  const originalHeight = (await chat.boundingBox())!.height
  const originalEditorHeight = (await editor.boundingBox())!.height

  const handle = (await split.boundingBox())!
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
  await page.mouse.down()
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2 - 95, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => (await chat.boundingBox())!.height).toBeGreaterThan(originalHeight + 55)
  await expect.poll(async () => (await editor.boundingBox())!.height).toBeLessThan(originalEditorHeight)
  await split.press('End')
  await expect(split).toHaveAttribute('aria-valuenow', '75')
  await split.press('Home')
  await expect(split).toHaveAttribute('aria-valuenow', '35')
  await split.press('ArrowUp')
  await expect(split).toHaveAttribute('aria-valuenow', '40')

  await chat.getByRole('button', { name: /Trường hợp biên|Edge cases/ }).click()
  await expect(chat.getByText(/\[3, 3\]/)).toBeVisible()
  await chat.getByRole('button', { name: hideHint }).click()
  await expect(chat).toBeHidden()
  await expect(toggle).toBeFocused()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect.poll(async () => (await editor.boundingBox())!.height).toBeGreaterThan(originalEditorHeight)

  await toggle.click()
  await expect(chat.getByText(/\[3, 3\]/)).toBeVisible()
  await expect(split).toHaveAttribute('aria-valuenow', '40')
  await page.reload()
  await toggle.click()
  await expect(split).toHaveAttribute('aria-valuenow', '40')
})

test('on a narrow screen hiding Academic Hint returns to the editor and preserves a draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/problems/binary-search')
  const toggle = page.getByRole('button', { name: openHint })
  const chat = page.locator('.oj-chat-box')
  await toggle.click()
  await expect(chat).toBeVisible()
  await expect(page.getByRole('separator', { name: chatResizer })).toBeHidden()
  await chat.getByRole('textbox').fill('Draft about the bounds')
  await chat.getByRole('button', { name: hideHint }).click()
  await expect(chat).toBeHidden()
  await expect(page.locator('.editor-textarea')).toBeVisible()
  await toggle.click()
  await expect(chat.getByRole('textbox')).toHaveValue('Draft about the bounds')
})

test('chat keeps failed questions editable and accepts a retry', async ({ page }) => {
  let requests = 0
  await page.route('**/api/chat*', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { messages: [] } })
    } else if (++requests === 1) {
      await route.fulfill({ status: 503, json: { error: 'Unavailable' } })
    } else {
      await route.fulfill({ json: { reply: 'Check the first and last indices.' } })
    }
  })
  await page.goto('/problems/binary-search')
  await page.getByRole('button', { name: openHint }).click()
  const chat = page.locator('.oj-chat-box')
  const input = chat.getByRole('textbox')
  const question = 'How do I handle the boundaries?'
  await input.fill(question)
  const send = chat.getByRole('button', { name: /^(Gửi|Send)$/ })
  await send.click()
  await expect(chat.getByRole('alert')).toBeVisible()
  await expect(input).toHaveValue(question)
  await send.click()
  await expect(chat.getByRole('alert')).toBeHidden()
  await expect(chat.getByText(question, { exact: true })).toHaveCount(1)
  await expect(chat.getByText('Check the first and last indices.')).toBeVisible()
})
