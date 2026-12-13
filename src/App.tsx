import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'

export function App() {
  return (
    <div className="stage">
      <Canvas camera={{ position: [3, 2, 4], fov: 50 }}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 5, 5]} intensity={1.2} />
        <mesh>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#00e5ff" wireframe />
        </mesh>
        <OrbitControls enableDamping />
      </Canvas>
      <div className="badge">HOLOLAB // ONLINE</div>
    </div>
  )
}
