// The logos in the two static documents served from public/: the product's
// logo (Vetrina) and the developer's mark (Attia Web Solution), together on the
// pitch deck's cover and closing slide and in the user guide (sidebar, plus the
// top of the page on phones).
// The real files are parsed. jsdom applies their base styles; it does not
// evaluate media queries, so the @media blocks are read rule by rule.
import test from 'node:test'
import assert from 'node:assert/strict'
import zlib from 'node:zlib'
import { existsSync, readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const MARK = 'attia-logo.png'
const LOGO = 'vetrina-logo-full.png'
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
    // jsdom loses a longhand such as margin-top:calc(var(--logo)*.07) when an
    // earlier rule set the shorthand. The rules themselves still hold it.
    if (!value) {
      for (const rule of document.styleSheets[0].cssRules) {
        if (rule.style?.getPropertyValue(property) && matches(element, rule.selectorText)) value = rule.style.getPropertyValue(property)
      }
    }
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

test('pitch deck cover: the Vetrina logo is the new transparent file, and the tagline sits on its own line under the logos', () => {
  const { document, style } = open('vetrina-pitch-deck.html')
  const logo = document.querySelector('#slide-1 .hero-logo')
  const tagline = document.querySelector('#slide-1 .brandline')
  assert.equal(logo.getAttribute('src'), LOGO)
  // The attributes give the file's size, so the slide does not jump while it
  // loads. Every mode sets a width only: the height follows the file.
  assert.deepEqual([logo.getAttribute('width'), logo.getAttribute('height')], ['640', '460'])
  for (const media of [undefined, PHONE.deck, 'print']) assert.equal(style(logo, 'height', media).value, 'auto', media)
  // An opaque background would show as a rectangle on the navy slide. The file
  // is 8-bit RGBA (colour type 6) with a clear corner.
  const png = readFileSync(new URL(LOGO, PUBLIC))
  const data = []
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)))
  }
  // Byte 0 is the row filter; bytes 1-4 are the corner pixel. Its alpha is 0.
  assert.deepEqual([png[24], png[25], zlib.inflateSync(Buffer.concat(data))[4]], [8, 6, 0])
  // .en alone makes the tagline inline-block: on wide screens it then shares
  // the logos' line and pushes them off-centre.
  assert.equal(style(tagline, 'display').value, 'block')
  // The file has almost no empty margin under the wordmark: the tagline keeps
  // its own distance, a share of the logo's width.
  assert.equal(style(logo, 'width').value, 'var(--logo)')
  assert.match(style(tagline, 'margin-top').value, /^calc\(var\(--logo\)\*\.\d+\)$/)
  // Printed slides lay their content out as a flex column, where an image
  // sticks to the right edge unless it centres itself.
  assert.equal(style(logo, 'align-self', 'print').value, 'center')
})

test('pitch deck closing slide: the Vetrina logo and the mark share one row, the mark above the studio name', () => {
  const { document, style } = open('vetrina-pitch-deck.html')
  const [row, eyebrow] = document.querySelector('#slide-10 .content').children
  const [vetrina, maker] = row.children
  const [mark, studio] = maker.children
  assert.deepEqual([row.className, maker.className, eyebrow.className], ['signoff', 'signoff-maker', 'eyebrow'])
  assert.equal(vetrina.getAttribute('src'), LOGO)
  assert.match(vetrina.alt, /Vetrina$/)
  assert.equal(mark.getAttribute('src'), MARK)
  assert.match(mark.alt, /Attia Web Solution$/)
  // The company's name is singular: "Solution".
  assert.equal(studio.textContent, 'ATTIA WEB SOLUTION')
  assert.equal(document.querySelector('#slide-10 .fineprint .en').textContent, 'Vetrina · By Attia Web Solution')
  assert.doesNotMatch(document.documentElement.outerHTML, /solutions/i)
  assert.ok(studio.classList.contains('studio'))
  assert.equal(document.documentElement.outerHTML.includes('images/pitch/attia-logo.png'), false, 'the old logo is no longer referenced')
  // One row in every mode, so the slide is no taller than it was with the mark
  // alone. The product comes first, on the left as on the cover, whichever way
  // the page reads; a hairline separates the two.
  for (const media of [undefined, PHONE.deck, 'print']) assert.equal(style(row, 'display', media).value, 'flex', media)
  assert.deepEqual(['direction', 'align-items', 'justify-content'].map(property => style(row, property).value), ['ltr', 'center', 'center'])
  assert.match(style(maker, 'border-left').value, /^1px solid/)
  // The mark is a block with auto side margins: centred, with the name on the line below.
  assert.deepEqual(['display', 'margin-left', 'margin-right'].map(property => style(mark, property).value), ['block', 'auto', 'auto'])
  // Both files are wider than tall (640x460 and 360x208): every mode sets a
  // width only and lets the height follow.
  for (const image of [vetrina, mark]) {
    for (const media of [undefined, PHONE.deck, 'print']) assert.equal(style(image, 'height', media).value, 'auto', `${image.className} ${media}`)
  }
  // On phones the pair has to fit 320px: the three widths shrink with the screen.
  for (const [element, property] of [[vetrina, 'width'], [mark, 'width'], [studio, 'font-size']]) {
    assert.match(style(element, property, PHONE.deck).value, /^min\(.+vw\)$/, `${element.className} ${property}`)
  }
})

test('guide sidebar: the Vetrina logo on top, then the mark beside the title, with the credit right under it', () => {
  const { document, style } = open('vetrina-guide.html')
  const [vetrina, brand, credit] = document.querySelector('.sb').children
  assert.deepEqual([vetrina.tagName, vetrina.getAttribute('src'), vetrina.alt], ['IMG', LOGO, 'Vetrina'])
  // Centred in the column, at a set width; the height follows the file (640x460).
  assert.deepEqual(['display', 'width', 'height', 'margin-left', 'margin-right'].map(property => style(vetrina, property).value),
    ['block', '150px', 'auto', 'auto', 'auto'])
  const logo = brand.querySelector('img')
  assert.equal(logo.getAttribute('src'), MARK)
  assert.equal(document.querySelectorAll('img[src="assets/logo.png"]').length, 0, 'the previous logo is gone')
  assert.equal(brand.querySelector('div').textContent, 'دليل الاستخدامVetrina', 'the title is unchanged')
  assert.deepEqual([credit.className, credit.textContent], ['by', CREDIT])
  // As tall as the logo it replaced; width:auto keeps the file's proportions
  // in spite of its width attribute.
  assert.deepEqual([style(logo, 'height').value, style(logo, 'width').value], ['46px', 'auto'])
})

test('guide on phones: the sidebar is a closed sheet there, so the logo, the mark and the credit open the page', () => {
  const { document, style, shown } = open('vetrina-guide.html')
  const [header, hero] = document.querySelector('main').children
  assert.deepEqual([header.className, hero.className], ['mk', 'hero'])
  const [vetrina, mark] = header.querySelectorAll('img')
  assert.deepEqual([vetrina.getAttribute('src'), mark.getAttribute('src')], [LOGO, MARK])
  // The header gives its images the mark's height, 46px. The logo sets its own
  // size, or it would be squeezed to 140x46.
  assert.deepEqual([style(mark, 'height').value, style(mark, 'width').value], ['46px', 'auto'])
  assert.deepEqual([style(vetrina, 'width').value, style(vetrina, 'height').value], ['140px', 'auto'])
  assert.equal(header.querySelector('.by').textContent, CREDIT)
  // Why the copy exists: at this width the sidebar is moved off screen until
  // the index button is pressed.
  assert.match(style(document.querySelector('.sb'), 'transform', PHONE.guide).value, /^translateY\(1\d\d%\)$/)
  assert.deepEqual([shown(header), shown(header, PHONE.guide)], [false, true])
  // The sheet itself is the index: it leaves the logo out and keeps the room for its rows.
  const inSheet = document.querySelector('.sb').firstElementChild
  assert.deepEqual([shown(inSheet), shown(inSheet, PHONE.guide)], [true, false])
  // Printed pages stay as they were. !important, because paper narrower than
  // 900px also matches the phone rule.
  assert.deepEqual(style(header, 'display', 'print'), { value: 'none', important: true })
})

test('the documents: every local image they reference exists, and none is the previous Vetrina logo', () => {
  // The deck and the guide carry both logos; the intro page and the older deck carry the product's.
  const documents = { 'vetrina-pitch-deck.html': [LOGO, MARK], 'vetrina-guide.html': [LOGO, MARK], 'intro.html': [LOGO], 'vetrina-deck.html': [LOGO] }
  for (const [file, expected] of Object.entries(documents)) {
    // intro.html addresses its logo from the site root.
    const sources = [...open(file).document.querySelectorAll('img')].map(image => image.getAttribute('src').replace(/^\//, ''))
    for (const source of expected) assert.ok(sources.includes(source), `${file}: ${source}`)
    for (const source of sources) {
      assert.ok(existsSync(new URL(source, PUBLIC)), `${file}: ${source}`)
      assert.doesNotMatch(source, /(^|\/)logo(-2)?\.png$/, `${file}: ${source}`)
    }
  }
})
