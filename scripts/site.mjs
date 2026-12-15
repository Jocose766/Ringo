// Keep web-only links and downloads separate from the standalone HTML.
import { readFile, writeFile, copyFile, access } from 'node:fs/promises'
import { zipSync, unzipSync } from 'fflate'
import { deepStrictEqual, strictEqual } from 'node:assert'

const manifest = JSON.parse(await readFile('.openai/hosting.json', 'utf8'))
strictEqual(manifest.static.directory, 'dist')
const read = (name) => readFile('dist/' + name)
const sources = {
  'Ringo/Ringo.html': await read('Ringo.html'),
  'Ringo/Portraits.ringo.json': await read('Portraits.ringo.json'),
  'Ringo/使用指南.txt': await readFile('docs/快速上手.md'),
}
const archive = zipSync(sources)
const extracted = unzipSync(archive)
for (const [file, bytes] of Object.entries(sources)) deepStrictEqual(Buffer.from(extracted[file]), bytes)
await writeFile('dist/Ringo-1.0.zip', archive)
await copyFile('scripts/site.css', 'dist/site.css')
await writeFile('dist/guide.txt', sources['Ringo/使用指南.txt'])
const index = (await read('index.html')).toString()
const links = await readFile('scripts/site-nav.html', 'utf8')
const page = index.replace('</body>', links + '</body>').replace('</head>', `
  <link rel="stylesheet" href="./site.css">
  <meta name="description" content="Ringo 摄影棚，调整三维灯位、预演相机曝光、对比快照和导出布光图。">
</head>`)
strictEqual(page.includes(links) && links.includes('Ringo-1.0.zip'), true)
for (const [, file] of page.matchAll(/(?:href|src)="\.\/([^"]+)"/g)) await access('dist/' + file)
await writeFile('dist/index.html', page)
