import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const html = readFileSync(new URL('../public/intro.html', import.meta.url), 'utf8')
const document = new JSDOM(html).window.document

test('intro: Arabic RTL document and mobile viewport', () => {
  assert.equal(document.documentElement.lang, 'ar')
  assert.equal(document.documentElement.dir, 'rtl')
  assert.match(document.querySelector('meta[name="viewport"]').content, /width=device-width/)
  assert.ok(document.querySelector('main h1'))
})

test('intro: the company is named "Attia Web Solution", under the logo and in the footer', () => {
  assert.equal(document.querySelector('.eyebrow').textContent, 'من Attia Web Solution')
  assert.equal(document.querySelector('footer .wrap').lastChild.textContent, 'حلول رقمية متكاملة من Attia Web Solution')
  // Title, description and attributes included: every mention in the page,
  // however it is spaced or cased, is spelled the same way.
  assert.deepEqual([...new Set(html.match(/attia\s*web\s*solutions?/gi))], ['Attia Web Solution'])
})

test('intro: the two actions open the pitch deck and the guide in safe new tabs', () => {
  const links = [...document.querySelectorAll('.actions a')]
  assert.deepEqual(links.map(a => a.href), [
    'https://vetrina-app-wheat.vercel.app/vetrina-pitch-deck.html',
    'https://vetrina-app-wheat.vercel.app/vetrina-guide.html',
  ])
  for (const a of links) {
    assert.equal(a.target, '_blank')
    assert.ok(a.relList.contains('noopener'))
    assert.ok(a.relList.contains('noreferrer'))
    // Both documents are served from public/: the link must not lead to a 404.
    assert.ok(existsSync(new URL(`../public${new URL(a.href).pathname}`, import.meta.url)), a.href)
  }
})

test('intro: the logo is the product\'s full logo, a local PNG with an accessible alternative', () => {
  const logo = document.querySelector('img.logo')
  assert.equal(logo.getAttribute('src'), '/vetrina-logo-full.png')
  assert.ok(logo.alt.includes('Vetrina'))
  const asset = new URL('../public/vetrina-logo-full.png', import.meta.url)
  assert.ok(existsSync(asset))
  assert.equal(readFileSync(asset).subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  // The attributes give the file's size (640x460), so the page does not jump
  // while it loads; the stylesheet sets a width, and the height follows it.
  assert.deepEqual([logo.getAttribute('width'), logo.getAttribute('height')], ['640', '460'])
  assert.equal(document.defaultView.getComputedStyle(logo).height, 'auto')
})

test('intro: responsive and reduced-motion rules remain; no executable scripts or forms', () => {
  assert.match(html, /@media\(max-width:620px\)/)
  assert.match(html, /\.actions\{grid-template-columns:1fr\}/)
  assert.match(html, /\.features\{grid-template-columns:1fr\}/)
  assert.match(html, /prefers-reduced-motion:reduce/)
  assert.equal(document.querySelectorAll('script, form, iframe').length, 0)
})
