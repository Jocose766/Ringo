import { useRef } from 'react'
import { aim, world, rad, anchor, frameAtTarget, lens, mods, types, modifierSize, type Scene } from '../domain/project'
import { studio } from '../state/studio'
export function Plan({ s, print = false }: { s: Scene; print?: boolean }) {
  const sel = studio((x) => x.sel),
    drag = useRef('')
  const a = anchor(s),
    cam = world(s, s.camera),
    { left, right } = frameAtTarget(s)
  const coords = [
    ...s.lights.map((l) => world(s, l)),
    cam,
    [left[0], 0, left[1]],
    [right[0], 0, right[1]],
    ...[...s.people, ...s.objects].map((o) => [o.x, 0, o.z]),
  ]
  const r =
    Math.max(
      print ? Math.max(s.room.length, s.room.width) / 2 : 3,
      ...coords.map(([x, , z]) => Math.max(Math.abs(x), Math.abs(z))),
    ) + 0.45
  const ink = print ? '#132235' : '#bbc5d0',
    bg = print ? '#ffffff' : '#14171b',
    orange = print ? '#bd4312' : '#ff8354',
    blue = print ? '#116682' : '#73cdda'
  const lines = Array.from({ length: Math.ceil(r) * 2 + 1 }, (_, i) => i - Math.ceil(r))
  const bind = (id: string) => ({
    'data-id': id,
    style: { cursor: print ? 'default' : 'move' },
    onPointerDown: (e: React.PointerEvent<SVGGElement>) => {
      if (print) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = id
      studio.getState().select(id)
    },
    onLostPointerCapture: () => {
      drag.current = ''
    },
  })
  return (
    <svg
      className="plan"
      viewBox={[-r, -r, 2 * r, 2 * r].join(' ')}
      onPointerMove={(e) => {
        const matrix = e.currentTarget.getScreenCTM()
        if (!drag.current || !matrix || !e.buttons) return
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
        studio.getState().move(drag.current, p.x, p.y)
      }}
    >
      <rect x={-r} y={-r} width={r * 2} height={r * 2} fill={bg} />
      {lines.map((n) => (
        <path key={n} d={`M${n} ${-r}V${r} M${-r} ${n}H${r}`} stroke={ink} opacity=".18" strokeWidth=".017" />
      ))}
      <rect
        x={-s.room.width / 2}
        y={-s.room.length / 2}
        width={s.room.width}
        height={s.room.length}
        stroke={ink}
        fill="none"
        strokeWidth=".035"
      />
      <path
        d={`M${cam[0]} ${cam[2]}L${left.join(' ')}L${right.join(' ')}Z`}
        fill={blue}
        opacity=".13"
      />
      <path
        d={`M${cam[0]} ${cam[2]}L${a.x + s.camera.offset} ${a.z}`}
        stroke={blue}
        strokeWidth=".028"
        strokeDasharray=".08 .09"
      />
      {s.objects
        .filter((o) => o.visible)
        .map((o) => (
          <rect
            key={o.id}
            {...bind(o.id)}
            width={o.w}
            height={Math.max(0.12, o.d)}
            x={-o.w / 2}
            y={-Math.max(0.12, o.d) / 2}
            transform={`translate(${o.x} ${o.z}) rotate(${-o.yaw})`}
            stroke={!print && sel === o.id ? orange : ink}
            strokeWidth=".03"
            fill={o.color}
          />
        ))}
      {s.lights.map((l, i) => {
        const [x, , z] = world(s, l),
          { pan } = aim(l, s),
          b = rad(pan),
          col = sel === l.id && !print ? orange : ink
        return (
          <g key={l.id} opacity={l.enabled ? 1 : 0.38}>
            <path
              d={`M${x} ${z}l${Math.sin(b) * l.distance} ${Math.cos(b) * l.distance}`}
              fill="none"
              stroke={col}
              opacity=".65"
              strokeDasharray=".08 .08"
              strokeWidth=".029"
            />
            <g {...bind(l.id)} transform={`translate(${x} ${z})`}>
              <g transform={`rotate(${-pan})`}>
                <path d="M-.16 -.08L-.35 .18H.35L.16 -.08Z" fill={col} />
                <rect x="-.36" width=".72" y=".2" height=".055" fill={orange} />
              </g>
              <circle r=".33" fill="transparent" />
              <text y=".1" fill={bg} fontSize=".215" fontWeight="bold" textAnchor="middle">
                {i + 1}
              </text>
            </g>
          </g>
        )
      })}
      {s.people
        .filter((o) => o.visible)
        .map((o) => (
          <g key={o.id} {...bind(o.id)} transform={`translate(${o.x} ${o.z}) rotate(${-o.yaw})`}>
            <ellipse rx=".31" ry=".13" fill={ink} />
            <path d="M-.1 .16L0 .29L.1 .16Z" fill={orange} />
            <circle r=".16" fill={ink} stroke={bg} strokeWidth=".035" />
          </g>
        ))}
      <g
        {...bind('camera')}
        transform={`translate(${cam[0]} ${cam[2]}) rotate(${-s.camera.azimuth})`}
        fill={blue}
      >
        <rect x="-.24" y="-.12" width=".48" height=".3" rx=".05" />
        <rect x="-.13" y="-.27" width=".26" height=".12" />
        <circle r=".34" fill="transparent" />
      </g>
      <path d={`M${-r + 0.18} ${r - 0.32}v.12h1v-.12`} stroke={ink} strokeWidth=".028" fill="none" />
      <text x={-r + 0.35} y={r - 0.42} fill={ink} fontSize=".29">
        1 m
      </text>
    </svg>
  )
}
export function Diagram({ s, name }: { s: Scene; name: string }) {
  const c = s.camera,
    { width, height } = lens(c),
    r = s.room
  return (
    <div className="paper">
      <h2>RINGO / {name}</h2>
      <p>
        灯位图 · 影棚 {r.width} × {r.length} × {r.height} m · 每格 1 m · 坐标为 X / Z，图上方为 −Z
      </p>
      <Plan s={s} print />
      <p>
        相机 {c.sensor} {c.ratio} {c.focal} mm ƒ/{c.aperture} 1/{c.shutter} s ISO {c.iso} {c.wb} K ND {c.nd}{' '}
        EV {c.ev} · 有效画幅 {width.toFixed(2)} × {height.toFixed(2)} mm
      </p>
      <p>
        机位{' '}
        {world(s, c)
          .map((n) => n.toFixed(2))
          .join(' / ')}{' '}
        m（X / 高 / Z） 目标高度 {c.aim} m 偏移 {c.offset} m
      </p>
      <table>
        <thead>
          <tr>
            {[
              '灯具',
              '附件 / 宽×高 m',
              'X / Z m',
              '距离 / 高 m',
              '方位 / 俯仰 / 滚转',
              '功率 / K / 色片',
            ].map((n) => (
              <th key={n}>{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {s.lights.map((l, i) => {
            const [x, , z] = world(s, l)
            return (
              <tr key={l.id}>
                <td>
                  {i + 1} {l.name}
                  {l.enabled ? '' : '（关）'}
                  <br />
                  {types[l.kind]}
                </td>
                <td>
                  {mods[l.modifier]}
                  {l.grid ? ' + 蜂巢' : ''}
                  <br />
                  {modifierSize(l)
                    .map((n) => n.toFixed(2))
                    .join(' × ')}
                </td>
                <td>
                  {x.toFixed(2)} / {z.toFixed(2)}
                </td>
                <td>
                  {l.distance} / {l.height}
                </td>
                <td>
                  {l.azimuth}° / {aim(l, s).tilt.toFixed(0)}° / {l.roll}°<br />
                  水平偏转 {l.lock ? 0 : l.pan}°
                  {l.lock && l.followFace && ' · 跟随面部'}
                </td>
                <td>
                  {l.intensity} / {l.temperature}
                  <br />
                  {l.gel}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>
        {[...s.people, ...s.objects]
          .filter((o) => o.visible)
          .map((o) => o.name + ' ' + o.x + ' / ' + o.z + ' m ' + o.yaw + '°')
          .join('   ')}
      </p>
      <small>灯距为相对首位人物的水平距离。0° 在 +Z 方向，正角朝 +X。功率为相对预演值，请在现场测光。</small>
    </div>
  )
}
