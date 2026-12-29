import { useState } from 'react'
import { ChevronDown, SlidersHorizontal, Trash2, Copy } from 'lucide-react'
import { studio } from '../state/studio'
import {
  ACTOR_SCALE_LIMITS,
  aim,
  clamp,
  heightMeters,
  patterns,
  mods,
  types,
  poses,
  ratios,
  scaleForHeight,
  sensors,
  MAX_LIGHTS,
  modifierSize,
  type Light,
} from '../domain/project'

function Scale({
  label,
  value,
  min,
  max,
  step,
  unit,
  change,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  change: (n: number) => void
}) {
  const [draft, set] = useState<string>()
  return (
    <div className="field scale">
      <span>{label}</span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.target.value)}
        style={{ backgroundSize: ((value - min) / (max - min)) * 100 + '% 100%' }}
      />
      <label className="number">
        <input
          aria-label={label + '数值'}
          type="number"
          step={step}
          min={min}
          max={max}
          value={draft ?? value}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          onBlur={() => {
            if (draft && Number.isFinite(+draft)) change(+clamp(+draft, min, max).toFixed(3))
            set(undefined)
          }}
        />
        {unit}
      </label>
    </div>
  )
}
export function Inspector() {
  const {
    p: { scene: s },
    sel: id,
    patch,
    remove,
    insert,
  } = studio()
  const l = s.lights.find((o) => o.id === id),
    person = s.people.find((o) => o.id === id),
    prop = s.objects.find((o) => o.id === id),
    o = l || person || prop
  const data: Record<string, unknown> = o || (id === 'camera' ? s.camera : s.room)
  const edit = (key: string, value: unknown) => patch(id, { [key]: value }, id + key)
  const slider = (label: string, key: string, min: number, max: number, step = 1, unit = '') => (
    <Scale
      key={id + key}
      label={label}
      value={Number(data[key])}
      min={min}
      max={max}
      step={step}
      unit={unit}
      change={(n) => edit(key, n)}
    />
  )
  const angle = (name: string, k: string, v = 180) => slider(name, k, -v, v, 1, '°')
  const m = (name: string, k: string, min = 0, max = 6) => slider(name, k, min, max, 0.01, 'm')
  const select = (title: string, key: string, options: Record<string, string> | string[]) => {
    const map = Array.isArray(options) ? Object.fromEntries(options.map((x) => [x, x])) : options
    return (
      <label className="field">
        <span>{title}</span>
        <div className="select">
          <select aria-label={title} value={String(data[key])} onChange={(e) => edit(key, e.target.value)}>
            {Object.entries(map).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <ChevronDown size={13} />
        </div>
      </label>
    )
  }
  const toggle = (title: string, k: string) => (
    <label className="field">
      <span>{title}</span>
      <input type="checkbox" checked={!!data[k]} onChange={(e) => edit(k, e.target.checked)} />
    </label>
  )
  const color = (title: string, k: string, palette: string[] = []) => (
    <div className="field color">
      <span>{title}</span>
      {palette.map((c) => (
        <button key={c} title={c} style={{ background: c }} onClick={() => edit(k, c)} />
      ))}
      <input
        aria-label={title}
        type="color"
        value={String(data[k])}
        onChange={(e) => edit(k, e.target.value)}
      />
    </div>
  )
  const canRemove = o && o !== s.people[0]
  function duplicate() {
    const name = String(data.name).slice(0, 43) + ' 副本'
    if (l)
      insert('lights', { ...l, azimuth: l.azimuth > 0 ? -l.azimuth : Math.min(180, l.azimuth + 30), name })
    if (person) insert('people', { ...person, x: clamp(person.x + 0.68, -6, 6), name })
    if (prop) insert('objects', { ...prop, x: clamp(prop.x + 0.6, -6, 6), name })
  }
  function position(light: Light) {
    return (
      <>
        <h4>位置与方向</h4>
        {angle('方位角', 'azimuth')}
        {m('水平距离', 'distance', 0.4, 8)}
        {m('灯高', 'height', 0.25, 5)}
        <label className="field">
          <span>锁定目标</span>
          <input
            type="checkbox"
            checked={light.lock}
            onChange={() => patch(id, { lock: !light.lock, pan: 0, tilt: Math.round(aim(light, s).tilt) })}
          />
        </label>
        {light.lock ? (
          <>
            {toggle('跟随面部参考点', 'followFace')}
            {light.followFace ? (
              <div className="field">
                <span>目标高度</span>
                <output>{aim(light, s).target.toFixed(2)} m</output>
              </div>
            ) : (
              m('目标高度', 'target', 0, 3)
            )}
          </>
        ) : (
          <>
            {angle('左右偏转', 'pan')}
            {angle('俯仰', 'tilt', 90)}
          </>
        )}
        {angle('旋转', 'roll')}
      </>
    )
  }
  return (
    <section className="inspector">
      <div className="panelhead">
        <SlidersHorizontal />
        {o ? (
          <input
            aria-label="对象名称"
            value={o.name}
            maxLength={40}
            onChange={(e) => edit('name', e.target.value)}
          />
        ) : id === 'camera' ? (
          '相机设置'
        ) : (
          '影棚设置'
        )}
        <div className="spacer" />
        {o && (
          <button
            title="复制对象"
            disabled={
              l ? s.lights.length >= MAX_LIGHTS : person ? s.people.length >= 4 : s.objects.length >= 16
            }
            onClick={duplicate}
          >
            <Copy />
          </button>
        )}
        {canRemove && (
          <button title="删除对象" onClick={() => remove(id)}>
            <Trash2 />
          </button>
        )}
      </div>
      <div className="props scroll" key={id}>
        {l && (
          <>
            {select('灯具类型', 'kind', types)}
            {select('控光附件', 'modifier', mods)}
            {slider('功率', 'intensity', 0, 150, 1, '')}
            {slider('色温', 'temperature', 2000, 10000, 50, 'K')}
            {color('色片', 'gel', ['#ffffff', '#ffbe65', '#fc4767', '#9963ff', '#3dbeff', '#36efce'])}
            {position(l)}
            <h4>
              控光附件{' '}
              {modifierSize(l)
                .map((n) => Math.round(n * 100))
                .join(' × ')}{' '}
              cm
            </h4>
            {slider('尺寸', 'size', 0.35, 2, 0.05, '×')}
            {select('投影图案', 'gobo', patterns)}
            {toggle('蜂巢', 'grid')}
            {toggle('显示灯架', 'stand')}
            <p>相对功率，未校准。附件近似模拟光束、衰减和阴影柔度。</p>
          </>
        )}
        {id === 'camera' && (
          <>
            {select('传感器', 'sensor', Object.fromEntries(Object.keys(sensors).map((n) => [n, n])))}
            {select('比例', 'ratio', ratios)}
            {slider('焦距', 'focal', 14, 200, 1, 'mm')}
            <div className="chips">
              {[24, 35, 50, 85, 105, 135].map((n) => (
                <button key={n} className={data.focal === n ? 'chosen' : ''} onClick={() => edit('focal', n)}>
                  {n}
                </button>
              ))}
            </div>
            <h4>曝光</h4>
            {slider('光圈 ƒ/', 'aperture', 1.2, 22, 0.1)}
            {slider('快门 1/', 'shutter', 1, 8000, 1, 's')}
            {slider('ISO', 'iso', 50, 6400, 50)}
            {slider('白平衡', 'wb', 2000, 10000, 50, 'K')}
            {slider('补偿', 'ev', -5, 5, 0.1, 'EV')}
            {slider('减光镜', 'nd', 0, 10, 0.5, '档')}
            <h4>机位与对焦</h4>
            {m('拍摄距离', 'distance', 0.5, 12)}
            {m('机位高度', 'height', 0.15, 4)}
            {angle('方位角', 'azimuth')}
            {m('取景高度', 'aim', 0, 3)}
            {m('横向偏移', 'offset', -2, 2)}
            {toggle('浅景深预演', 'dof')}
            {toggle('自动对焦', 'autoFocus')}
            {!s.camera.autoFocus && m('焦点距离', 'focus', 0.2, 16)}
            <p>快门只影响常亮光和环境光。景深按深度图近似，自动对焦参考主体距离。</p>
          </>
        )}
        {id === 'room' && (
          <>
            {select('背景', 'style', ['无缝纸', '直角墙', '开放场地'])}
            {color('背景色', 'wall', ['#e2dfd7', '#96867d', '#4a646c', '#343841', '#211e23'])}
            {color('地面色', 'floor')}
            {slider('环境光', 'ambient', 0, 2, 0.01)}
            {m('宽度', 'width', 3, 16)}
            {m('进深', 'length', 3, 16)}
            {m('高度', 'height', 2.4, 6)}
            {toggle('侧墙与天花板', 'walls')}
            {color('天花板', 'ceiling')}
            <p>网格间距 0.5 m。影棚以原点为中心，灯具和机位可以移出边界。</p>
          </>
        )}
        {person && (
          <>
            {select('姿势', 'pose', poses)}
            <Scale
              key={id + 'scale'}
              label="身高"
              value={heightMeters(person.scale)}
              min={heightMeters(ACTOR_SCALE_LIMITS[0])}
              max={heightMeters(ACTOR_SCALE_LIMITS[1])}
              step={0.01}
              unit="m"
              change={(meters) => edit('scale', scaleForHeight(meters))}
            />
            {angle('转头', 'turn', 75)}
            {angle('抬低头', 'nod', 35)}
            {angle('侧倾', 'lean', 30)}
            {toggle('扫描肤色', 'texture')}
            {!person.texture && color('肤色', 'skin', ['#f6f2e9', '#e0c6ad', '#b98364', '#815344'])}
            {color('服饰', 'fabric')}
            {person.pose !== 'bust' && (
              <>
                <h4>动作微调</h4>
                {slider('左臂外展', 'armL', -15, 130, 1, '°')}
                {slider('右臂外展', 'armR', -15, 130, 1, '°')}
                {slider('左肘弯曲', 'elbowL', 0, 135, 1, '°')}
                {slider('右肘弯曲', 'elbowR', 0, 135, 1, '°')}
              </>
            )}
            {person === s.people[0] && <p>首位人物为定位中心。移动时，灯光和相机随之移动。</p>}
          </>
        )}
        {prop && (
          <>
            {color('材质', 'color')}
            {slider('反光度', 'shine', 0, 1, 0.01)}
            {m('宽度', 'w', 0.04, 6)}
            {m('高度', 'h', 0.04, 5)}
            {prop.kind !== 'stool' && m('进深', 'd', 0.02, 6)}
            {m('离地', 'y', 0, 4)}
          </>
        )}
        {(prop || person) && (
          <>
            <h4>空间位置</h4>
            {m('左右 X', 'x', -6, 6)}
            {m('前后 Z', 'z', -6, 6)}
            {angle('朝向', 'yaw')}
          </>
        )}
      </div>
    </section>
  )
}
