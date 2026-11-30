// The developer's mark (Attia Web Solution): on the login card above the
// fields, and as a small signature at the foot of the dashboard rail.
// The real components are rendered; only the session, router, font loader and
// backend clients are fixtures. The real service worker runs in a sandbox: how
// it keeps the mark, the product's logo and the icons.
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import vm from 'node:vm'
import zlib from 'node:zlib'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html dir="rtl"><body></body></html>', { url: 'https://local.test/login' })
for (const key of ['window', 'document', 'HTMLElement', 'Node']) globalThis[key] = dom.window[key]
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator })
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { createElement } = await import('react')
const { render, screen, within, cleanup } = await import('@testing-library/react')
afterEach(cleanup)

const MARK = '/attia-logo.png'
// The product's own logo, which the mark sits under. tests/vetrina-logo.test.mjs covers it.
const PRODUCT = '/vetrina-logo-full.png'
// public/attia-logo.png is a web-sized copy of the supplied artwork (858x496):
// 3x the widest size it is shown at, so it stays sharp on phone screens.
const SOURCE = { width: 360, height: 208 }

const stubs = {
  'next/navigation': 'export const usePathname = () => "/dashboard"; export const useRouter = () => ({ push() {} })',
  'next/font/google': `export const Montserrat = options => { globalThis.brandFontOptions = options; return { className: 'font-montserrat' } }`,
  SessionProvider: 'export const useDashboardSession = () => ({ role: "owner" })',
  OrdersBadge: 'export default () => null',
  'app-context': 'export const getAppContext = async () => ({})',
  device: 'export const describeDevice = async () => ({})',
  sessions: 'export const registerDeviceSession = async () => {}',
  supabase: 'export const supabase = { auth: { signInWithPassword: async () => ({}) } }',
}
const outfile = path.resolve('.cache/brand-logo/components.mjs')
await build({
  stdin: { contents: `export { default as LoginForm } from './components/LoginForm';
    export { default as Sidebar } from './components/dashboard/Sidebar'`, resolveDir: process.cwd() },
  outfile, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', loader: { '.js': 'jsx' },
  external: ['react', 'react/*', 'react-dom', 'react-dom/*'],
  plugins: [{ name: 'brand-boundaries', setup(b) {
    b.onResolve({ filter: /^(next\/navigation|next\/font\/google|.*\/(SessionProvider|OrdersBadge)|@\/lib\/(app-context|device|sessions|supabase))$/ }, ({ path: id }) =>
      ({ path: id.startsWith('next/') ? id : path.basename(id), namespace: 'stub' }))
    b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path }) => ({ contents: stubs[path], loader: 'jsx' }))
  } }],
})
const { LoginForm, Sidebar } = await import(pathToFileURL(outfile))
const comesBefore = (a, b) => Boolean(a.compareDocumentPosition(b) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING)

test('the mark is a real transparent PNG, so the dark surface shows through', async () => {
  const png = await readFile('public/attia-logo.png')
  // The login page is opened on mobile data: keep the developer's mark light.
  assert.ok(png.length <= 100 * 1024, `${png.length} bytes`)
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  // IHDR: 8-bit RGBA (colour type 6) at the size the width/height attributes assume.
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]], [SOURCE.width, SOURCE.height, 8, 6])
  const chunks = []
  for (let at = 8; at < png.length;) {
    const size = png.readUInt32BE(at)
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') chunks.push(png.subarray(at + 8, at + 8 + size))
    at += size + 12
  }
  // Byte 0 is the row filter; bytes 1-4 are the corner pixel. Its alpha is 0.
  assert.equal(zlib.inflateSync(Buffer.concat(chunks))[4], 0)
})

test('login: the mark is added under the product logo and above the fields, with the company name beneath it', () => {
  const { container } = render(createElement(LoginForm))
  const product = container.querySelector(`img[src="${PRODUCT}"]`)
  const mark = container.querySelector(`img[src="${MARK}"]`)
  const username = screen.getByLabelText('اسم المستخدم')
  assert.ok(product, 'the Vetrina logo stays on the login card')
  assert.ok(mark, 'the developer mark is on the login card')
  assert.ok(comesBefore(product, mark) && comesBefore(mark, username))

  const width = Number(mark.getAttribute('width'))
  assert.ok(width >= 120 && width <= 150, `${width}px is within the requested 120-150px`)
  assert.ok(SOURCE.width >= width * 3, 'the file has enough pixels for 3x phone screens')
  assert.ok(mark.classList.contains(`w-[${width}px]`))
  // The height attribute follows the file's ratio, so the card does not jump while it loads.
  assert.equal(Number(mark.getAttribute('height')), Math.round(width * SOURCE.height / SOURCE.width))

  const name = mark.nextElementSibling
  assert.equal(name.textContent, 'ATTIA WEB SOLUTION')
  assert.ok(comesBefore(name, username))
  // Formatting of the brand reference: Montserrat ExtraBold, 0.28em tracking, gold; small.
  assert.deepEqual(globalThis.brandFontOptions, { subsets: ['latin'], weight: '800', display: 'swap' })
  for (const cls of ['font-montserrat', 'font-extrabold', 'tracking-[0.28em]', 'pl-[0.28em]', 'text-gold', 'text-[10px]']) {
    assert.ok(name.classList.contains(cls), cls)
  }
})

test('dashboard rail: the mark is a 40px signature at the foot, after the navigation', () => {
  render(createElement(Sidebar, { active: '/dashboard' }))
  const rail = screen.getByRole('complementary')
  const mark = within(rail).getByAltText('Attia Web Solution')
  assert.equal(mark.getAttribute('src'), MARK)
  assert.equal(mark.getAttribute('width'), '40')
  assert.equal(Number(mark.getAttribute('height')), Math.round(40 * SOURCE.height / SOURCE.width))
  // The rail is hidden on phones: a lazy image there is never downloaded.
  assert.equal(mark.getAttribute('loading'), 'lazy')

  const foot = mark.parentElement
  assert.equal(rail.lastElementChild, foot)
  assert.ok(foot.classList.contains('mt-auto'), 'pushed to the bottom of the rail')
  assert.equal(foot.textContent, '', 'the signature is the logo alone')
  assert.equal(rail.firstElementChild.getAttribute('src'), PRODUCT, 'the product logo keeps the top of the rail')
  assert.ok(comesBefore(within(rail).getByRole('navigation'), mark))
})

// Runs public/service-worker.js as shipped, with a fake cache and network.
async function serviceWorker() {
  const listeners = {}, stored = new Map(), precached = [], fetched = []
  const cache = {
    addAll: async urls => { precached.push(...urls) },
    add: async () => {},
    put: async (request, response) => { stored.set(request.url, response) },
  }
  vm.runInNewContext(await readFile('public/service-worker.js', 'utf8'), {
    URL,
    self: {
      location: { origin: 'https://local.test' },
      addEventListener: (type, listener) => { listeners[type] = listener },
      skipWaiting() {},
      clients: { claim: async () => {} },
    },
    caches: { open: async () => cache, match: async request => stored.get(request.url), keys: async () => [], delete: async () => true },
    fetch: async request => { fetched.push(request.url); return { ok: true, clone() { return this } } },
  })
  const dispatch = async (type, init = {}) => {
    const pending = []
    let response
    listeners[type]({ ...init, waitUntil: promise => pending.push(promise), respondWith: promise => { response = promise } })
    const result = await response
    await Promise.all(pending)
    return { handled: response !== undefined, result }
  }
  const get = pathname => dispatch('fetch', { request: { method: 'GET', mode: 'no-cors', url: `https://local.test${pathname}` } })
  return { dispatch, get, precached, fetched, stored }
}

test('service worker: the mark is cached on first use and never pre-downloaded', async () => {
  const worker = await serviceWorker()
  await worker.dispatch('install')
  assert.ok(worker.precached.includes(PRODUCT))
  assert.ok(!worker.precached.includes(MARK), 'storefront visitors do not download the developer mark at install')

  const first = await worker.get(MARK)
  assert.ok(first.handled)
  assert.deepEqual(worker.fetched, [`https://local.test${MARK}`])
  const again = await worker.get(MARK)
  assert.equal(again.result, first.result)
  assert.equal(worker.fetched.length, 1, 'the second view comes from the cache, so it also works offline')

  // The rule was not widened: build assets are still cached, other public files still are not.
  assert.ok((await worker.get('/_next/static/chunks/app.js')).handled)
  assert.equal((await worker.get('/images/pitch/logo.png')).handled, false)
})

test('service worker: the new logo and icons are downloaded at install; a page saved earlier still gets the previous logo', async () => {
  const worker = await serviceWorker()
  await worker.dispatch('install')
  // A changed worker file installs again: that is when a device that already
  // has the app downloads the new logo, the new icons and the manifest.
  for (const file of [PRODUCT, '/icon-192.png', '/icon-512.png', '/manifest.json']) assert.ok(worker.precached.includes(file), file)
  assert.ok(!worker.precached.includes('/logo.png'), 'the previous logo is not downloaded any more')

  // A dashboard screen saved for offline use before the change still asks for
  // /logo.png. Its copy is in the cache, and it is served without the network.
  const saved = { ok: true }
  worker.stored.set('https://local.test/logo.png', saved)
  const offline = await worker.get('/logo.png')
  assert.ok(offline.handled)
  assert.equal(offline.result, saved)
  assert.deepEqual(worker.fetched, [])
})
