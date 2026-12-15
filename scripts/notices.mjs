import { readFile } from 'node:fs/promises'
const { version, license } = JSON.parse(await readFile('package.json', 'utf8'))
const texts = await Promise.all(
  [
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    ...['three', 'lucide-react', 'react', 'react-dom', 'scheduler', 'zustand'].map(
      (n) => 'node_modules/' + n + '/LICENSE',
    ),
  ].map((path) => readFile(path, 'utf8')),
)
export const notices = [
  `Ringo ${version} — Copyright (C) Ringo contributors
Original code licensed under ${license}, without warranty.
Corresponding source: https://github.com/Jocose766/Ringo/tree/v${version}
Third-party assets and libraries retain their own licenses.`,
  ...texts,
]
