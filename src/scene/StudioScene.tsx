import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Object3D, PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { useStudioStore, type Light, type Pose } from '../state/studio'
import { focalToFov, kelvinToHex, polar } from '../domain/optics'

function CameraRig() {
  const view = useStudioStore(s => s.view)
  const c = useStudioStore(s => s.project.camera)
  const { camera, invalidate } = useThree()
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return
    if (view === 'camera') {
      camera.position.set(...polar(c.azimuth, c.distance, c.height))
      camera.fov = focalToFov(c.focal)
      camera.lookAt(0, 1.15, 0)
    } else if (view === 'top') {
      camera.position.set(0, 8, .001)
      camera.fov = 55
      camera.lookAt(0, 0, 0)
    } else {
      camera.position.set(4.6, 3.4, 5.8)
      camera.fov = 45
      camera.lookAt(0, 1, 0)
    }
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, invalidate, view, c])
  return view === 'orbit' ? <OrbitControls makeDefault target={[0, 1, 0]} enableDamping={false} minDistance={1.8} maxDistance={14} /> : null
}

function Mannequin({ pose }: { pose: Pose }) {
  const portrait = pose === 'portrait'
  return <group>
    <mesh position={[0, 1.72, 0]} scale={[.135, .19, .14]} castShadow receiveShadow><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#c6ab96" roughness={.7} /></mesh>
    <mesh position={[0, 1.69, .133]} scale={[.034, .048, .035]} castShadow><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#c6ab96" /></mesh>
    <mesh position={[0, 1.49, 0]} castShadow><cylinderGeometry args={[.065, .078, .17, 12]} /><meshStandardMaterial color="#c6ab96" /></mesh>
    <mesh position={[0, 1.22, 0]} scale={[.25, .32, .15]} castShadow receiveShadow><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#555b62" roughness={.85} /></mesh>
    <mesh position={[0, .91, 0]} scale={[.19, .16, .13]} castShadow><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#454a50" /></mesh>
    {[-1, 1].map(side => <group key={side} position={[side * .22, 1.39, 0]} rotation={[portrait && side === 1 ? -.6 : 0, 0, side * (portrait ? .36 : .16)]}>
      <mesh position={[0, -.16, 0]} castShadow><capsuleGeometry args={[.065, .22, 4, 10]} /><meshStandardMaterial color="#555b62" /></mesh>
      <group position={[0, -.33, 0]} rotation={[portrait && side === 1 ? -1 : -.15, 0, 0]}>
        <mesh position={[0, -.12, 0]} castShadow><capsuleGeometry args={[.052, .17, 4, 10]} /><meshStandardMaterial color="#c6ab96" /></mesh>
        <mesh position={[0, -.27, 0]} castShadow><sphereGeometry args={[.059, 12, 8]} /><meshStandardMaterial color="#c6ab96" /></mesh>
      </group>
    </group>)}
    {[-1, 1].map(side => <group key={side} position={[side * .105, .45, 0]}>
      <mesh castShadow><capsuleGeometry args={[.079, .65, 4, 12]} /><meshStandardMaterial color="#454a50" /></mesh>
      <mesh position={[0, -.38, .045]} scale={[.095, .065, .15]} castShadow><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#33363a" /></mesh>
    </group>)}
  </group>
}
const optical = { hard: { angle: .42, penumbra: .08, factor: 1, size: [.24, .24] }, softbox: { angle: .85, penumbra: .85, factor: .72, size: [.65, .65] }, strip: { angle: .55, penumbra: .75, factor: .65, size: [.24, .85] }, dish: { angle: .6, penumbra: .48, factor: .82, size: [.48, .48] } }
function StudioLight({ light, shadow, show }: { light: Light; shadow: boolean; show: boolean }) {
  const select = useStudioStore(s => s.select)
  const selected = useStudioStore(s => s.selected === light.id)
  const position = polar(light.azimuth, light.distance, light.height)
  const target = useMemo(() => new Object3D(), [])
  const color = kelvinToHex(light.temperature)
  const spec = optical[light.modifier]
  const orientation = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(-position[0], 1.2 - position[1], -position[2]).normalize())
  return <>
    <primitive object={target} position={[0, 1.2, 0]} />
    {light.enabled && <spotLight position={position} target={target} color={color} intensity={light.intensity * spec.factor} angle={spec.angle} penumbra={spec.penumbra} distance={0} decay={2} castShadow={shadow} shadow-mapSize-width={512} shadow-mapSize-height={512} shadow-normalBias={.035} />}
    {show && <group onClick={e => { e.stopPropagation(); select(light.id) }}>
      <mesh position={[position[0], light.height / 2, position[2]]}><cylinderGeometry args={[.015, .025, light.height, 8]} /><meshBasicMaterial color={selected ? '#78b9e9' : '#65676b'} /></mesh>
      <mesh position={position} quaternion={orientation}><boxGeometry args={[spec.size[0], spec.size[1], .12]} /><meshBasicMaterial color={light.enabled ? color : '#555555'} wireframe={!light.enabled} /></mesh>
      <mesh position={[position[0], .035, position[2]]}><cylinderGeometry args={[.13, .13, .07, 12]} /><meshBasicMaterial color={selected ? '#78b9e9' : '#65676b'} /></mesh>
    </group>}
  </>
}
export function StudioScene() {
  const project = useStudioStore(s => s.project)
  const view = useStudioStore(s => s.view)
  const shadowIds = project.lights.filter(l => l.enabled).slice(0, 2).map(l => l.id)
  return <>
    <color attach="background" args={[project.backdrop]} />
    <ambientLight intensity={.055} />
    <CameraRig />
    <Mannequin pose={project.pose} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[16, 16]} /><meshStandardMaterial color={project.backdrop} roughness={.9} /></mesh>
    {view !== 'camera' && <gridHelper args={[12, 24, '#777777', '#999999']} position={[0, .003, 0]} />}
    {project.lights.map(light => <StudioLight key={light.id} light={light} shadow={shadowIds.includes(light.id)} show={view !== 'camera'} />)}
  </>
}
