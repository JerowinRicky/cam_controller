import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useControlStore } from '../stores/useControlStore';
import { useGameStore } from '../stores/useGameStore';
import { CITY_COLLIDERS, ROAD_BOUNDS } from './cityLayout';

export const PlayerCharacter: React.FC = () => {
  const playerMode = useGameStore((s) => s.playerMode);
  const playerPosition = useGameStore((s) => s.playerPosition);
  const playerRotationY = useGameStore((s) => s.playerRotationY);

  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);

  const posRef = useRef(new THREE.Vector3(...playerPosition));
  const rotYRef = useRef(playerRotationY);
  const syncTimerRef = useRef(0);

  useEffect(() => {
    if (playerMode === 'walking') {
      posRef.current.set(...playerPosition);
      rotYRef.current = playerRotationY;
      if (groupRef.current) {
        groupRef.current.position.copy(posRef.current);
        groupRef.current.rotation.y = rotYRef.current;
      }
    }
  }, [playerMode]);

  useFrame(({ clock }, delta) => {
    const game = useGameStore.getState();
    if (game.playerMode !== 'walking' || game.screen !== 'gameplay') return;

    const dt = Math.min(0.05, delta);
    const ctrl = useControlStore.getState();

    // Allow walking via on-screen pad OR left-hand push forward + book steer!
    const handAccel = useControlStore.getState().acceleration;
    const bookSteer = useControlStore.getState().steering;

    const forwardInput = Math.abs(ctrl.walkForward) > 0.05 ? ctrl.walkForward : handAccel;
    const turnInput = Math.abs(ctrl.walkTurn) > 0.05 ? ctrl.walkTurn : bookSteer;

    rotYRef.current -= turnInput * 2.4 * dt;

    const speed = ctrl.walkSprint ? 8.5 : 4.5;
    const moving = Math.abs(forwardInput) > 0.05;

    if (moving) {
      const nextX = posRef.current.x + Math.sin(rotYRef.current) * forwardInput * speed * dt;
      const nextZ = posRef.current.z + Math.cos(rotYRef.current) * forwardInput * speed * dt;

      let clampedX = Math.max(ROAD_BOUNDS.minX, Math.min(ROAD_BOUNDS.maxX, nextX));
      let clampedZ = Math.max(ROAD_BOUNDS.minZ, Math.min(ROAD_BOUNDS.maxZ, nextZ));

      const r = 0.5;
      for (const box of CITY_COLLIDERS) {
        if (
          clampedX + r > box.minX &&
          clampedX - r < box.maxX &&
          clampedZ + r > box.minZ &&
          clampedZ - r < box.maxZ
        ) {
          clampedX = posRef.current.x;
          clampedZ = posRef.current.z;
          break;
        }
      }
      posRef.current.set(clampedX, 0, clampedZ);
    }

    if (groupRef.current) {
      groupRef.current.position.copy(posRef.current);
      groupRef.current.rotation.y = rotYRef.current;
    }

    // Limb animation
    const swing = moving ? Math.sin(clock.getElapsedTime() * (ctrl.walkSprint ? 12 : 7)) * 0.55 : 0;
    if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
    if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.7;
    if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.7;

    syncTimerRef.current += dt;
    if (syncTimerRef.current >= 0.08) {
      syncTimerRef.current = 0;
      game.setPlayerPose(
        [posRef.current.x, posRef.current.y, posRef.current.z],
        rotYRef.current,
        moving,
        ctrl.walkSprint
      );

      // Check proximity to any parked vehicle
      let nearestId: string | null = null;
      let nearestDist = 4.5;
      for (const v of game.worldVehicles) {
        const d = Math.hypot(v.position[0] - posRef.current.x, v.position[2] - posRef.current.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestId = v.id;
        }
      }
      if (game.nearbyVehicleId !== nearestId) {
        game.setNearbyVehicleId(nearestId);
      }
    }
  });

  if (playerMode !== 'walking') return null;

  return (
    <group ref={groupRef} position={playerPosition} rotation={[0, playerRotationY, 0]}>
      {/* Head */}
      <mesh position={[0, 1.62, 0]} castShadow>
        <sphereGeometry args={[0.18, 12, 12]} />
        <meshStandardMaterial color="#fcd34d" />
      </mesh>
      {/* Jacket / Torso */}
      <mesh position={[0, 1.12, 0]} castShadow>
        <boxGeometry args={[0.48, 0.68, 0.26]} />
        <meshStandardMaterial color="#0ea5e9" />
      </mesh>
      {/* Left & Right Arms */}
      <mesh ref={leftArmRef} position={[-0.33, 1.12, 0]} castShadow>
        <boxGeometry args={[0.14, 0.56, 0.14]} />
        <meshStandardMaterial color="#0284c7" />
      </mesh>
      <mesh ref={rightArmRef} position={[0.33, 1.12, 0]} castShadow>
        <boxGeometry args={[0.14, 0.56, 0.14]} />
        <meshStandardMaterial color="#0284c7" />
      </mesh>
      {/* Left & Right Legs */}
      <mesh ref={leftLegRef} position={[-0.13, 0.38, 0]} castShadow>
        <boxGeometry args={[0.18, 0.72, 0.18]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh ref={rightLegRef} position={[0.13, 0.38, 0]} castShadow>
        <boxGeometry args={[0.18, 0.72, 0.18]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
    </group>
  );
};
