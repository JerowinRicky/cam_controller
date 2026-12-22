import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BUILDINGS,
  STREET_LIGHTS,
  TRAFFIC_SIGNALS,
  TREES,
  type BuildingSpec,
} from './cityLayout';
import { useGameStore } from '../stores/useGameStore';

const BuildingMesh: React.FC<{ b: BuildingSpec; isNight: boolean }> = ({ b, isNight }) => {
  return (
    <group position={[b.x, b.h / 2, b.z]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial color={b.color} roughness={0.7} metalness={0.25} />
      </mesh>
      {/* Accent roofline / illuminated trim */}
      {b.accentColor && (
        <mesh position={[0, b.h / 2 + 0.15, 0]}>
          <boxGeometry args={[b.w + 0.3, 0.3, b.d + 0.3]} />
          <meshStandardMaterial
            color={b.accentColor}
            emissive={b.accentColor}
            emissiveIntensity={isNight ? 1.4 : 0.3}
          />
        </mesh>
      )}
      {/* Window bands for skyscrapers and commercial buildings */}
      {(b.kind === 'skyscraper' || b.kind === 'commercial' || b.kind === 'mall') &&
        Array.from({ length: Math.min(8, Math.floor(b.h / 5)) }).map((_, idx) => {
          const wy = -b.h / 2 + 3 + idx * 5;
          return (
            <mesh key={idx} position={[0, wy, 0]}>
              <boxGeometry args={[b.w + 0.08, 1.4, b.d + 0.08]} />
              <meshStandardMaterial
                color={isNight ? '#fef08a' : '#bae6fd'}
                emissive={isNight ? '#fde047' : '#0284c7'}
                emissiveIntensity={isNight ? 0.9 : 0.15}
                roughness={0.2}
                metalness={0.8}
              />
            </mesh>
          );
        })}
      {/* Gas station canopy */}
      {b.kind === 'gas_station' && (
        <group position={[0, -b.h / 2 + 4.2, 8.5]}>
          <mesh castShadow>
            <boxGeometry args={[12, 0.5, 6]} />
            <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={isNight ? 0.6 : 0.1} />
          </mesh>
          {[-4, 4].map((px, i) => (
            <mesh key={i} position={[px, -2.1, 0]} castShadow>
              <cylinderGeometry args={[0.25, 0.25, 4.2, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.6} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};

const TrafficSignalMesh: React.FC<{
  x: number;
  z: number;
  rotY: number;
  phaseOffset: number;
}> = ({ x, z, rotY, phaseOffset }) => {
  const redRef = useRef<THREE.MeshStandardMaterial>(null);
  const yellowRef = useRef<THREE.MeshStandardMaterial>(null);
  const greenRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    const t = (clock.getElapsedTime() + phaseOffset * 6) % 12;
    const isGreen = t < 5;
    const isYellow = t >= 5 && t < 6.5;
    const isRed = t >= 6.5;

    if (greenRef.current) greenRef.current.emissiveIntensity = isGreen ? 2.5 : 0.05;
    if (yellowRef.current) yellowRef.current.emissiveIntensity = isYellow ? 2.5 : 0.05;
    if (redRef.current) redRef.current.emissiveIntensity = isRed ? 2.5 : 0.05;
  });

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 2.6, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.15, 5.2, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.7} />
      </mesh>
      <mesh position={[0, 4.8, 0]} castShadow>
        <boxGeometry args={[0.55, 1.5, 0.45]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0, 5.2, 0.24]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial ref={redRef} color="#ef4444" emissive="#ef4444" emissiveIntensity={0.1} />
      </mesh>
      <mesh position={[0, 4.8, 0.24]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial ref={yellowRef} color="#eab308" emissive="#eab308" emissiveIntensity={0.1} />
      </mesh>
      <mesh position={[0, 4.4, 0.24]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial ref={greenRef} color="#22c55e" emissive="#22c55e" emissiveIntensity={2.0} />
      </mesh>
    </group>
  );
};

const TreeMesh: React.FC<{ x: number; z: number; scale: number; palm: boolean }> = ({
  x,
  z,
  scale,
  palm,
}) => {
  if (palm) {
    return (
      <group position={[x, 0, z]} scale={scale}>
        <mesh position={[0, 2.8, 0]} rotation={[0.08, 0, 0.05]} castShadow>
          <cylinderGeometry args={[0.18, 0.3, 5.6, 8]} />
          <meshStandardMaterial color="#78350f" roughness={0.9} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh
            key={i}
            position={[0, 5.5, 0]}
            rotation={[0.45, (i * Math.PI * 2) / 5, 0]}
            castShadow
          >
            <boxGeometry args={[0.6, 0.12, 2.8]} />
            <meshStandardMaterial color="#15803d" roughness={0.8} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.3, 3, 8]} />
        <meshStandardMaterial color="#713f12" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.8, 0]} castShadow>
        <dodecahedronGeometry args={[1.8, 1]} />
        <meshStandardMaterial color="#166534" roughness={0.85} />
      </mesh>
    </group>
  );
};

const AiTrafficCar: React.FC<{
  laneX: number;
  speed: number;
  startZ: number;
  color: string;
  direction: 1 | -1;
}> = ({ laneX, speed, startZ, color, direction }) => {
  const ref = useRef<THREE.Group>(null);
  const zRef = useRef(startZ);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    zRef.current += direction * speed * dt;
    if (zRef.current > 95) zRef.current = -95;
    if (zRef.current < -95) zRef.current = 95;
    if (ref.current) {
      ref.current.position.set(laneX, 0.55, zRef.current);
    }
  });

  return (
    <group ref={ref} position={[laneX, 0.55, startZ]} rotation={[0, direction === 1 ? 0 : Math.PI, 0]}>
      <mesh castShadow>
        <boxGeometry args={[1.9, 0.75, 4.1]} />
        <meshStandardMaterial color={color} metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.55, -0.2]} castShadow>
        <boxGeometry args={[1.65, 0.55, 2.1]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.15} />
      </mesh>
    </group>
  );
};

const PedestrianMesh: React.FC<{
  x: number;
  startZ: number;
  speed: number;
  shirtColor: string;
}> = ({ x, startZ, speed, shirtColor }) => {
  const ref = useRef<THREE.Group>(null);
  const zRef = useRef(startZ);
  const dirRef = useRef(1);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    zRef.current += dirRef.current * speed * dt;
    if (zRef.current > 50) dirRef.current = -1;
    if (zRef.current < -50) dirRef.current = 1;
    if (ref.current) {
      ref.current.position.set(x, Math.abs(Math.sin(clock.getElapsedTime() * 6)) * 0.06, zRef.current);
      ref.current.rotation.y = dirRef.current === 1 ? 0 : Math.PI;
    }
  });

  return (
    <group ref={ref} position={[x, 0, startZ]}>
      <mesh position={[0, 1.55, 0]} castShadow>
        <sphereGeometry args={[0.18, 10, 10]} />
        <meshStandardMaterial color="#fde68a" />
      </mesh>
      <mesh position={[0, 1.0, 0]} castShadow>
        <boxGeometry args={[0.45, 0.7, 0.25]} />
        <meshStandardMaterial color={shirtColor} />
      </mesh>
      <mesh position={[-0.12, 0.35, 0]} castShadow>
        <boxGeometry args={[0.16, 0.7, 0.18]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh position={[0.12, 0.35, 0]} castShadow>
        <boxGeometry args={[0.16, 0.7, 0.18]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
    </group>
  );
};

const RainSystem: React.FC = () => {
  const count = 900;
  const pointsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 160;
      arr[i * 3 + 1] = Math.random() * 45;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 160;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (!pointsRef.current) return;
    const pos = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const dt = Math.min(0.05, delta);
    for (let i = 0; i < count; i++) {
      let y = pos.getY(i) - 34 * dt;
      if (y < 0) y = 45;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial color="#bae6fd" size={0.18} transparent opacity={0.65} />
    </points>
  );
};

export const CoastalCity: React.FC = () => {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const rainParticles = useGameStore((s) => s.graphics.rainParticles);
  const isNight = timeOfDay < 6.5 || timeOfDay > 18.5;

  const oceanRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (oceanRef.current) {
      oceanRef.current.position.y = -0.35 + Math.sin(clock.getElapsedTime() * 1.2) * 0.12;
    }
  });

  return (
    <group>
      {/* City Base Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-25, -0.05, 0]} receiveShadow>
        <planeGeometry args={[190, 240]} />
        <meshStandardMaterial color="#1e293b" roughness={0.95} />
      </mesh>

      {/* Central Park Grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-35, -0.01, 0]} receiveShadow>
        <planeGeometry args={[34, 34]} />
        <meshStandardMaterial color="#14532d" roughness={0.9} />
      </mesh>

      {/* Sandy Beach */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[72, -0.03, 0]} receiveShadow>
        <planeGeometry args={[28, 240]} />
        <meshStandardMaterial color="#d97706" roughness={0.95} />
      </mesh>

      {/* Ocean Water */}
      <mesh ref={oceanRef} rotation={[-Math.PI / 2, 0, 0]} position={[145, -0.35, 0]} receiveShadow>
        <planeGeometry args={[140, 280]} />
        <meshStandardMaterial
          color={isNight ? '#0c4a6e' : '#0284c7'}
          roughness={0.18}
          metalness={0.75}
          transparent
          opacity={0.9}
        />
      </mesh>

      {/* Coastal Bridge / Pier over inlet */}
      <group position={[84, 0.35, 0]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[32, 0.6, 12]} />
          <meshStandardMaterial color="#475569" roughness={0.8} />
        </mesh>
        {[-5.6, 5.6].map((rz, idx) => (
          <mesh key={idx} position={[0, 0.7, rz]} castShadow>
            <boxGeometry args={[32, 0.8, 0.3]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
        ))}
      </group>

      {/* Main North-South Avenue (x = 0) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[14, 220]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </mesh>
      {/* Coastal Highway (x = 48) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[48, 0.01, 0]} receiveShadow>
        <planeGeometry args={[12, 220]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </mesh>
      {/* Cross Streets (z = -12, z = 12, z = 48, z = -48) */}
      {[-48, -12, 12, 48].map((rz) => (
        <mesh key={rz} rotation={[-Math.PI / 2, 0, 0]} position={[-12, 0.012, rz]} receiveShadow>
          <planeGeometry args={[140, 12]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>
      ))}

      {/* Dashed Center Lane Markings on Main Avenue */}
      {Array.from({ length: 24 }).map((_, i) => (
        <mesh
          key={`lane-${i}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.02, -92 + i * 8]}
        >
          <planeGeometry args={[0.25, 3.5]} />
          <meshStandardMaterial color="#facc15" />
        </mesh>
      ))}

      {/* Parking Area near Harbor Mall */}
      <group position={[-18, 0.018, 32]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[12, 18]} />
          <meshStandardMaterial color="#1e293b" roughness={0.9} />
        </mesh>
        {[-6, -2, 2, 6].map((pz) => (
          <mesh key={pz} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, pz]}>
            <planeGeometry args={[10, 0.18]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
        ))}
      </group>

      {/* Buildings */}
      {BUILDINGS.map((b) => (
        <BuildingMesh key={b.id} b={b} isNight={isNight} />
      ))}

      {/* Trees */}
      {TREES.map((t, i) => (
        <TreeMesh key={i} x={t.x} z={t.z} scale={t.scale} palm={t.palm} />
      ))}

      {/* Street Lights */}
      {STREET_LIGHTS.map((sl, i) => (
        <group key={i} position={[sl.x, 0, sl.z]} rotation={[0, sl.rotY, 0]}>
          <mesh position={[0, 3.2, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.12, 6.4, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.7} />
          </mesh>
          <mesh position={[0.7, 6.3, 0]}>
            <boxGeometry args={[1.6, 0.18, 0.35]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh position={[1.1, 6.18, 0]}>
            <boxGeometry args={[0.6, 0.1, 0.25]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#fde047"
              emissiveIntensity={isNight ? 3.0 : 0.1}
            />
          </mesh>
        </group>
      ))}

      {/* Traffic Signals */}
      {TRAFFIC_SIGNALS.map((sig) => (
        <TrafficSignalMesh
          key={sig.id}
          x={sig.x}
          z={sig.z}
          rotY={sig.rotY}
          phaseOffset={sig.phaseOffset}
        />
      ))}

      {/* AI Traffic Vehicles */}
      <AiTrafficCar laneX={3.4} speed={11} startZ={-50} color="#cbd5e1" direction={1} />
      <AiTrafficCar laneX={-3.4} speed={12} startZ={40} color="#3b82f6" direction={-1} />
      <AiTrafficCar laneX={50.8} speed={15} startZ={-20} color="#f59e0b" direction={1} />

      {/* Pedestrians */}
      <PedestrianMesh x={-8.2} startZ={-25} speed={1.5} shirtColor="#38bdf8" />
      <PedestrianMesh x={8.2} startZ={15} speed={1.3} shirtColor="#f43f5e" />
      <PedestrianMesh x={56} startZ={-10} speed={1.2} shirtColor="#fbbf24" />

      {/* Weather: Rain */}
      {weather === 'rain' && rainParticles && <RainSystem />}
    </group>
  );
};
