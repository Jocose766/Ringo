import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import headUrl from '../assets/lee.glb?inline'
import mapUrl from '../assets/lee.jpg?inline'
import type { Actor, Light, Prop, Scene } from '../domain/project'
import { modifierSize, aim, rad, world, anchor } from '../domain/project'
import { kelvinToHex } from '../domain/optics'

let skull: T.BufferGeometry, skin: T.Texture
export async function assets() {
  const [model, texture] = await Promise.all([
    headUrl.startsWith('data:')
      ? new GLTFLoader().parseAsync(
          Uint8Array.from(atob(headUrl.split(',')[1]), (c) => c.charCodeAt(0)).buffer,
          '',
        )
      : new GLTFLoader().loadAsync(headUrl),
    new T.TextureLoader().loadAsync(mapUrl),
  ])
  skull = (model.scene.children[0] as T.Mesh).geometry
  // Fit the lower scan inside the procedural jacket without changing facial geometry.
  const vertices = skull.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const y = vertices.getY(i)
    if (y < -1.35) {
      const f = Math.max(0.2, 1 + (y + 1.35) * 1.2)
      vertices.setXYZ(i, vertices.getX(i) * f, y, vertices.getZ(i) * f)
    }
  }
  skin = texture
  skin.flipY = false
  skin.colorSpace = T.SRGBColorSpace
}
type Paint = string | T.Material
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 28, 20),
  cylinder = new T.CylinderGeometry(1, 1, 1, 32)
const common = new Set<T.BufferGeometry>([cube, sphere, cylinder])
export function release(g: T.Object3D) {
  g.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line) {
      if (o.geometry !== skull && !common.has(o.geometry)) o.geometry.dispose()
      if (Array.isArray(o.material)) o.material.forEach((m: T.Material) => m.dispose())
      else o.material.dispose()
    }
    if (o instanceof T.SpotLight) o.map?.dispose()
    if (o instanceof T.Light) o.dispose()
  })
}
export function at<O extends T.Object3D>(parent: T.Object3D, obj: O, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
export function group(g: T.Object3D, x = 0, y = 0, z = 0) {
  return at(g, new T.Group(), x, y, z)
}
export const flat = (color: T.ColorRepresentation) => new T.MeshBasicMaterial({ color, toneMapped: false })
function mesh(g: T.Object3D, geo: T.BufferGeometry, col: Paint, x = 0, y = 0, z = 0) {
  const m = at(
    g,
    new T.Mesh(
      geo,
      typeof col === 'string' ? new T.MeshStandardMaterial({ color: col, roughness: 0.76 }) : col,
    ),
    x,
    y,
    z,
  )
  m.castShadow = m.receiveShadow = true
  return m
}
function shape(
  g: T.Object3D,
  geo: T.BufferGeometry,
  col: Paint,
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
) {
  const m = mesh(g, geo, col, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export const box = (g: T.Object3D, c: Paint, w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
  shape(g, cube, c, w, h, d, x, y, z)
const oval = (g: T.Object3D, c: Paint, w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
  shape(g, sphere, c, w, h, d, x, y, z)
const tube = (g: T.Object3D, c: Paint, r: number, h: number, x = 0, y = 0, z = 0) =>
  shape(g, cylinder, c, r, h, r, x, y, z)
function limb(g: T.Object3D, col: Paint, rt: number, rb: number, h: number) {
  mesh(g, new T.CylinderGeometry(rt, rb, h, 18), col, 0, -h / 2)
  oval(g, col, rt, rt, rt)
  oval(g, col, rb, rb, rb, 0, -h)
}
export function model(g: T.Group, a: Actor) {
  const root = group(g, a.x, 0, a.z)
  root.visible = a.visible
  root.userData.id = a.id
  root.rotation.y = rad(a.yaw)
  root.scale.setScalar(a.scale)
  const torso = group(root, 0, 0.94)
  torso.rotation.z = rad(a.lean)
  const head = group(torso, 0, 0.605, 0)
  head.rotation.order = 'YXZ'
  head.rotation.y = rad(a.turn + (a.pose === 'portrait' ? -22 : 0))
  head.rotation.x = rad(a.nod)
  const face = mesh(
    head,
    skull,
    new T.MeshStandardMaterial({
      color: a.texture ? '#ffffff' : a.skin,
      map: a.texture ? skin : null,
      roughness: 0.53,
    }),
    0.004,
    0.018,
    0.006,
  )
  face.scale.setScalar(0.052)
  const fabric = a.fabric,
    bottom = '#232731'
  if (a.pose === 'bust') {
    tube(torso, fabric, 0.175, 0.08, 0, 0.44)
    tube(root, '#484849', 0.155, 1.36, 0, 0.68)
    tube(root, fabric, 0.26, 0.05, 0, 0.025)
    return
  }
  // A continuous tailored silhouette, with the neck tucked into the collar.
  const outline = [
    [0.716, 0.001],
    [0.718, 0.088],
    [0.673, 0.089],
    [0.657, 0.106],
    [0.622, 0.195],
    [0.6, 0.224],
    [0.566, 0.233],
    [0.49, 0.209],
    [0.385, 0.179],
    [0.13, 0.158],
    [0.052, 0.17],
    [0.02, 0.173],
    [0.013, 0.001],
  ]
  const coat = mesh(
    torso,
    new T.LatheGeometry(
      outline.reverse().map(([y, x]) => new T.Vector2(x, y - 0.15)),
      40,
    ),
    fabric,
  )
  coat.scale.z = 0.71
  tube(torso, fabric, 0.086, 0.054, 0, 0.542)

  oval(root, bottom, 0.171, 0.134, 0.115, 0, 0.885)
  for (const side of [-1, 1]) {
    const leg = group(root, side * 0.086, 0.884)
    leg.rotation.z = side * 0.055
    leg.rotation.x = a.pose === 'stride' ? side * 0.29 : a.pose === 'portrait' ? side * 0.15 : 0
    limb(leg, bottom, 0.088, 0.066, 0.421)
    const calf = group(leg, 0, -0.421)
    limb(calf, bottom, 0.066, 0.053, 0.378)
    oval(calf, '#15191e', 0.062, 0.055, 0.136, 0, -0.403, 0.051)
    const arm = group(torso, side * 0.19, 0.398, 0),
      hips = a.pose === 'hips'
    arm.rotation.z = side * rad((hips ? 32 : 8) + (side === 1 ? a.armR : a.armL))
    arm.rotation.x = a.pose === 'portrait' && side === 1 ? -0.42 : 0
    limb(arm, fabric, 0.078, 0.059, 0.31)
    const lower = group(arm, 0, -0.31)
    lower.rotation.x = -rad(
      (side === 1 ? a.elbowR : a.elbowL) + (a.pose === 'portrait' && side === 1 ? 82 : 9),
    )
    if (hips) lower.rotation.z = -side * 1.16
    limb(lower, fabric, 0.059, 0.043, 0.228)
    oval(lower, a.skin, 0.037, 0.079, 0.047, 0, -0.304, 0.012)
    oval(lower, a.skin, 0.018, 0.045, 0.019, -side * 0.02, -0.292, 0.047)
  }
}
export function furniture(g: T.Group, p: Prop) {
  const obj = group(g, p.x, p.y, p.z)
  obj.rotation.y = rad(p.yaw)
  obj.userData.id = p.id
  obj.visible = p.visible
  const mat = new T.MeshStandardMaterial({
    color: p.color,
    roughness: 1 - p.shine,
    metalness: p.shine * 0.43,
  })
  if (p.kind === 'ball') oval(obj, mat, p.w / 2, p.h / 2, p.d / 2, 0, p.h / 2)
  else if (p.kind === 'stool') {
    tube(obj, mat, p.w / 2, 0.05, 0, p.h - 0.025)
    tube(obj, '#55585d', 0.032, p.h, 0, p.h / 2)
    tube(obj, mat, p.w * 0.44, 0.024, 0, 0.012)
  } else box(obj, mat, p.w, p.h, p.d, 0, p.h / 2)
}
export function roomMesh(g: T.Group, s: Scene) {
  const r = s.room,
    b = -r.length / 2
  box(g, r.floor, r.width, 0.05, r.length, 0, -0.026, 0).castShadow = false
  if (r.style !== '开放场地') {
    const bend = r.style === '无缝纸' ? 0.82 : 0.001
    const geo = new T.PlaneGeometry(r.width, 1, 1, 21),
      v = geo.attributes.position
    for (let i = 0; i < v.count; i++) {
      const k = Math.floor(i / 2),
        t = ((Math.max(0, k - 1) / 20) * Math.PI) / 2
      v.setY(i, k === 0 ? r.height : bend * (1 - Math.sin(t)))
      v.setZ(i, b + bend * (1 - Math.cos(t)))
    }
    geo.computeVertexNormals()
    const back = mesh(g, geo, r.wall)
    back.castShadow = false
  }
  if (r.walls) {
    for (const side of [-1, 1]) {
      const wall = mesh(
        g,
        new T.PlaneGeometry(r.length, r.height),
        r.wall,
        (side * r.width) / 2,
        r.height / 2,
        0,
      )
      wall.rotation.y = (-side * Math.PI) / 2
      wall.castShadow = false
    }
    const top = mesh(g, new T.PlaneGeometry(r.width, r.length), r.ceiling, 0, r.height)
    top.rotation.x = Math.PI / 2
    top.castShadow = false
  }
}
const black = '#393d44',
  metal = '#767e88'
function tripod(g: T.Group, h: number) {
  const joint = Math.min(0.32, h * 0.6)
  for (let i = 0; i < 3; i++) {
    const foot = group(g, 0, joint)
    foot.rotation.y = (i * Math.PI * 2) / 3 + 0.25
    const bar = box(foot, black, 0.028, Math.hypot(0.33, joint), 0.026, 0, -joint / 2, 0.165)
    bar.rotation.x = -Math.atan(0.33 / joint)
    tube(foot, black, 0.022, 0.037, 0, 0.019 - joint, 0.33)
  }
  tube(g, black, 0.019, h * 0.64, 0, h * 0.32)
  tube(g, metal, 0.013, h * 0.45, 0, h * 0.775)
  for (const y of [0.28, 0.55, 0.78]) tube(g, black, 0.028, 0.052, 0, y * h)
}
export function lightColor(l: Light) {
  return new T.Color(kelvinToHex(l.temperature)).multiply(new T.Color(l.gel))
}
export function vector(l: Light) {
  const { pan, tilt } = aim(l),
    a = rad(pan),
    b = rad(tilt)
  return new T.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b))
}
export function fixture(g: T.Group, s: Scene, l: Light, active: boolean) {
  const o = group(g, ...world(s, l))
  o.userData.id = l.id
  if (l.stand) tripod(group(o, 0, -l.height), l.height)
  const orient = group(o)
  orient.lookAt(o.position.clone().add(vector(l)))
  const head = group(orient)
  head.rotation.z = rad(l.roll)
  const [w, h] = modifierSize(l),
    d = Math.min(0.4, w * 0.42)
  box(head, black, 0.145, 0.148, 0.29, 0, 0, -0.135)
  box(head, active ? flat('#ff8149') : metal, 0.153, 0.153, 0.018, 0, 0, -0.22)
  box(head, flat(l.enabled ? '#a6e6d0' : '#51555b'), 0.08, 0.039, 0.008, 0, 0, -0.281)
  const sides = ['strip', 'softbox', 'panel'].includes(l.modifier) ? 4 : l.modifier === 'octa' ? 8 : 32
  const radius = 0.5 / Math.cos(Math.PI / sides)
  const body = mesh(
    head,
    new T.CylinderGeometry(radius, 0.105, d, sides, 1, false, Math.PI / sides),
    black,
    0,
    0,
    d / 2,
  )
  body.rotation.x = Math.PI / 2
  body.scale.set(w, 1, h)
  const edge = at(
    head,
    new T.LineSegments(
      new T.EdgesGeometry(body.geometry, 12),
      new T.LineBasicMaterial({ color: active ? '#ff804d' : '#505660' }),
    ),
    0,
    0,
    d / 2,
  )
  edge.rotation.copy(body.rotation)
  edge.scale.copy(body.scale)
  const front = mesh(
    head,
    new T.CircleGeometry(radius * 0.964, sides, Math.PI / sides),
    flat(l.enabled ? lightColor(l) : '#484a52'),
    0,
    0,
    d + 0.003,
  )
  front.scale.set(w, h, 1)
  if (l.grid)
    for (let i = -3; i <= 3; i++) box(head, black, w * 0.72, 0.004, 0.008, 0, (i * h) / 10, d + 0.008)
  if (active) {
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints([
        new T.Vector3(0, 0, d),
        new T.Vector3(0, 0, Math.hypot(l.distance, l.height - l.target)),
      ]),
      new T.LineDashedMaterial({
        color: '#ff9a62',
        dashSize: 0.046,
        gapSize: 0.035,
        transparent: true,
        opacity: 0.84,
      }),
    )
    line.computeLineDistances()
    head.add(line)
    const ring = mesh(o, new T.RingGeometry(0.374, 0.388, 64), flat('#ff7742'), 0, 0.011 - l.height)
    ring.rotation.x = -Math.PI / 2
  }
}
export function cameraRig(g: T.Group, s: Scene) {
  const c = s.camera,
    root = group(g, ...world(s, c))
  root.userData.id = 'camera'
  tripod(group(root, 0, -c.height), c.height - 0.08)
  const body = group(root),
    a = anchor(s)
  body.lookAt(a.x + c.offset, c.aim, a.z)
  box(body, black, 0.25, 0.154, 0.108)
  box(body, black, 0.093, 0.038, 0.08, 0, 0.09)
  box(body, flat('#58898f'), 0.158, 0.091, 0.01, 0, 0, -0.055)
  for (const [r, z] of [
    [0.078, 0.115],
    [0.081, 0.158],
    [0.079, 0.2],
  ])
    tube(body, z === 0.158 ? metal : black, r, 0.084, 0, 0, z).rotation.x = Math.PI / 2
}

export function pattern(l: Light) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, 512, 512)
  ctx.translate(256, 256)
  ctx.rotate(rad(l.roll))
  ctx.fillStyle = 'white'
  if (l.gobo === '圆点') {
    for (let y = -320; y < 320; y += 40)
      for (let x = -320; x < 320; x += 40) {
        ctx.beginPath()
        ctx.arc(x, y, 11, 0, Math.PI * 2)
        ctx.fill()
      }
  } else if (l.gobo === '百叶窗') {
    for (let y = -360; y < 360; y += 30) ctx.fillRect(-360, y - 8, 720, 16)
  } else if (l.gobo === '窗格') {
    for (let y = -320; y < 320; y += 80)
      for (let x = -320; x < 320; x += 80) ctx.fillRect(x + 6, y + 6, 68, 68)
  } else ctx.fillRect(-18, -360, 36, 720)
  return new T.CanvasTexture(canvas)
}
export function floorGrid(parent: T.Group, w: number, d: number) {
  const points = []
  for (let x = -Math.floor(w) / 2; x <= w / 2; x += 0.5) points.push(x, 0, -d / 2, x, 0, d / 2)
  for (let z = -Math.floor(d) / 2; z <= d / 2; z += 0.5) points.push(-w / 2, 0, z, w / 2, 0, z)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  at(
    parent,
    new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xaebed2, transparent: true, opacity: 0.16 })),
    0,
    0.004,
  )
}
