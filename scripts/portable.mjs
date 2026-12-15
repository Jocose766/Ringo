import { readFile, writeFile } from 'node:fs/promises'
const read = (path) => readFile(path, 'utf8')
const index = await read('dist/index.html')
const css = index.match(/<link [^>]*href="\.\/(assets\/.*?\.css)"[^>]*>/)
const js = index.match(/<script [^>]*src="\.\/(assets\/.*?\.js)"[^>]*><\/script>/)
if (!css || !js) throw new Error('Expected single-entry Vite build')
const notices = await Promise.all(
  [
    'THIRD_PARTY_NOTICES.md',
    ...['three', 'lucide-react', 'react', 'react-dom', 'scheduler', 'zustand'].map(
      (n) => 'node_modules/' + n + '/LICENSE',
    ),
  ].map(read),
)
await writeFile("dist/credits.txt", notices.join("\n\n"))
const source = await read('dist/' + js[1])
if (/import\(\s*["']\.\//.test(source)) throw new Error('Inline build contains unresolved imports')
const cssContent = await read('dist/' + css[1])
const out = index
  .replace(css[0], () => '<style>' + cssContent + '</style>')
  .replace(js[0], () => '<script type="module">' + source.replace(/<\/script/gi, '<\\/script') + '</script>')
await writeFile(
  'dist/Ringo.html',
  out.replace('</body>', () => '<!--\n' + notices.join('\n\n').replaceAll('--', '—') + '\n--></body>'),
)
