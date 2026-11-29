// The developer's name is "Attia Web Solution": three words, the last one
// singular. Documents supplied for public/ have arrived with "Attia Web
// Solutions" and with "Attiaweb Solution", so every file that ships is read.
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
// The three words however they are spaced or cased, with or without a final
// "s". The support address (attiawebsite@gmail.com) is not the name and does
// not match.
const NAME = /attia\s*web\s*solutions?/gi
// Capitals are the styled form on the login card and the deck's closing slide.
const CORRECT = ['Attia Web Solution', 'ATTIA WEB SOLUTION']

test('the company name is written "Attia Web Solution" in every page and document', () => {
  const wrong = []
  let mentions = 0
  for (const folder of ['app', 'components', 'lib', 'public']) {
    for (const file of readdirSync(path.join(ROOT, folder), { recursive: true })) {
      if (!/\.(js|html|json|css|svg)$/.test(file)) continue
      for (const found of readFileSync(path.join(ROOT, folder, file), 'utf8').match(NAME) ?? []) {
        mentions += 1
        // A line break inside the name is still one space on the page.
        const name = found.replace(/\s+/g, ' ')
        if (!CORRECT.includes(name)) wrong.push(`${folder}/${file}: ${name}`)
      }
    }
  }
  assert.deepEqual(wrong, [])
  assert.ok(mentions > 0, 'the scan reached the pages that name the company')
})
