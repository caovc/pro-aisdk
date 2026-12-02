import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const base = new URL(process.argv[2] || 'http://127.0.0.1:5173/')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  const page = await browser.newPage()
  for (const width of [1160, 390]) {
    await page.setViewportSize({ width, height: 820 })
    for (const vendor of ['openai', 'elevenlabs']) {
      base.hash = 'free-basics-transcribe-' + vendor
      await page.goto(base.href)
      const demo = page.getByRole('region', { name: 'Audio transcription' })
      const audio = demo.locator('audio')
      const seek = demo.getByRole('slider', { name: 'Seek recording' })
      await seek.waitFor()
      await page.waitForFunction(() => document.querySelector('.fwa-recording audio')?.duration > 0 && document.querySelector('.fwa-seek input')?.disabled === false)
      assert.ok(await demo.locator('.fwa-seek i').count() >= 30)
      await seek.focus()
      await seek.press('ArrowRight')
      assert.ok(await audio.evaluate(player => player.currentTime > 0))
      await demo.getByLabel('Player settings').click()
      await demo.getByLabel('Playback speed').selectOption('1.5')
      assert.equal(await audio.evaluate(player => player.playbackRate), 1.5)
      await demo.getByLabel('Player settings').click()
      await demo.getByRole('button', { name: 'Play recording' }).click()
      await page.waitForFunction(() => document.querySelector('.fwa-recording audio')?.currentTime > .08)
      await demo.getByRole('button', { name: 'Pause recording' }).click()
      await demo.getByRole('button', { name: 'Transcribe sample' }).click()
      await demo.getByText('Sample transcript · English').waitFor()
      await demo.getByLabel('Player settings').click()
      await demo.getByLabel('Sample audio').selectOption('2')
      assert.equal(await demo.getByText('Sample transcript · English').count(), 0)
      await demo.getByRole('button', { name: 'Transcribe sample' }).click()
      await demo.getByText('Bring a map and a pencil to the workshop.').waitFor()
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      console.log(base.hash + ' ' + width + 'px passed')
    }
  }
} finally {
  await browser.close()
}
