import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseProject } from '../src/domain/io.ts'
import {
  lamp, project, exposure, world, lens, aim, prop, recipes, heightMeters, scaleForHeight,
  ratios, sensors, frameAtTarget, meter, lightingStates, ACTOR_SCALE_LIMITS, MAX_LIGHTS,
} from '../src/domain/project.ts'
function withoutIds(value) {
  return JSON.parse(JSON.stringify(value, (key, v) => (key === 'id' ? undefined : v)))
}
function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)
}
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
      scene: { ...p.scene, preset: r.id, lights: r.build() },
    })
  const parsed = parseProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(withoutIds(parsed), withoutIds(p))
  assert.notEqual(parsed.scene.lights[0].id, p.scene.lights[0].id)
})
const presetLights = (id) => recipes.find((r) => r.id === id).build()
test('默认经典三点，八套预设按顺序提供不同灯位和附件', () => {
  assert.equal(project().scene.preset, 'classic')
  assert.deepEqual(recipes.map((r) => [r.id, r.name, r.build().map((l) => [l.modifier, l.azimuth])]), [
    ['classic', '经典三点', [['octa', -46], ['softbox', 55], ['strip', 166]]],
    ['single-side', '单灯侧光', [['softbox', -46]]],
    ['beauty-clamshell', '杂志美妆', [['dish', 0], ['softbox', 0]]],
    ['direct-flash', '直闪杂志', [['hard', -7]]],
    ['clean-highkey', '洁净高调', [['umbrella', -30], ['octa', 42], ['softbox', 168]]],
    ['color-editorial', '色彩杂志', [['octa', -38], ['strip', 128], ['softbox', -168]]],
    ['back-rim', '逆光轮廓', [['octa', -132], ['strip', 126], ['softbox', 28]]],
    ['lowkey-split', '低调分割', [['hard', 88], ['strip', -150]]],
  ])
  const [top, fill] = presetLights('beauty-clamshell')
  assert.ok(top.height > 1.64 && fill.height < 1.64 && top.intensity > fill.intensity)
  assert.equal(presetLights('direct-flash')[0].kind, 'speed')
  assert.deepEqual(presetLights('color-editorial').map((l) => l.gel), ['#ffffff', '#ff2e88', '#19c8ff'])
  assert.deepEqual(presetLights('back-rim').map((l) => l.temperature), [3200, 6800, 4800])
  assert.equal(presetLights('lowkey-split')[0].grid, true)
})
test('单灯侧光跟随不同身高人物的面部', () => {
  const s = project().scene
  s.lights = presetLights('single-side')
  const [l] = s.lights
  assert.ok(l.lock && l.followFace && aim(l, s).tilt < 0)
  for (const scale of ACTOR_SCALE_LIMITS) {
    s.people[0].scale = scale
    close(aim(l, s).target, 1.64 * scale)
    assert.ok(meter(l, s) > 0)
  }
})
test('主场景和快照迁移旧预设编号，未知值不高亮，保留实际灯组', () => {
  const p = project()
  p.scene.lights = [lamp('自定光', 27, 35, 'snoot')]
  const shot = project().scene
  shot.lights = [lamp('快照光', -15, 25, 'panel')]
  p.shots = [{ label: '自定', thumb: 'data:image/jpeg;base64,/9j/', star: false, scene: shot }]
  const cases = [
    [0, 'classic'], [1, 'single-side'], [2, 'beauty-clamshell'], [3, 'color-editorial'],
    [4, 'lowkey-split'], [5, 'back-rim'], [6, 'clean-highkey'], [7, 'back-rim'], [8, 'single-side'],
    ['direct-flash', 'direct-flash'], ['', ''],
    ...[9, 500, -1, -2, 0.5, null, '8', 'missing', {}, true].map((value) => [value, '']),
  ]
  for (const [preset, expected] of cases) {
    p.scene.preset = preset
    shot.preset = preset
    const parsed = parseProject(p)
    assert.equal(parsed.scene.preset, expected)
    assert.equal(parsed.shots[0].scene.preset, expected)
    assert.deepEqual(withoutIds(parsed.scene.lights), withoutIds(p.scene.lights))
    assert.deepEqual(withoutIds(parsed.shots[0].scene.lights), withoutIds(shot.lights))
  }
})
test('前四盏有效灯计算阴影，关灯或功率归零时名额顺延', () => {
  const lights = Array.from({ length: MAX_LIGHTS }, () => lamp())
  const shadowFlags = () => lightingStates(lights).map((state) => state.shadow)
  assert.deepEqual(shadowFlags(), [true, true, true, true, false, false, false, false])
  lights[0].enabled = false
  lights[2].intensity = 0
  assert.deepEqual(shadowFlags(), [false, true, false, true, true, true, false, false])
  assert.deepEqual(lightingStates(lights).map((state) => state.active),
    [false, true, false, true, true, true, true, true])
})
test('拒绝非法项目、非有限值、超限数量和不安全的图片引用', () => {
  for (const mutate of [
    (p) => p.scene.lights.push(...Array.from({ length: 9 }, () => lamp())),
    (p) => (p.scene.people = []),
    (p) => (p.scene.camera.ratio = '0:0'),
    (p) => (p.scene.lights[0].followFace = 'false'),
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
  assert.ok(aim(l, s).tilt < 0)
  l.lock = false
  l.tilt = 27
  assert.equal(aim(l, s).tilt, 27)
})
test('参考点的相对直射量随距离平方衰减，偏离光束则为零', () => {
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

test('新项目与旧 4:5 方案、快照均为 2:3，旧灯保留固定高度', () => {
  const p = project()
  assert.equal(p.scene.camera.ratio, '2:3')
  assert.deepEqual(ratios, ['3:2', '4:3', '1:1', '2:3', '16:9', '9:16', '2.39:1'])
  p.scene.camera.ratio = '4:5'
  p.scene.lights[0].target = 1.33
  for (const light of p.scene.lights) delete light.followFace
  p.shots.push({ label: '旧照', thumb: 'data:image/jpeg;base64,/9j/', star: true, scene: p.scene })
  const parsed = parseProject(JSON.parse(JSON.stringify(p)))
  for (const s of [parsed.scene, parsed.shots[0].scene]) {
    assert.equal(s.camera.ratio, '2:3')
    assert.equal(s.lights[0].followFace, false)
    s.people[0].scale = 1.2
    assert.equal(aim(s.lights[0], s).target, 1.33)
  }
  assert.equal(p.scene.camera.ratio, '4:5')
})

const dimensions = { 全画幅: [36, 24], 'APS-C': [23.6, 23.6 / 1.5], 'M4/3': [17.3, 13], 中画幅: [44, 33] }
for (const sensor of Object.keys(sensors)) {
  for (const ratio of ratios) {
    test(`${sensor} · ${ratio} 取最大内接画幅，视角使用裁后高度`, () => {
      const c = { ...project().scene.camera, focal: 50, sensor, ratio }
      const [x, y] = ratio.split(':').map(Number)
      const [w, h] = x < y ? [...dimensions[sensor]].reverse() : dimensions[sensor]
      const { width, height, fov, a } = lens(c)
      close(a, x / y)
      close(width / height, a)
      assert.ok(width <= w + 1e-9 && height <= h + 1e-9)
      close(Math.max(width / w, height / h), 1)
      close(Math.tan(fov * Math.PI / 360) * 2 * c.focal, height)
    })
  }
}

test('灯位图取景范围随画幅、焦距、机位方向、俯仰及横向偏移变化', () => {
  const s = project().scene
  Object.assign(s.camera, { focal: 50, distance: 4, height: 1, aim: 1 })
  close(frameAtTarget(s).right[0], 4 * 12 / 50)
  s.camera.ratio = '1:1'
  close(frameAtTarget(s).right[0], 4 * 12 / 50)
  Object.assign(s.camera, { ratio: '3:2', focal: 100, azimuth: 90, offset: 1, height: 2 })
  Object.assign(s.people[0], { x: 2, z: -1 })
  const { left, right } = frameAtTarget(s)
  close(left[0], 3)
  close(right[0], 3)
  close(left[1], -1 + Math.sqrt(10) * 18 / 100)
  close(right[1], -1 - Math.sqrt(10) * 18 / 100)
})

test('灯位图在正面、90° 和偏移机位保持视轴垂直于画幅，24 mm 比 105 mm 更宽', () => {
  const s = project().scene
  Object.assign(s.people[0], { x: 1, z: -2 })
  for (const [azimuth, offset] of [[0, 0], [90, 0], [-90, 0], [38, -1], [0, 1]]) {
    Object.assign(s.camera, { azimuth, offset })
    const [x, , z] = world(s, s.camera)
    const dx = 1 + offset - x, dz = -2 - z
    const widths = [24, 105].map((focal) => {
      s.camera.focal = focal
      const { left, right, bearing } = frameAtTarget(s)
      const w = right[0] - left[0], d = right[1] - left[1]
      close(dx * w + dz * d, 0)
      assert.ok(Math.abs(dx * d - dz * w) > 0.01)
      close(bearing, Math.atan2(-dx, -dz) * 180 / Math.PI)
      return Math.hypot(w, d)
    })
    close(widths[0] / widths[1], 105 / 24)
  }
})

test('身高两端的面部跟随光轴与测光一致，关掉跟随后恢复手动高度', () => {
  const s = project().scene
  const l = lamp('窄束', -55, 40, 'snoot')
  l.distance = 1
  l.height = 1.52
  for (const scale of ACTOR_SCALE_LIMITS) {
    s.people[0].scale = scale
    const y = 1.64 * scale
    assert.equal(aim(l, s).tilt, 0)
    assert.equal(meter(l, s), 0)
    l.followFace = true
    const { direction, target } = aim(l, s)
    const distance = Math.hypot(l.distance, y - l.height)
    close(target, y)
    const hit = world(s, l).map((v, i) => v + direction[i] * distance)
    close(hit[0], 0)
    close(hit[1], y)
    close(hit[2], 0)
    assert.ok(meter(l, s) > 0)
    close(meter(l, s), meter({ ...l, followFace: false, target: y }, s))
    l.followFace = false
    assert.equal(aim(l, s).target, 1.52)
  }
})

test('未锁定的背景光保持水平偏转和俯仰，不随人物身高改变', () => {
  for (const id of ['clean-highkey', 'color-editorial']) {
    const s = project().scene
    const bg = presetLights(id)[2]
    assert.equal(bg.lock, false)
    assert.equal(bg.pan, 180)
    const before = aim(bg, s)
    bg.followFace = true
    s.people[0].scale = 0.65
    assert.deepEqual(aim(bg, s), before)
    assert.equal(meter(bg, s), 0)
  }
})
