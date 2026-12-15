import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseProject } from '../src/domain/io.ts'
import {
  lamp, project, exposure, world, lens, aim, prop, recipes, heightMeters, scaleForHeight,
} from '../src/domain/project.ts'
test('人物身高按米调整，旧工程和快照保留原始缩放值', () => {
  const p = project()
  assert.equal(heightMeters(p.scene.people[0].scale), 1.77)
  for (let cm = 115; cm <= 221; cm++) {
    assert.equal(heightMeters(scaleForHeight(cm / 100)), cm / 100)
  }
  const saved = project().scene
  saved.people[0].scale = 0.9
  p.shots.push({ label: '旧快照', thumb: 'data:image/jpeg;base64,/9j/', star: false, scene: saved })
  p.scene.people[0].scale = scaleForHeight(1.75)
  const restored = parseProject(JSON.parse(JSON.stringify(p)))
  assert.equal(heightMeters(restored.scene.people[0].scale), 1.75)
  assert.equal(restored.shots[0].scene.people[0].scale, 0.9)
  assert.equal(heightMeters(restored.shots[0].scene.people[0].scale), 1.59)
})
test('旧版布光文件迁移', () => {
  const p = parseProject({
    version: 1,
    lights: [
      {
        id: '1',
        name: '主光',
        azimuth: 60,
        intensity: 42,
        temperature: 4600,
        height: 2,
        distance: 3,
        modifier: 'hard',
        enabled: true,
      },
    ],
    camera: { focal: 50, height: 1.5, azimuth: 0, distance: 4 },
    pose: 'portrait',
    backdrop: '#8a8a8a',
  })
  assert.equal(p.scene.camera.ratio, '3:2')
  assert.equal(p.scene.people[0].pose, 'portrait')
  assert.equal(p.scene.lights[0].temperature, 4600)
  assert.equal(p.scene.room.wall, '#8a8a8a')
})
test('快照和道具往返，每个灯位拥有独立 ID', () => {
  const p = project()
  p.scene.objects.push(prop('flag'))
  for (const r of recipes)
    p.shots.push({
      label: r.name,
      thumb: 'data:image/jpeg;base64,/9j/',
      star: true,
      scene: { ...p.scene, lights: r.build() },
    })
  const parsed = parseProject(JSON.parse(JSON.stringify(p)))
  const withoutIds = (o) => JSON.stringify(o, (k, v) => (k === 'id' ? null : v))
  assert.deepEqual(JSON.parse(withoutIds(parsed)), JSON.parse(withoutIds(p)))
  assert.notEqual(parsed.scene.lights[0].id, p.scene.lights[0].id)
})
test('拒绝非法项目、非有限值、超限数量和不安全的图片引用', () => {
  for (const mutate of [
    (p) => p.scene.lights.push(...Array.from({ length: 9 }, () => lamp())),
    (p) => (p.scene.people = []),
    (p) => (p.scene.camera.ratio = '0:0'),
    (p) => (p.scene.room.ambient = Infinity),
    (p) => (p.scene.lights[0].gel = 'red'),
    (p) => (p.shots = [{ thumb: 'https://example.org', scene: p.scene }]),
    (p) => (p.scene.camera.iso = null),
    (p) => (p.version = 99),
  ]) {
    const p = project()
    mutate(p)
    assert.throws(() => parseProject(p))
  }
})
test('恒定光和闪光采用不同的快门响应', () => {
  const c = project().scene.camera
  assert.equal(exposure(c, true), 1)
  c.shutter = 250
  assert.equal(exposure(c, true), 0.5)
  assert.equal(exposure(c, false), 1)
  c.iso = 200
  c.nd = 1
  assert.equal(exposure(c, false), 1)
  c.aperture = 2.8
  assert.equal(exposure(c, false), 4)
})
test('全画幅视角、锚点偏移与独立瞄准', () => {
  const s = project().scene
  const c = s.camera
  c.ratio = '3:2'
  c.focal = 50
  assert.equal(lens(c).height, 24)
  s.people[0].x = 2
  const l = lamp('灯', 90)
  l.distance = 2
  assert.equal(world(s, l)[0], 4)
  assert.ok(aim(l).tilt < 0)
  l.lock = false
  l.tilt = 27
  assert.equal(aim(l).tilt, 27)
})
test('参考点的相对直射量随距离平方衰减，偏离光束则为零', async () => {
  const { meter } = await import('../src/domain/project.ts')
  const s = project().scene,
    l = lamp()
  l.height = l.target = 1.64
  l.distance = 1
  const value = meter(l, s)
  l.distance = 2
  assert.ok(Math.abs(meter(l, s) * 4 - value) < 1e-6)
  l.lock = false
  l.pan = 180
  assert.equal(meter(l, s), 0)
})
