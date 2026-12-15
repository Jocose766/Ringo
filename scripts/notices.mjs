import { readFile } from 'node:fs/promises'
export const notices = await Promise.all(
  [
    'THIRD_PARTY_NOTICES.md',
    ...['three', 'lucide-react', 'react', 'react-dom', 'scheduler', 'zustand'].map(
      (n) => 'node_modules/' + n + '/LICENSE',
    ),
  ].map((path) => readFile(path, 'utf8')),
)
