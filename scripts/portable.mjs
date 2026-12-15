import { notices } from './notices.mjs'
import { readFile, writeFile } from 'node:fs/promises'
const read = (path) => readFile(path, 'utf8')
const index = await read('dist/index.html')
const css = index.match(/<link [^>]*href="\.\/(assets\/.*?\.css)"[^>]*>/)
const js = index.match(/<script [^>]*src="\.\/(assets\/.*?\.js)"[^>]*><\/script>/)
if (!css || !js) throw new Error('Expected single-entry Vite build')
const credits = notices.join('\n\n')
if (/<\/script/i.test(credits)) throw Error('Unexpected script terminator in license text')
await writeFile('dist/credits.txt', credits)
const source = await read('dist/' + js[1])
if (/import\(\s*["']\.\//.test(source)) throw new Error('Inline build contains unresolved imports')
const cssContent = await read('dist/' + css[1])
const out = index
  .replace(css[0], () => '<style>' + cssContent + '</style>')
  .replace(js[0], () => '<script type="module">' + source.replace(/<\/script/gi, '<\\/script') + '</script>')
await writeFile(
  'dist/Ringo.html',
  out.replace('</body>', () => `<script type="text/plain" id="ringo-notices">${credits}</script></body>`),
)
