import { readFile, writeFile } from 'node:fs/promises'
import { project, recipes } from '../src/domain/project.ts'
import { parseProject } from '../src/domain/io.ts'
const p = project()
p.name = '八种人像光线'
for (const [i, r] of recipes.entries()) {
  const image = await readFile('src/assets/preset' + i + '.jpg')
  p.shots.push({
    label: r.name,
    thumb: 'data:image/jpeg;base64,' + image.toString('base64'),
    star: i === 0,
    scene: { ...p.scene, preset: i, lights: r.build() },
  })
}
await writeFile('dist/Portraits.ringo.json', JSON.stringify(parseProject(p)))
