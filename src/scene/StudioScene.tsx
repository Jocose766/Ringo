import { OrbitControls } from '@react-three/drei'
import { useStudioStore } from '../state/studio'

export function StudioScene() {
  const intensity = useStudioStore(s => s.intensity)
  return (
    <>
      <color attach="background" args={['#282b31']} />
      <ambientLight intensity={0.15} />
      <pointLight position={[2, 3, 2]} intensity={intensity} castShadow shadow-mapSize-width={512} shadow-mapSize-height={512} />
      <mesh position={[0, 1, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.7, 32, 24]} />
        <meshStandardMaterial color="#b8a69a" roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial color="#797d84" roughness={0.9} />
      </mesh>
      <OrbitControls target={[0, 0.8, 0]} />
    </>
  )
}
