// The product's logo: public/vetrina-logo-full.png (hanger, VR and the wordmark)
// on every screen that shows it, public/vetrina-app-icon.png (hanger and VR) in
// the browser tab, and the same art on the app's charcoal for the home screen.
// The real components and the real root layout are rendered; only the session,
// router, font loader and backend clients are fixtures. The image files are
// decoded pixel by pixel.
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import zlib from 'node:zlib'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html dir="rtl"><body></body></html>', { url: 'https://local.test/dashboard' })
for (const key of ['window', 'document', 'HTMLElement', 'Node']) globalThis[key] = dom.window[key]
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator })
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { createElement } = await import('react')
const { renderToStaticMarkup } = await import('react-dom/server')
const { render, screen, within, cleanup } = await import('@testing-library/react')
afterEach(cleanup)

const LOGO = '/vetrina-logo-full.png'
const TAB_ICON = '/vetrina-app-icon.png'
// Web-sized copies of the supplied artwork (993x714 and 866x866).
const FULL = { width: 640, height: 460 }
const CHARCOAL = '#121212'

const nothing = 'export default () => null'
const stubs = {
  'next/navigation': 'export const usePathname = () => "/dashboard"; export const useRouter = () => ({ push() {} })',
  'next/font/google': 'const font = () => ({ className: "font", variable: "font-variable" }); export const Montserrat = font; export const Tajawal = font',
  SessionProvider: `export const useDashboardSession = () => ({ role: 'owner', storeId: 's1', stores: [{ id: 's1', name: 'فرع وهران' }] })`,
  OrdersBadge: nothing, ExpenseButton: nothing, ShiftManager: nothing, BranchStoreLinks: nothing,
  'app-context': 'export const getAppContext = async () => ({}); export const changeBranch = () => {}',
  'local-db': 'export const pendingRows = async () => []',
  sync: 'export const syncPending = async () => {}',
  device: 'export const describeDevice = async () => ({})',
  sessions: 'export const registerDeviceSession = async () => {}',
  supabase: 'export const supabase = { auth: { signInWithPassword: async () => ({}) } }',
}
const outfile = path.resolve('.cache/vetrina-logo/screens.mjs')
await build({
  stdin: { contents: `export { default as LoginForm } from './components/LoginForm'
    export { default as Sidebar } from './components/dashboard/Sidebar'
    export { default as TopBar } from './components/dashboard/TopBar'
    export { default as RootLayout, metadata, viewport } from './app/layout'
    export { viewport as storeViewport } from './app/s/layout'`, resolveDir: process.cwd() },
  outfile, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', loader: { '.js': 'jsx', '.css': 'empty' },
  alias: { '@': process.cwd() },
  external: ['react', 'react/*', 'react-dom', 'react-dom/*'],
  plugins: [{ name: 'logo-boundaries', setup(b) {
    b.onResolve({ filter: /^(next\/navigation|next\/font\/google|.*\/(SessionProvider|OrdersBadge|ExpenseButton|ShiftManager|BranchStoreLinks)|@\/lib\/(app-context|local-db|sync|device|sessions|supabase))$/ }, ({ path: id }) =>
      ({ path: id.startsWith('next/') ? id : path.basename(id), namespace: 'stub' }))
    b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path }) => ({ contents: stubs[path], loader: 'jsx' }))
  } }],
})
const { LoginForm, Sidebar, TopBar, RootLayout, metadata, viewport, storeViewport } = await import(pathToFileURL(outfile))

// An 8-bit RGB or RGBA PNG, not interlaced, as rows of pixels.
function decode(file) {
  const png = readFileSync(new URL(`../public/${file}`, import.meta.url))
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${file} is a PNG`)
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20), channels = { 2: 3, 6: 4 }[png[25]]
  assert.ok(png[24] === 8 && channels && png[28] === 0, `${file}: 8-bit RGB or RGBA, not interlaced`)
  const data = []
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)))
  }
  const raw = zlib.inflateSync(Buffer.concat(data)), stride = width * channels, pixels = Buffer.alloc(stride * height)
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
  }
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let i = 0; i < stride; i++) {
      const left = i >= channels ? pixels[y * stride + i - channels] : 0
      const up = y ? pixels[(y - 1) * stride + i] : 0
      const corner = y && i >= channels ? pixels[(y - 1) * stride + i - channels] : 0
      pixels[y * stride + i] = raw[y * (stride + 1) + 1 + i] + [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter]
    }
  }
  const at = (x, y) => [...pixels.subarray((y * width + x) * channels, (y * width + x + 1) * channels)]
  return { bytes: png.length, width, height, transparent: channels === 4, at }
}
// The share of the width that the visible art covers in a transparent file.
function artWidth({ width, height, at }) {
  let first = width, last = -1
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (at(x, y)[3] > 128) { first = Math.min(first, x); last = Math.max(last, x) }
  return (last - first + 1) / width
}
const hex = ([r, g, b]) => `#${[r, g, b].map(value => value.toString(16).padStart(2, '0')).join('')}`
// width and height attributes that follow the file's proportions: the layout does not jump while the image loads.
const proportional = image => Math.abs(Number(image.getAttribute('height')) - Number(image.getAttribute('width')) * FULL.height / FULL.width) <= 0.5

test('the logo and the tab icon are transparent PNGs, small enough for a login page on mobile data', () => {
  const logo = decode('vetrina-logo-full.png'), icon = decode('vetrina-app-icon.png')
  assert.deepEqual([logo.width, logo.height], [FULL.width, FULL.height])
  assert.deepEqual([icon.width, icon.height], [192, 192])
  for (const [name, file] of Object.entries({ logo, icon })) {
    assert.ok(file.transparent, `${name}: has an alpha channel`)
    for (const [x, y] of [[0, 0], [file.width - 1, 0], [0, file.height - 1], [file.width - 1, file.height - 1]]) {
      assert.equal(file.at(x, y)[3], 0, `${name}: the corner at ${x},${y} is clear, so the surface behind shows through`)
    }
  }
  assert.ok(logo.bytes <= 160 * 1024, `${logo.bytes} bytes`)
  assert.ok(icon.bytes <= 32 * 1024, `${icon.bytes} bytes`)
  // Almost no empty margin: an image box of 160px shows a logo of about 153px,
  // and the tab icon stays readable at 16px.
  assert.ok(artWidth(logo) >= 0.9, `logo art spans ${artWidth(logo)} of the file`)
  assert.ok(artWidth(icon) >= 0.85, `icon art spans ${artWidth(icon)} of the file`)
})

test('login: the full logo, 150-200px wide, opens the card', () => {
  const { container } = render(createElement(LoginForm))
  const logo = screen.getByAltText('Vetrina')
  assert.equal(logo.getAttribute('src'), LOGO)
  // (Comparing two elements with assert.equal would print both whole trees on failure.)
  assert.ok(container.querySelector('img') === logo, 'the logo is the first image on the card')
  const width = Number(logo.getAttribute('width'))
  assert.ok(width >= 150 && width <= 200, `${width}px is within the requested 150-200px`)
  assert.ok(logo.classList.contains(`w-[${width}px]`) && logo.classList.contains('h-auto'))
  assert.ok(proportional(logo))
  assert.ok(FULL.width >= width * 3, 'the file has enough pixels for 3x phone screens')
})

test('dashboard: the full logo tops the rail on desktop and the top bar on phones', () => {
  render(createElement('div', null, createElement(Sidebar, { active: '/dashboard' }), createElement(TopBar)))
  const rail = screen.getByRole('complementary')
  const onRail = within(rail).getByAltText('Vetrina')
  assert.ok(rail.firstElementChild === onRail, 'the logo is the first thing on the rail')
  assert.equal(onRail.getAttribute('src'), LOGO)
  // The rail's own width is the limit. The logo is as wide as the buttons under
  // it: the rail, less the navigation's 6px (px-1.5) of padding on each side.
  const railWidth = Number(rail.className.match(/(?:^|\s)w-\[(\d+)px\]/)[1])
  const width = Number(onRail.getAttribute('width'))
  assert.ok(within(rail).getByRole('navigation').classList.contains('px-1.5'))
  assert.equal(width, railWidth - 12)
  assert.ok(onRail.classList.contains(`w-[${width}px]`) && onRail.classList.contains('h-auto'))
  assert.ok(proportional(onRail))

  // Phones have no rail (it is hidden below md), so the top bar carries the logo there, and only there.
  assert.ok(rail.classList.contains('hidden') && rail.classList.contains('md:flex'))
  const onBar = within(screen.getByRole('banner')).getByAltText('Vetrina')
  assert.equal(onBar.getAttribute('src'), LOGO)
  assert.ok(onBar.classList.contains('md:hidden'))
  // 36px (h-9) is the height of the two lines of text beside it: the bar gets no taller.
  assert.ok(onBar.classList.contains('h-9') && onBar.classList.contains('w-auto'))
  assert.equal(onBar.getAttribute('height'), '36')
  assert.ok(proportional(onBar))
})

test('every screen shows the same file: the previous logo is not referenced any more', () => {
  const sources = []
  const walk = directory => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = `${directory}/${entry.name}`
      if (entry.isDirectory()) walk(file)
      else if (/\.jsx?$/.test(entry.name)) sources.push([file, readFileSync(file, 'utf8')])
    }
  }
  for (const directory of ['app', 'components', 'lib']) walk(directory)
  const screens = []
  for (const [file, source] of sources) {
    assert.doesNotMatch(source, /["'`]\/logo\.png/, `${file} still asks for the previous logo`)
    for (const tag of source.match(/<img\b[^>]*>/g) || []) {
      if (!/\balt="Vetrina"/.test(tag)) continue
      const attribute = name => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]
      assert.equal(attribute('src'), LOGO, file)
      const ratio = Number(attribute('width')) / Number(attribute('height'))
      assert.ok(Math.abs(ratio - FULL.width / FULL.height) < 0.02, `${file}: ${attribute('width')}x${attribute('height')} follows the file's proportions`)
      screens.push(file)
    }
  }
  // Login, sign-up, the two lock screens, the rail and the phone top bar.
  for (const file of ['components/LoginForm.js', 'app/signup/page.js', 'components/TrialCheck.js', 'app/super-admin/page.js',
    'components/dashboard/Sidebar.js', 'components/dashboard/TopBar.js']) assert.ok(screens.includes(file), file)
  // The previous logo's files are deleted, so nothing can show it by mistake.
  for (const file of ['logo.png', 'assets/logo.png', 'assets/logo-2.png', 'assets/deck/logo.png', 'images/pitch/logo.png']) {
    assert.equal(existsSync(new URL(`../public/${file}`, import.meta.url)), false, file)
  }
})

test('browser tab: the transparent icon; iPhone home screen: the copy on charcoal', () => {
  assert.deepEqual(metadata.icons.icon, [{ url: TAB_ICON, type: 'image/png' }])
  assert.deepEqual(metadata.icons.shortcut, [TAB_ICON])
  // iOS paints transparent pixels black and crops the corners: it gets an opaque icon.
  assert.deepEqual(metadata.icons.apple, [{ url: '/icon-192.png', type: 'image/png' }])
  assert.equal(decode('icon-192.png').transparent, false)

  const { document: page } = new JSDOM(renderToStaticMarkup(createElement(RootLayout, null, 'page'))).window
  assert.equal(page.querySelector('link[rel="icon"]').getAttribute('href'), TAB_ICON)
  assert.equal(page.querySelector('link[rel="apple-touch-icon"]').getAttribute('href'), '/icon-192.png')
  assert.equal(page.body.textContent, 'page')
})

test('installed app: the icons carry the art on charcoal, inside the area every launcher shape keeps', () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/manifest.json', import.meta.url), 'utf8'))
  // The theme colour is the logo's gold: the same gold as the app's own --gold,
  // so there is one gold everywhere. The manifest and the pages agree: a page's
  // own tag wins while it is open, and a different colour there would make the
  // bar change after the launch screen.
  const gold = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8').match(/--gold:\s*(#[0-9a-f]{6})/i)[1]
  assert.deepEqual([manifest.theme_color, viewport.themeColor], [gold, gold])
  // The launch screen stays charcoal, the colour the icons are drawn on
  // (checked below, pixel against manifest).
  assert.equal(manifest.background_color, CHARCOAL)
  // A storefront is the merchant's page, with the merchant's name and icon:
  // its bar does not take Vetrina's gold.
  assert.equal(storeViewport.themeColor, CHARCOAL)
  assert.deepEqual(manifest.icons.map(icon => `${icon.src} ${icon.sizes} ${icon.purpose}`),
    ['/icon-192.png 192x192 any', '/icon-512.png 512x512 any', '/icon-512.png 512x512 maskable'])

  for (const { src, sizes } of manifest.icons) {
    const icon = decode(src.slice(1))
    assert.equal(`${icon.width}x${icon.height}`, sizes, src)
    // Android puts a transparent icon on a white disc: gold on white. Opaque files avoid that.
    assert.equal(icon.transparent, false, src)
    assert.equal(hex(icon.at(0, 0)), manifest.background_color, `${src}: the plate is the splash colour`)
    // A maskable icon may be cut to a circle of 40% of its width around the
    // centre. The previous icon reached 57%, so launchers cut its wordmark.
    let farthest = 0, gold = 0
    const plate = icon.at(0, 0)
    for (let y = 0; y < icon.height; y++) {
      for (let x = 0; x < icon.width; x++) {
        const [r, g, b] = icon.at(x, y)
        if (Math.max(Math.abs(r - plate[0]), Math.abs(g - plate[1]), Math.abs(b - plate[2])) <= 24) continue
        farthest = Math.max(farthest, Math.hypot(x + 0.5 - icon.width / 2, y + 0.5 - icon.height / 2))
        if (r > g && g > b) gold++
      }
    }
    assert.ok(farthest <= icon.width * 0.4, `${src}: art reaches ${(farthest / icon.width * 100).toFixed(1)}% of the width from the centre`)
    // Not a shrunken mark either: the art uses most of that circle.
    assert.ok(farthest >= icon.width * 0.33, `${src}: art reaches only ${(farthest / icon.width * 100).toFixed(1)}%`)
    assert.ok(gold > icon.width * icon.height * 0.05, `${src}: the art is the gold mark`)
  }
})
