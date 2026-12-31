// Check the actual streamed pages and a selection from the standalone catalog.
import { context } from 'esbuild'
import { chromium } from 'playwright-core'
import { fileURLToPath } from 'node:url'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const server = await context({})
let browser
try {
  const {port} = await server.serve({host: '127.0.0.1', port: 0, servedir: root + 'dist'})
  const base = 'http://127.0.0.1:' + port
  browser = await chromium.launch({
    ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {channel: 'chrome'}),
    args: ['--enable-gpu','--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage({viewport: {width: 1170, height: 790}, reducedMotion: 'reduce'})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if(r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(r.status() + ' ' + r.url()) })
  const shot = async name => {
    if (!process.env.ATELIER_SHOTS) return
    mkdirSync(process.env.ATELIER_SHOTS, { recursive: true })
    await page.screenshot({ path: process.env.ATELIER_SHOTS + '/' + name + '.jpg', quality: 87 })
  }
  await page.goto(base + '/example/')
  await page.locator('#download[href="Modules/chesterfield.glb"]').waitFor()
  await shot('library')
  const catalog = JSON.parse(readFileSync(root + 'Atelier/Catalog.json'))
  assert.equal(await page.locator('select option').count(), Object.keys(catalog).length)
  await page.setViewportSize({width: 375,height: 780})
  for (const id of Object.keys(catalog)) {
    await page.locator('select').selectOption(id)
    await page.locator('#download[href="' + catalog[id].file + '"]').waitFor()
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth),id)
    if (id === 'ficus') await shot('phone')
  }
  console.log('Loaded all models on a phone viewport.')
  await page.setViewportSize({width: 1170, height: 790})
  await page.goto(base)
  await page.locator('#stage canvas:visible').waitFor()
  assert.equal(await page.locator('#current').textContent(), 'Studio')
  await page.locator('#strip button').filter({hasText:/^Tea lounge$/}).first().click()
  await page.waitForFunction(() => document.querySelector('#current').textContent === 'Tea lounge')
  await shot('tour')
  await page.locator('#gallery').click()
  assert.equal(await page.locator('#strip button').count(), 14)
  assert.deepEqual(errors, [])
  console.log('Streamed room, tea lounge navigation and gallery passed.')
} finally {
  await browser?.close()
  await server.dispose()
}
