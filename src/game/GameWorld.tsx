import React, { useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore } from '../stores/useGameStore';
import { CoastalCity } from './CoastalCity';
import { VehicleRig } from './VehicleRig';
import { PlayerCharacter } from './PlayerCharacter';

const SceneController: React.FC = () => {
  const { camera } = useThree();
  const smoothTarget = useRef(new THREE.Vector3(0, 1, 16));
  const smoothCamPos = useRef(new THREE.Vector3(0, 5, 6));
  const fpsFrames = useRef(0);
  const fpsTimer = useRef(performance.now());

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const state = useGameStore.getState();

    // Game FPS measurement
    fpsFrames.current++;
    const now = performance.now();
    if (now - fpsTimer.current >= 1000) {
      state.setGameFps(Math.round((fpsFrames.current * 1000) / (now - fpsTimer.current)));
      fpsFrames.current = 0;
      fpsTimer.current = now;
    }

    // Optional auto day/night cycle
    if (state.autoDayNight && state.screen === 'gameplay') {
      state.setTimeOfDay(state.timeOfDay + dt * 0.18);
    }

    // Third-person chase camera
    const [px, py, pz] = state.playerPosition;
    const rotY = state.playerRotationY;
    const isDriving = state.playerMode === 'driving';
    const dist = isDriving ? 8.2 : 4.8;
    const height = isDriving ? 3.5 : 2.5;

    const desiredCamPos = new THREE.Vector3(
      px - Math.sin(rotY) * dist,
      py + height,
      pz - Math.cos(rotY) * dist
    );
    const desiredTarget = new THREE.Vector3(
      px + Math.sin(rotY) * 2.5,
      py + (isDriving ? 1.2 : 1.4),
      pz + Math.cos(rotY) * 2.5
    );

    const lerpFactor = Math.min(1, dt * (isDriving ? 6.5 : 8.5));
    smoothCamPos.current.lerp(desiredCamPos, lerpFactor);
    smoothTarget.current.lerp(desiredTarget, lerpFactor);

    camera.position.copy(smoothCamPos.current);
    camera.lookAt(smoothTarget.current);
  });

  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const shadows = useGameStore((s) => s.graphics.shadows);

  // Sun angle from timeOfDay (6 = sunrise, 12 = noon, 18 = sunset)
  const sunAngle = ((timeOfDay - 6) / 12) * Math.PI;
  const sunY = Math.sin(sunAngle) * 80;
  const sunX = Math.cos(sunAngle) * 80;
  const isNight = timeOfDay < 6.2 || timeOfDay > 18.8;
  const sunIntensity = isNight ? 0.15 : Math.max(0.35, Math.sin(sunAngle) * 2.2);

  const fogColor = isNight ? '#020617' : weather === 'fog' ? '#94a3b8' : weather === 'rain' ? '#334155' : '#7dd3fc';
  const fogNear = weather === 'fog' ? 18 : weather === 'rain' ? 35 : 70;
  const fogFar = weather === 'fog' ? 85 : weather === 'rain' ? 140 : 230;

  const worldVehicles = useGameStore((s) => s.worldVehicles);
  const activeVehicleId = useGameStore((s) => s.activeVehicleId);

  return (
    <>
      <color attach="background" args={[fogColor]} />
      <fog attach="fog" args={[fogColor, fogNear, fogFar]} />

      {!isNight && weather === 'clear' && (
        <Sky sunPosition={[sunX, Math.max(4, sunY), 40]} turbidity={4} rayleigh={1.2} />
      )}

      <ambientLight intensity={isNight ? 0.35 : 0.65} color={isNight ? '#38bdf8' : '#f8fafc'} />
      <hemisphereLight
        intensity={isNight ? 0.25 : 0.5}
        color={isNight ? '#1e293b' : '#bae6fd'}
        groundColor="#0f172a"
      />
      <directionalLight
        position={[sunX, Math.max(12, Math.abs(sunY)), 35]}
        intensity={sunIntensity}
        color={isNight ? '#60a5fa' : '#fffbeb'}
        castShadow={shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={180}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
      />

      <CoastalCity />

      {worldVehicles.map((v) => (
        <VehicleRig key={v.id} vehicle={v} isActive={v.id === activeVehicleId} />
      ))}

      <PlayerCharacter />
    </>
  );
};

export const GameWorld: React.FC = () => {
  const shadows = useGameStore((s) => s.graphics.shadows);
  const pixelRatio = useGameStore((s) => s.graphics.pixelRatio);

  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        shadows={shadows}
        dpr={pixelRatio}
        camera={{ fov: 60, near: 0.2, far: 350, position: [0, 5, 6] }}
      >
        <SceneController />
      </Canvas>
    </div>
  );
};
