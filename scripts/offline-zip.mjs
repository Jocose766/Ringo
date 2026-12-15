import { Buffer } from 'node:buffer'
import { readFile, writeFile } from 'node:fs/promises'
import { zipSync, unzipSync } from 'fflate'
import { deepStrictEqual } from 'node:assert'

const read = (name) => readFile('dist/' + name)
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const guideText = Buffer.from('\uFEFF' + await readFile('docs/快速上手.md', 'utf8'))
const sources = {
  'Ringo/Ringo.html': await read('Ringo.html'),
  'Ringo/credits.txt': await read('credits.txt'),
  'Ringo/Portraits.ringo.json': await read('Portraits.ringo.json'),
  'Ringo/使用指南.txt': guideText,
}
const archive = zipSync(sources)
const extracted = unzipSync(archive)
for (const [file, bytes] of Object.entries(sources)) deepStrictEqual(Buffer.from(extracted[file]), bytes)
await writeFile(`dist/Ringo-${version}.zip`, archive)
