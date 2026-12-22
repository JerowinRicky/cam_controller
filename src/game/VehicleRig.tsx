import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useControlStore } from '../stores/useControlStore';
import { useGameStore, VEHICLE_SPECS } from '../stores/useGameStore';
import type { WorldVehicle } from '../types/game';
import { CITY_COLLIDERS, ROAD_BOUNDS } from './cityLayout';
import { soundEngine } from '../audio/SoundEngine';

interface VehicleRigProps {
  vehicle: WorldVehicle;
  isActive: boolean;
}

export const VehicleRig: React.FC<VehicleRigProps> = ({ vehicle, isActive }) => {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const flWheelRef = useRef<THREE.Group>(null);
  const frWheelRef = useRef<THREE.Group>(null);
  const rlWheelRef = useRef<THREE.Group>(null);
  const rrWheelRef = useRef<THREE.Group>(null);
  const steeringWheelRef = useRef<THREE.Mesh>(null);
  const leftIndRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightIndRef = useRef<THREE.MeshStandardMaterial>(null);
  const brakeLightRef = useRef<THREE.MeshStandardMaterial>(null);

  // Physics state refs
  const posRef = useRef(new THREE.Vector3(...vehicle.position));
  const rotYRef = useRef(vehicle.rotationY);
  const speedRef = useRef(0); // m/s
  const wheelSpinRef = useRef(0);
  const steerAngleRef = useRef(0);
  const damageRef = useRef(vehicle.damage);
  const suspBounceRef = useRef(0);
  const telemetryTimerRef = useRef(0);

  // Sync position when vehicle is selected or reset
  useEffect(() => {
    posRef.current.set(...vehicle.position);
    rotYRef.current = vehicle.rotationY;
    damageRef.current = vehicle.damage;
    if (!isActive) {
      speedRef.current = 0;
    }
    if (groupRef.current) {
      groupRef.current.position.copy(posRef.current);
      groupRef.current.rotation.y = rotYRef.current;
    }
  }, [vehicle.id, isActive]);

  const spec = VEHICLE_SPECS[vehicle.type];
  const isSuv = vehicle.type === 'suv';
  const isSports = vehicle.type === 'sports';

  const bodyW = isSports ? 2.05 : isSuv ? 2.15 : 1.95;
  const bodyH = isSports ? 0.55 : isSuv ? 0.9 : 0.68;
  const bodyL = isSports ? 4.4 : isSuv ? 4.6 : 4.3;
  const cabinH = isSports ? 0.45 : isSuv ? 0.68 : 0.56;
  const groundClearance = isSports ? 0.32 : isSuv ? 0.55 : 0.4;

  const telemetry = useGameStore((s) => s.telemetry);
  const playerMode = useGameStore((s) => s.playerMode);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const game = useGameStore.getState();
    const ctrl = useControlStore.getState();

    // Blink indicators
    const blinkOn = Math.floor(clock.getElapsedTime() * 2.5) % 2 === 0;
    if (leftIndRef.current) {
      leftIndRef.current.emissiveIntensity =
        isActive && game.telemetry.leftIndicator && blinkOn ? 3.5 : 0.05;
    }
    if (rightIndRef.current) {
      rightIndRef.current.emissiveIntensity =
        isActive && game.telemetry.rightIndicator && blinkOn ? 3.5 : 0.05;
    }
    if (brakeLightRef.current) {
      const brakingNow = isActive && (ctrl.braking > 0.05 || ctrl.handbrake || ctrl.emergencyStopActive);
      brakeLightRef.current.emissiveIntensity = brakingNow ? 3.2 : 0.4;
    }

    if (!isActive || game.playerMode !== 'driving' || game.screen !== 'gameplay') {
      if (isActive && game.playerMode !== 'driving') {
        soundEngine.update(0, 0, false);
      }
      return;
    }

    const maxSpeedMs = spec.maxSpeedKmh / 3.6;
    const accelInput = ctrl.emergencyStopActive ? 0 : ctrl.acceleration;
    const brakeInput = ctrl.emergencyStopActive ? 1 : ctrl.braking;
    const steerInput = ctrl.emergencyStopActive ? 0 : ctrl.steering; // -1 left, +1 right

    // Smooth steering angle
    const targetSteer = -steerInput * spec.maxSteerAngle;
    steerAngleRef.current += (targetSteer - steerAngleRef.current) * Math.min(1, dt * spec.steeringSpeed * 4);

    // Longitudinal acceleration & braking
    const dirSign = ctrl.reverseMode ? -1 : 1;
    let accelForce = accelInput * spec.accelerationForce * dirSign;

    if (brakeInput > 0.02) {
      if (Math.abs(speedRef.current) > 0.3) {
        accelForce -= Math.sign(speedRef.current) * brakeInput * spec.brakingForce;
      } else {
        speedRef.current = 0;
      }
    }

    if (ctrl.handbrake) {
      speedRef.current *= Math.max(0, 1 - dt * 5.5);
    }

    // Rolling resistance + aerodynamic drag
    const drag = speedRef.current * 0.35 + speedRef.current * Math.abs(speedRef.current) * 0.008;
    speedRef.current += (accelForce - drag) * dt;
    speedRef.current = Math.max(-maxSpeedMs * 0.35, Math.min(maxSpeedMs, speedRef.current));
    if (Math.abs(speedRef.current) < 0.05 && accelInput < 0.02) {
      speedRef.current = 0;
    }

    // Bicycle steering model
    const wheelbase = 2.7;
    if (Math.abs(speedRef.current) > 0.15) {
      const turnRate = (speedRef.current / wheelbase) * Math.tan(steerAngleRef.current);
      rotYRef.current += turnRate * dt;
    }

    // Proposed next position
    const forwardX = Math.sin(rotYRef.current);
    const forwardZ = Math.cos(rotYRef.current);
    const nextX = posRef.current.x + forwardX * speedRef.current * dt;
    const nextZ = posRef.current.z + forwardZ * speedRef.current * dt;

    // Collision detection with buildings & world bounds
    const radius = 1.65;
    let collided = false;
    let clampedX = Math.max(ROAD_BOUNDS.minX, Math.min(ROAD_BOUNDS.maxX, nextX));
    let clampedZ = Math.max(ROAD_BOUNDS.minZ, Math.min(ROAD_BOUNDS.maxZ, nextZ));

    if (clampedX !== nextX || clampedZ !== nextZ) {
      collided = true;
    }

    for (const box of CITY_COLLIDERS) {
      if (
        clampedX + radius > box.minX &&
        clampedX - radius < box.maxX &&
        clampedZ + radius > box.minZ &&
        clampedZ - radius < box.maxZ
      ) {
        collided = true;
        // Push back to previous valid axis
        if (
          posRef.current.x + radius <= box.minX ||
          posRef.current.x - radius >= box.maxX
        ) {
          clampedX = posRef.current.x;
        }
        if (
          posRef.current.z + radius <= box.minZ ||
          posRef.current.z - radius >= box.maxZ
        ) {
          clampedZ = posRef.current.z;
        }
        break;
      }
    }

    if (collided) {
      const impact = Math.min(1, Math.abs(speedRef.current) / 18);
      if (impact > 0.15) {
        damageRef.current = Math.min(100, damageRef.current + impact * 8);
        suspBounceRef.current = impact * 0.16;
        soundEngine.playCollision(impact);
      }
      speedRef.current *= -0.25;
    }

    posRef.current.set(clampedX, groundClearance, clampedZ);

    // Apply transform
    if (groupRef.current) {
      groupRef.current.position.copy(posRef.current);
      groupRef.current.rotation.y = rotYRef.current;
    }

    // Suspension pitch/roll & bounce
    suspBounceRef.current *= Math.max(0, 1 - dt * 8);
    if (bodyRef.current) {
      const targetPitch = (accelInput * 0.035 - brakeInput * 0.05) / spec.suspensionStiffness;
      const targetRoll = (steerAngleRef.current * (speedRef.current / 25) * 0.08) / spec.suspensionStiffness;
      bodyRef.current.rotation.x += (targetPitch - bodyRef.current.rotation.x) * Math.min(1, dt * 8);
      bodyRef.current.rotation.z += (targetRoll - bodyRef.current.rotation.z) * Math.min(1, dt * 8);
      bodyRef.current.position.y = suspBounceRef.current;
    }

    // Wheel spin & steering visual
    wheelSpinRef.current += (speedRef.current * dt) / 0.36;
    if (flWheelRef.current) {
      flWheelRef.current.rotation.y = steerAngleRef.current;
      flWheelRef.current.children[0].rotation.x = wheelSpinRef.current;
    }
    if (frWheelRef.current) {
      frWheelRef.current.rotation.y = steerAngleRef.current;
      frWheelRef.current.children[0].rotation.x = wheelSpinRef.current;
    }
    if (rlWheelRef.current) rlWheelRef.current.children[0].rotation.x = wheelSpinRef.current;
    if (rrWheelRef.current) rrWheelRef.current.children[0].rotation.x = wheelSpinRef.current;

    if (steeringWheelRef.current) {
      steeringWheelRef.current.rotation.z = -steerInput * 1.4;
    }

    const speedKmh = Math.abs(speedRef.current) * 3.6;
    const rpm = Math.round(900 + (speedKmh / spec.maxSpeedKmh) * 5800 + accelInput * 900);
    soundEngine.update(rpm, speedKmh, true);

    // Sync to Zustand at ~20Hz to avoid excessive React re-renders
    telemetryTimerRef.current += dt;
    if (telemetryTimerRef.current >= 0.05) {
      telemetryTimerRef.current = 0;
      const gear = ctrl.handbrake
        ? 'P'
        : ctrl.reverseMode
        ? 'R'
        : speedKmh < 0.5 && accelInput < 0.05
        ? 'N'
        : 'D';

      game.updateVehicleInWorld(
        vehicle.id,
        [posRef.current.x, posRef.current.y, posRef.current.z],
        rotYRef.current,
        damageRef.current
      );
      game.setPlayerPose(
        [posRef.current.x, posRef.current.y, posRef.current.z],
        rotYRef.current,
        false,
        false
      );
      game.updateTelemetry({
        speedKmh,
        rpm,
        gear,
        damage: damageRef.current,
        handbrake: ctrl.handbrake,
        steeringWheelAngleDeg: ctrl.steeringAngleDeg,
      });
    }
  });

  const wheelRadius = isSuv ? 0.42 : 0.36;
  const wheelPositions: [number, number, number][] = [
    [-bodyW * 0.48, -0.08, bodyL * 0.32], // FL
    [bodyW * 0.48, -0.08, bodyL * 0.32],  // FR
    [-bodyW * 0.48, -0.08, -bodyL * 0.32], // RL
    [bodyW * 0.48, -0.08, -bodyL * 0.32],  // RR
  ];

  const headlightsOn = isActive && telemetry.headlightsOn;

  return (
    <group ref={groupRef} position={vehicle.position} rotation={[0, vehicle.rotationY, 0]}>
      <group ref={bodyRef}>
        {/* Main Chassis */}
        <mesh position={[0, bodyH * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[bodyW, bodyH, bodyL]} />
          <meshStandardMaterial color={vehicle.color} metalness={0.65} roughness={0.25} />
        </mesh>

        {/* Cabin */}
        <mesh position={[0, bodyH + cabinH * 0.45, -0.25]} castShadow>
          <boxGeometry args={[bodyW * 0.86, cabinH, bodyL * 0.52]} />
          <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.12} transparent opacity={0.88} />
        </mesh>

        {/* Interior Steering Wheel */}
        <mesh ref={steeringWheelRef} position={[-0.36, bodyH + 0.16, 0.45]} rotation={[0.35, 0, 0]}>
          <torusGeometry args={[0.18, 0.03, 8, 16]} />
          <meshStandardMaterial color="#38bdf8" />
        </mesh>

        {/* Sports Car Rear Spoiler */}
        {isSports && (
          <mesh position={[0, bodyH + 0.25, -bodyL * 0.46]} castShadow>
            <boxGeometry args={[bodyW * 0.95, 0.08, 0.35]} />
            <meshStandardMaterial color="#0f172a" metalness={0.8} />
          </mesh>
        )}

        {/* SUV Roof Rack */}
        {isSuv && (
          <mesh position={[0, bodyH + cabinH + 0.05, -0.25]}>
            <boxGeometry args={[bodyW * 0.72, 0.08, bodyL * 0.44]} />
            <meshStandardMaterial color="#334155" metalness={0.7} />
          </mesh>
        )}

        {/* Headlights */}
        {[-bodyW * 0.34, bodyW * 0.34].map((hx, idx) => (
          <mesh key={`hl-${idx}`} position={[hx, bodyH * 0.52, bodyL * 0.5 + 0.02]}>
            <boxGeometry args={[0.32, 0.16, 0.05]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#e0f2fe"
              emissiveIntensity={headlightsOn ? 3.5 : 0.4}
            />
          </mesh>
        ))}

        {/* Headlight SpotLight when active & on */}
        {isActive && playerMode === 'driving' && headlightsOn && (
          <spotLight
            position={[0, bodyH * 0.7, bodyL * 0.5]}
            angle={0.55}
            penumbra={0.5}
            intensity={18}
            distance={55}
            color="#e0f2fe"
          />
        )}

        {/* Brake Lights */}
        {[-bodyW * 0.34, bodyW * 0.34].map((bx, idx) => (
          <mesh key={`bl-${idx}`} position={[bx, bodyH * 0.55, -bodyL * 0.5 - 0.02]}>
            <boxGeometry args={[0.36, 0.16, 0.05]} />
            <meshStandardMaterial
              ref={idx === 0 ? brakeLightRef : undefined}
              color="#ef4444"
              emissive="#ef4444"
              emissiveIntensity={0.4}
            />
          </mesh>
        ))}

        {/* Left & Right Turn Indicators */}
        <mesh position={[-bodyW * 0.45, bodyH * 0.4, bodyL * 0.5 + 0.02]}>
          <boxGeometry args={[0.14, 0.12, 0.05]} />
          <meshStandardMaterial ref={leftIndRef} color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.05} />
        </mesh>
        <mesh position={[bodyW * 0.45, bodyH * 0.4, bodyL * 0.5 + 0.02]}>
          <boxGeometry args={[0.14, 0.12, 0.05]} />
          <meshStandardMaterial ref={rightIndRef} color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.05} />
        </mesh>
      </group>

      {/* 4 Wheels */}
      {wheelPositions.map((wp, idx) => {
        const ref =
          idx === 0 ? flWheelRef : idx === 1 ? frWheelRef : idx === 2 ? rlWheelRef : rrWheelRef;
        return (
          <group key={idx} ref={ref} position={wp}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[wheelRadius, wheelRadius, 0.28, 18]} />
              <meshStandardMaterial color="#0f172a" roughness={0.85} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
