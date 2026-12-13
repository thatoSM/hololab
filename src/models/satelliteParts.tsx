import type { PartDef } from '../inspector/types'

const metal = { metalness: 0.85, roughness: 0.35 }

/** Procedural demo satellite; every part is a separate, named, clickable object. */
export const satelliteParts: PartDef[] = [
  {
    id: 'bus',
    name: 'Satellite bus',
    short: 'The main body that carries everything else.',
    long: 'The bus holds the structure, power distribution, onboard computer and thermal control. Payloads and solar arrays attach to it.',
    explode: [0, 0, 0],
    render: ({ selected, hovered }) => (
      <mesh>
        <boxGeometry args={[1.4, 1.4, 1.8]} />
        <meshStandardMaterial color="#9aa7b4" {...metal} emissive={selected ? '#00e5ff' : hovered ? '#0a4a55' : '#000'} />
      </mesh>
    ),
  },
  ...(['left', 'right'] as const).map((side): PartDef => {
    const s = side === 'left' ? -1 : 1
    return {
      id: `solar-${side}`,
      name: `Solar array (${side})`,
      short: 'Turns sunlight into electricity.',
      long: 'Photovoltaic cells convert sunlight to DC power for the bus and charge the batteries for eclipse periods, when the satellite is in Earth\'s shadow.',
      position: [s * 2.8, 0, 0],
      explode: [s * 1.5, 0, 0],
      render: ({ selected, hovered }) => (
        <mesh>
          <boxGeometry args={[3.2, 0.05, 1.5]} />
          <meshStandardMaterial color="#1b3a8a" metalness={0.6} roughness={0.25} emissive={selected ? '#00e5ff' : hovered ? '#0a4a55' : '#000'} />
        </mesh>
      ),
    }
  }),
  {
    id: 'dish',
    name: 'Communication dish',
    short: 'Talks to ground stations.',
    long: 'A parabolic antenna focuses radio waves into a narrow beam, sending telemetry and payload data to Earth and receiving commands.',
    position: [0, 1.1, 0.2],
    explode: [0, 1.6, 0],
    render: ({ selected, hovered }) => (
      <mesh rotation={[-Math.PI / 2.5, 0, 0]}>
        <coneGeometry args={[0.7, 0.35, 32, 1, true]} />
        <meshStandardMaterial color="#e6e9ee" side={2} {...metal} emissive={selected ? '#00e5ff' : hovered ? '#0a4a55' : '#000'} />
      </mesh>
    ),
  },
  {
    id: 'thruster',
    name: 'Propulsion module',
    short: 'Adjusts and holds the orbit.',
    long: 'Small thrusters make orbit corrections and counter drag. Many small satellites use electric propulsion, which is gentle but very fuel-efficient.',
    position: [0, 0, -1.3],
    explode: [0, 0, -1.8],
    render: ({ selected, hovered }) => (
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.35, 0.5, 0.7, 24]} />
        <meshStandardMaterial color="#c58b3a" {...metal} emissive={selected ? '#00e5ff' : hovered ? '#0a4a55' : '#000'} />
      </mesh>
    ),
  },
  {
    id: 'camera',
    name: 'Imaging payload',
    short: 'The instrument the mission exists for.',
    long: 'Earth-observation satellites carry optical or radar sensors. This one stands in for any payload: imager, weather radiometer or relay transponder.',
    position: [0, -0.9, 0.3],
    explode: [0, -1.6, 0.6],
    render: ({ selected, hovered }) => (
      <mesh>
        <cylinderGeometry args={[0.35, 0.35, 0.8, 24]} />
        <meshStandardMaterial color="#222a33" {...metal} emissive={selected ? '#00e5ff' : hovered ? '#0a4a55' : '#000'} />
      </mesh>
    ),
  },
]
