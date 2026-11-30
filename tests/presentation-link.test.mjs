import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8')
test('merchant presentation: the supplied document, with the product\'s current logo', async () => {
  const html = await read('public/vetrina-presentation.html')
  assert.match(html, /<!DOCTYPE html>/i)
  assert.match(html, /اشتراك سنوي إجباري للصيانة والتحديثات/)
  assert.match(html, /إجباري من السنة الأولى/)
  assert.doesNotMatch(html, /اختياري|اختيارية|السنة الأولى:.*مجانية/)
  assert.match(html, /<html lang="ar" dir="rtl">/)
  assert.match(html, /<title>فترينة \| Vetrina<\/title>/)
  // The page is one file: its images are embedded. The logo is embedded twice,
  // on the cover and in the contact section, and both copies are
  // public/vetrina-logo-full.png byte for byte. When that file is replaced,
  // this test fails until the page carries the new one as well.
  const embedded = /(<img class="logo(?: in)?" src=")data:image\/png;base64,([A-Za-z0-9+/=]+)(")/g
  const logo = (await readFile(new URL('../public/vetrina-logo-full.png', import.meta.url))).toString('base64')
  const copies = [...html.matchAll(embedded)].map(match => match[2])
  assert.equal(copies.length, 2)
  for (const copy of copies) assert.ok(copy === logo, 'the embedded logo is the current file')
  // Without the logo's bytes, the rest is the document as it was supplied,
  // apart from the two rules that size the logo (.cover .logo and .end .logo):
  // the new file has almost no empty margin, so its box is narrower.
  assert.equal(createHash('sha256').update(html.replace(embedded, '$1$3')).digest('hex'),
    '7f08bc58a6a7b67893fb505433c0009248ab0d0c439c99b8d744429781cac62e')
})
test('dashboard presentation CTA opens a secure new tab with dark gold styling', async () => {
  const page = await read('app/dashboard/page.js')
  // The button opens the pitch deck, which is served from public/.
  assert.match(page, /href="\/vetrina-pitch-deck.html" target="_blank" rel="noopener noreferrer"/)
  assert.match(await read('public/vetrina-pitch-deck.html'), /^<!doctype html>/i)
  assert.match(page, /شاهد العرض التقديمي/)
  assert.match(page, /hover:bg-gold\/20/)
  const config = await read('next.config.js')
  assert.match(config, /source: '\/vetrina-presentation.html'/)
  assert.match(config, /max-age=0, must-revalidate/)
})
