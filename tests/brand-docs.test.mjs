// The logos in the two static documents served from public/: the developer's
// mark (Attia Web Solution) in the pitch deck (cover and closing slide) and in
// the user guide (sidebar, plus the top of the page on phones), and the
// Vetrina logo on the deck's cover.
// The real files are parsed. jsdom applies their base styles; it does not
// evaluate media queries, so the @media blocks are read rule by rule.
import test from 'node:test'
import assert from 'node:assert/strict'
import zlib from 'node:zlib'
import { existsSync, readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const MARK = 'attia-logo.png'
const CREDIT = 'صُنع بواسطة Attia Web Solution'
const PUBLIC = new URL('../public/', import.meta.url)
const PHONE = { deck: '(max-width:760px)', guide: '(max-width:900px)' }

function open(file) {
  const { window } = new JSDOM(readFileSync(new URL(file, PUBLIC), 'utf8'))
  const { document } = window
  const matches = (element, selector) => { try { return element.matches(selector) } catch { return false } }
  // What the stylesheet gives `element` for `property`: on wide screens (the base
  // rules), or inside one @media block, where the last matching rule that sets
  // the property replaces the base value. Both files keep those blocks after
  // the base rules and use selectors of the same weight, so this is the cascade.
  function style(element, property, media) {
    let value = window.getComputedStyle(element).getPropertyValue(property), important = false
    if (media) {
      const block = [...document.styleSheets[0].cssRules].find(rule => rule.media?.mediaText === media)
      assert.ok(block, `${file} has an @media ${media} block`)
      for (const rule of block.cssRules) {
        if (!rule.style?.getPropertyValue(property) || !matches(element, rule.selectorText)) continue
        value = rule.style.getPropertyValue(property)
        important = rule.style.getPropertyPriority(property) === 'important'
      }
    }
    return { value, important }
  }
  const shown = (element, media) => style(element, 'display', media).value !== 'none'
  return { document, style, shown }
}

test('pitch deck cover: the mark sits beside the Vetrina logo, and below the tagline on phones and in print', () => {
  const { document, style, shown } = open('vetrina-pitch-deck.html')
  const [side, vetrina, tagline, below, heading] = document.querySelector('#slide-1 .content').children
  assert.deepEqual(
    [side.className, vetrina.className, tagline.textContent, below.className, heading.tagName],
    ['maker side', 'hero-logo', 'THE ART OF RETAIL', 'maker below', 'H1'])
  for (const mark of [side, below]) {
    assert.equal(mark.getAttribute('src'), MARK)
    assert.match(mark.alt, /Attia Web Solution$/)
    // The file is 360x208: without this its height attribute would stretch it.
    assert.equal(style(mark, 'height').value, 'auto')
  }
  // One copy shows at a time. Beside the logo the slide gets no taller, so the
  // button under the headline stays on the first screen of a laptop.
  assert.deepEqual([shown(side), shown(below)], [true, false], 'wide screens: beside the logo')
  // The two logos differ in height: both are centred on the same line.
  assert.deepEqual([vetrina, side].map(image => style(image, 'vertical-align').value), ['middle', 'middle'])
  for (const media of [PHONE.deck, 'print']) {
    assert.deepEqual([shown(side, media), shown(below, media)], [false, true], `${media}: below the tagline`)
  }
})

test('pitch deck cover: the Vetrina logo has a transparent background, and the tagline sits on its own line under the logos', () => {
  const { document, style } = open('vetrina-pitch-deck.html')
  const logo = document.querySelector('#slide-1 .hero-logo')
  // images/pitch/logo.png is the same artwork on an opaque black background,
  // which showed as a black rectangle on the navy slide. The cover uses the
  // app's own logo instead: 8-bit RGBA (colour type 6) with a clear corner.
  assert.equal(logo.getAttribute('src'), 'logo.png')
  assert.equal(document.querySelectorAll('img[src="images/pitch/logo.png"]').length, 0)
  const png = readFileSync(new URL('logo.png', PUBLIC))
  const data = []
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)))
  }
  // Byte 0 is the row filter; bytes 1-4 are the corner pixel. Its alpha is 0.
  assert.deepEqual([png[24], png[25], zlib.inflateSync(Buffer.concat(data))[4]], [8, 6, 0])
  // .en alone makes the tagline inline-block: on wide screens it then shares
  // the logos' line and pushes them off-centre.
  assert.equal(style(document.querySelector('#slide-1 .brandline'), 'display').value, 'block')
  // Printed slides lay their content out as a flex column, where an image
  // sticks to the right edge unless it centres itself.
  assert.equal(style(logo, 'align-self', 'print').value, 'center')
})

test('pitch deck closing slide: the new mark replaces the old logo, centred above the studio name', () => {
  const { document, style } = open('vetrina-pitch-deck.html')
  const [mark, studio] = document.querySelector('#slide-10 .content').children
  assert.equal(mark.getAttribute('src'), MARK)
  assert.match(mark.alt, /Attia Web Solution$/)
  // The company's name is singular: "Solution".
  assert.equal(studio.textContent, 'ATTIA WEB SOLUTION')
  assert.equal(document.querySelector('#slide-10 .fineprint .en').textContent, 'Vetrina · By Attia Web Solution')
  assert.doesNotMatch(document.documentElement.outerHTML, /solutions/i)
  assert.ok(studio.classList.contains('studio'))
  assert.equal(document.documentElement.outerHTML.includes('images/pitch/attia-logo.png'), false, 'the old logo is no longer referenced')
  // A block with auto side margins: centred, with the name on the line below.
  assert.deepEqual(['display', 'margin-left', 'margin-right'].map(property => style(mark, property).value), ['block', 'auto', 'auto'])
  // The old logo was squeezed into a fixed 95x105 box. The new file is wide
  // (360x208), so every mode sets a width only and lets the height follow.
  for (const media of [undefined, PHONE.deck, 'print']) assert.equal(style(mark, 'height', media).value, 'auto', media)
})

test('guide sidebar: the mark replaces the previous logo, with the credit right under it', () => {
  const { document, style } = open('vetrina-guide.html')
  const [brand, credit] = document.querySelector('.sb').children
  const logo = brand.querySelector('img')
  assert.equal(logo.getAttribute('src'), MARK)
  assert.equal(document.querySelectorAll('img[src="assets/logo.png"]').length, 0, 'the previous logo is gone')
  assert.equal(brand.querySelector('div').textContent, 'دليل الاستخدامVetrina', 'the title is unchanged')
  assert.deepEqual([credit.className, credit.textContent], ['by', CREDIT])
  // As tall as the logo it replaces; width:auto keeps the file's proportions
  // in spite of its width attribute.
  assert.deepEqual([style(logo, 'height').value, style(logo, 'width').value], ['46px', 'auto'])
})

test('guide on phones: the sidebar is a closed sheet there, so the mark and the credit also open the page', () => {
  const { document, style, shown } = open('vetrina-guide.html')
  const [header, hero] = document.querySelector('main').children
  assert.deepEqual([header.className, hero.className], ['mk', 'hero'])
  assert.equal(header.querySelector('img').getAttribute('src'), MARK)
  assert.equal(header.querySelector('.by').textContent, CREDIT)
  // Why the copy exists: at this width the sidebar is moved off screen until
  // the index button is pressed.
  assert.match(style(document.querySelector('.sb'), 'transform', PHONE.guide).value, /^translateY\(1\d\d%\)$/)
  assert.deepEqual([shown(header), shown(header, PHONE.guide)], [false, true])
  // Printed pages stay as they were. !important, because paper narrower than
  // 900px also matches the phone rule.
  assert.deepEqual(style(header, 'display', 'print'), { value: 'none', important: true })
})

test('both documents: every local image they reference exists', () => {
  for (const file of ['vetrina-pitch-deck.html', 'vetrina-guide.html']) {
    const sources = [...open(file).document.querySelectorAll('img')].map(image => image.getAttribute('src'))
    assert.ok(sources.includes(MARK), file)
    for (const source of sources) assert.ok(existsSync(new URL(source, PUBLIC)), `${file}: ${source}`)
  }
})
