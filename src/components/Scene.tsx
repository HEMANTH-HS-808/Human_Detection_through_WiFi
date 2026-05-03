/**
 * Scene.tsx — Real-time 3D visualisation of WiFi CSI human detection
 * Improvements:
 *  - Animated arm & leg swing during "Human Movement"
 *  - Breathing idle animation when "Human Present"
 *  - Room walls + ceiling grid for spatial context
 *  - Heat-ring on floor that pulses with distance score
 *  - Denser, faster signal particles scaled to confidence
 */

import { Canvas, useFrame } from "@react-three/fiber";
import {
  OrbitControls,
  PerspectiveCamera,
  Environment,
  Grid,
  Float,
  Text,
  MeshWobbleMaterial,
} from "@react-three/drei";
import { Suspense, useRef, useMemo } from "react";
import * as THREE from "three";
import { useDetection, DetectionState } from "../hooks/useDetection";

// ── Palette ───────────────────────────────────────────────────────────────────
const C = {
  idle:     "#4f46e5",
  present:  "#f59e0b",
  movement: "#ef4444",
  tx:       "#3b82f6",
  rx:       "#a855f7",
  wall:     "#1e1e2e",
  room:     "#12121c",
};

function statusColor(s: string) {
  if (s === "Human Movement") return C.movement;
  if (s === "Human Present")  return C.present;
  return C.idle;
}

// ── Signal rings ──────────────────────────────────────────────────────────────
function SignalRing({ position, rotation, color, speed = 1.5, rings = 5 }: {
  position: [number,number,number];
  rotation: [number,number,number];
  color: string; speed?: number; rings?: number;
}) {
  const g = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (!g.current) return;
    g.current.children.forEach((c, i) => {
      const mesh = c as THREE.Mesh;
      const t = (s.clock.elapsedTime * speed + i / rings) % 1;
      mesh.scale.setScalar(1 + t * 4);
      (mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.5;
    });
  });
  return (
    <group ref={g} position={position} rotation={rotation}>
      {Array.from({ length: rings }, (_, i) => (
        <mesh key={i}>
          <ringGeometry args={[0.5, 0.55, 64]} />
          <meshBasicMaterial color={color} transparent opacity={0} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

// ── Signal particles (TX → through wall → RX) ─────────────────────────────────
function SignalParticles({ detection }: { detection: DetectionState }) {
  const count = 30;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy   = useMemo(() => new THREE.Object3D(), []);
  const phases  = useMemo(() => Array.from({ length: count }, (_, i) => ({
    phase:   i / count,
    yOff:    (Math.random() - 0.5) * 2.5,
    zOff:    (Math.random() - 0.5) * 2.5,
    size:    0.03 + Math.random() * 0.05,
  })), []);

  const spd = detection.status === "Human Movement" ? 2.8
            : detection.status === "Human Present"  ? 1.6 : 1.0;
  const col = statusColor(detection.status);

  useFrame((s) => {
    if (!meshRef.current) return;
    const t = s.clock.elapsedTime;
    phases.forEach((p, i) => {
      const prog = ((t * spd * 0.38 + p.phase) % 1);
      dummy.position.set(-5 + prog * 10, 2.5 + p.yOff * 0.35 * Math.sin(t*2 + p.phase*6), p.zOff);
      const sc = p.size * (1 + 0.3 * Math.sin(t * 3 + p.phase * 6));
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    const c = new THREE.Color(col);
    for (let i = 0; i < count; i++) meshRef.current.setColorAt(i, c);
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial transparent opacity={0.75} />
    </instancedMesh>
  );
}

// ── Concrete wall ─────────────────────────────────────────────────────────────
function Wall({ detection }: { detection: DetectionState }) {
  const glowRef = useRef<THREE.Mesh>(null);
  const col = statusColor(detection.status);

  useFrame((s) => {
    if (!glowRef.current) return;
    const mat = glowRef.current.material as THREE.MeshStandardMaterial;
    const pulse = 0.08 + 0.06 * Math.sin(s.clock.elapsedTime * 2);
    mat.opacity = detection.status === "Calibrating" ? 0.04 : pulse;
    mat.emissive.set(col);
    mat.emissiveIntensity = detection.status === "Human Movement" ? 0.9 : 0.25;
  });

  return (
    <group position={[0, 2.5, 0]}>
      <mesh position={[-3, 0, 0]}>
        <boxGeometry args={[4, 5, 0.3]} />
        <meshStandardMaterial color={C.wall} metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[3, 0, 0]}>
        <boxGeometry args={[4, 5, 0.3]} />
        <meshStandardMaterial color={C.wall} metalness={0.6} roughness={0.3} />
      </mesh>
      {/* centre glass — glows with detection status */}
      <mesh ref={glowRef} position={[0, 0, 0]}>
        <boxGeometry args={[2, 5, 0.3]} />
        <meshStandardMaterial
          color={col} transparent opacity={0.12}
          metalness={1} roughness={0}
          emissive={col} emissiveIntensity={0.35}
        />
      </mesh>
      <Text position={[0, 2.9, 0.2]} fontSize={0.17} color="white" anchorX="center">
        CONCRETE WALL
      </Text>
    </group>
  );
}

// ── Animated human silhouette ─────────────────────────────────────────────────
function HumanModel({ detection }: { detection: DetectionState }) {
  const rootRef  = useRef<THREE.Group>(null);
  const glowRef  = useRef<THREE.PointLight>(null);
  const headRef  = useRef<THREE.Mesh>(null);
  const bodyRef  = useRef<THREE.Mesh>(null);
  const haloRef  = useRef<THREE.Mesh>(null);
  // limb refs
  const lArmRef  = useRef<THREE.Mesh>(null);
  const rArmRef  = useRef<THREE.Mesh>(null);
  const lLegRef  = useRef<THREE.Mesh>(null);
  const rLegRef  = useRef<THREE.Mesh>(null);

  const isMoving  = detection.status === "Human Movement";
  const isPresent = !["No Human","Calibrating","Connecting…"].includes(detection.status);
  const col       = statusColor(detection.status);
  const targetIntensity = isMoving ? Math.min(detection.distance / 18, 3.5)
                        : isPresent ? 0.7 : 0.1;

  useFrame((s) => {
    if (!rootRef.current) return;
    const t = s.clock.elapsedTime;

    // ── root sway ──
    if (isMoving) {
      rootRef.current.rotation.z = 0.055 * Math.sin(t * 4);
      rootRef.current.position.y = 0.07 * Math.abs(Math.sin(t * 4));
    } else if (isPresent) {
      rootRef.current.rotation.z = 0.01 * Math.sin(t * 1.2);
      rootRef.current.position.y = 0.015 * Math.sin(t * 0.9);
    } else {
      rootRef.current.rotation.z = THREE.MathUtils.lerp(rootRef.current.rotation.z, 0, 0.06);
      rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, 0, 0.06);
    }

    // ── head bob ──
    if (headRef.current) {
      headRef.current.position.y = 1.8 + (isMoving ? 0.045 * Math.abs(Math.sin(t * 4)) : 0);
    }

    // ── arm swing (opposite legs) ──
    if (lArmRef.current && rArmRef.current) {
      const swing = isMoving ? 0.55 * Math.sin(t * 4) : (isPresent ? 0.04 * Math.sin(t * 1.2) : 0);
      lArmRef.current.rotation.x =  swing;
      rArmRef.current.rotation.x = -swing;
    }

    // ── leg swing ──
    if (lLegRef.current && rLegRef.current) {
      const legSwing = isMoving ? 0.45 * Math.sin(t * 4) : 0;
      lLegRef.current.rotation.x = -legSwing;
      rLegRef.current.rotation.x =  legSwing;
    }

    // ── body opacity + glow ──
    if (bodyRef.current) {
      const mat = bodyRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, isPresent ? 0.42 : 0.06, 0.05);
      mat.emissive.set(col);
      mat.emissiveIntensity = isMoving ? 0.55 * (0.7 + 0.3 * Math.sin(t * 6)) : isPresent ? 0.18 : 0;
    }

    // ── floor halo ──
    if (haloRef.current) {
      const mat = haloRef.current.material as THREE.MeshBasicMaterial;
      mat.color.set(col);
      mat.opacity = isMoving ? 0.28 + 0.14 * Math.sin(t * 5) : isPresent ? 0.1 : 0;
      haloRef.current.scale.setScalar(isMoving ? 1 + 0.12 * Math.sin(t * 3) : 1);
    }

    // ── point light ──
    if (glowRef.current) {
      glowRef.current.color.set(col);
      glowRef.current.intensity = THREE.MathUtils.lerp(glowRef.current.intensity, targetIntensity, 0.05);
    }
  });

  const sk = isMoving ? "#ff8080" : isPresent ? "#e0c860" : "#8080c0";

  return (
    <group ref={rootRef} position={[0, 0, 3]}>
      <pointLight ref={glowRef} position={[0, 1.5, 0.5]} intensity={0.1} distance={5} color={col} />

      {/* Head */}
      <mesh ref={headRef} position={[0, 1.8, 0]}>
        <sphereGeometry args={[0.22, 32, 32]} />
        <meshStandardMaterial color={col} emissive={col} emissiveIntensity={2.2} />
      </mesh>

      {/* Torso */}
      <mesh ref={bodyRef} position={[0, 1.08, 0]}>
        <capsuleGeometry args={[0.16, 0.8, 4, 16]} />
        <meshStandardMaterial color={col} transparent opacity={0.32} metalness={0.8} />
      </mesh>

      {/* Spine */}
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 1.1]} />
        <meshBasicMaterial color={sk} />
      </mesh>
      {/* Shoulders */}
      <mesh position={[0, 1.72, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.65]} />
        <meshBasicMaterial color={sk} />
      </mesh>

      {/* Left arm — animated */}
      <mesh ref={lArmRef} position={[-0.33, 1.52, 0]}>
        <cylinderGeometry args={[0.011, 0.011, 0.72]} />
        <meshBasicMaterial color={sk} />
      </mesh>
      {/* Right arm — animated */}
      <mesh ref={rArmRef} position={[0.33, 1.52, 0]}>
        <cylinderGeometry args={[0.011, 0.011, 0.72]} />
        <meshBasicMaterial color={sk} />
      </mesh>

      {/* Left leg — animated */}
      <mesh ref={lLegRef} position={[-0.16, 0.55, 0]}>
        <cylinderGeometry args={[0.013, 0.013, 1.0]} />
        <meshBasicMaterial color={sk} />
      </mesh>
      {/* Right leg — animated */}
      <mesh ref={rLegRef} position={[0.16, 0.55, 0]}>
        <cylinderGeometry args={[0.013, 0.013, 1.0]} />
        <meshBasicMaterial color={sk} />
      </mesh>

      {/* Floor halo */}
      <mesh ref={haloRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.28, 1.0, 40]} />
        <meshBasicMaterial color={col} transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>

      {/* Status label */}
      <Text position={[0, 2.35, 0]} fontSize={0.17} color={col} anchorX="center" anchorY="middle">
        {isMoving ? "⚠ MOVEMENT" : isPresent ? "● PRESENT" : "○ CLEAR"}
      </Text>
    </group>
  );
}

// ── ESP32 device ──────────────────────────────────────────────────────────────
function Device({ position, label, signalColor }: {
  position: [number,number,number]; label: string; signalColor: string;
}) {
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[0.45, 0.1, 0.65]} />
        <meshStandardMaterial color="#1f2937" metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0.16, 0.22, -0.22]}>
        <cylinderGeometry args={[0.01, 0.01, 0.44]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0, 0.07, 0.12]}>
        <sphereGeometry args={[0.025, 16, 16]} />
        <MeshWobbleMaterial factor={0.3} speed={5} color={signalColor} emissive={signalColor} emissiveIntensity={3} />
      </mesh>
      <Text position={[0, 0.32, 0]} fontSize={0.18} color="white" anchorX="center" anchorY="middle">
        {label}
      </Text>
    </group>
  );
}

// ── Laptop ────────────────────────────────────────────────────────────────────
function Laptop({ position }: { position: [number,number,number] }) {
  const scrRef = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    if (!scrRef.current) return;
    (scrRef.current.material as THREE.MeshBasicMaterial).opacity =
      0.18 + 0.07 * Math.sin(s.clock.elapsedTime * 2);
  });
  return (
    <group position={position} rotation={[0, -Math.PI / 5, 0]}>
      <mesh>
        <boxGeometry args={[1.2, 0.06, 0.85]} />
        <meshStandardMaterial color="#374151" />
      </mesh>
      <group position={[0, 0.42, -0.42]} rotation={[-Math.PI / 6, 0, 0]}>
        <mesh>
          <boxGeometry args={[1.2, 0.8, 0.05]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
        <mesh ref={scrRef} position={[0, 0, 0.03]}>
          <planeGeometry args={[1.1, 0.7]} />
          <meshBasicMaterial color="#4f46e5" transparent opacity={0.2} />
        </mesh>
      </group>
    </group>
  );
}

// ── Room walls (subtle, wireframe-like) ───────────────────────────────────────
function RoomOutline() {
  // Side walls and ceiling as thin semi-transparent planes
  return (
    <group>
      {/* Back wall */}
      <mesh position={[0, 3, -4]}>
        <planeGeometry args={[14, 6]} />
        <meshStandardMaterial color="#0f0f1a" transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      {/* Left wall */}
      <mesh position={[-7, 3, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[8, 6]} />
        <meshStandardMaterial color="#0d0d18" transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>
      {/* Right wall */}
      <mesh position={[7, 3, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[8, 6]} />
        <meshStandardMaterial color="#0d0d18" transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>
      {/* Ceiling edge lines using grid */}
      <Grid
        position={[0, 6, 0]}
        args={[14, 8]}
        cellColor="#1e1b4b"
        sectionColor="#4f46e5"
        fadeDistance={20}
        fadeStrength={1}
        rotation={[Math.PI, 0, 0]}
      />
    </group>
  );
}

// ── Distance heat ring on floor ───────────────────────────────────────────────
function FloorHeat({ detection }: { detection: DetectionState }) {
  const ringRef = useRef<THREE.Mesh>(null);
  const col = statusColor(detection.status);

  useFrame((s) => {
    if (!ringRef.current) return;
    const mat = ringRef.current.material as THREE.MeshBasicMaterial;
    const pulse = 0.5 + 0.5 * Math.abs(Math.sin(s.clock.elapsedTime * (detection.status === "Human Movement" ? 3 : 1)));
    mat.color.set(col);
    mat.opacity = detection.status === "No Human" || detection.status === "Calibrating"
      ? 0 : 0.06 * pulse;
    const scale = 1 + (detection.distance / 60);
    ringRef.current.scale.setScalar(scale);
  });

  return (
    <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 3]}>
      <ringGeometry args={[0.5, 3.5, 64]} />
      <meshBasicMaterial color={col} transparent opacity={0} side={THREE.DoubleSide} />
    </mesh>
  );
}

// ── Main Scene ────────────────────────────────────────────────────────────────
export default function Scene() {
  const detection = useDetection();

  return (
    <div className="w-full h-full bg-[#0a0a0f]">
      <Canvas shadows dpr={[1, 2]}>
        <PerspectiveCamera makeDefault position={[10, 8, 12]} fov={40} />
        <OrbitControls
          enableDamping
          minDistance={5} maxDistance={28}
          autoRotate autoRotateSpeed={0.3}
          maxPolarAngle={Math.PI / 2.05}
        />

        {/* Lighting */}
        <ambientLight intensity={0.18} />
        <spotLight position={[15, 20, 5]} angle={0.3} penumbra={1} intensity={2.2} castShadow />
        <pointLight position={[-6, 5, -5]} color="#9333ea" intensity={1.6} />
        <pointLight position={[5, 3, 5]}  color="#4f46e5" intensity={1.6} />

        <Suspense fallback={null}>
          <group>
            {/* Floor */}
            <Grid infiniteGrid fadeDistance={22} sectionColor="#4f46e5" cellColor="#1e1b4b" />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
              <planeGeometry args={[100, 100]} />
              <meshStandardMaterial color="#0a0a0f" roughness={0.1} metalness={0.8} />
            </mesh>

            {/* Room walls outline */}
            <RoomOutline />

            {/* Wall */}
            <Wall detection={detection} />

            {/* TX side */}
            <group position={[-5, 0, 1]}>
              <Device position={[0, 0.5, 0]} label="ESP32 TX" signalColor={C.tx} />
              <Device position={[1.2, 1.0, -2.2]} label="WiFi Router" signalColor="#3b82f6" />
              <SignalRing position={[0, 0.7, 0]} rotation={[Math.PI / 2, 0, 0]} color={C.tx} speed={1.8} />
            </group>

            {/* RX side */}
            <group position={[5, 0, -2]}>
              <Device position={[0, 0.1, 0]} label="ESP32 RX" signalColor={C.rx} />
              <Laptop position={[2, 0.1, 0]} />
            </group>

            {/* Signal particles */}
            <SignalParticles detection={detection} />

            {/* Human model with animated limbs */}
            <HumanModel detection={detection} />

            {/* Floor heat ring */}
            <FloorHeat detection={detection} />

            {/* Ambient floating dots */}
            <Float speed={2} rotationIntensity={0} floatIntensity={0.8}>
              <group>
                {Array.from({ length: 8 }, (_, i) => (
                  <mesh key={i} position={[-3 + i * 1, 4 + Math.sin(i) * 0.5, Math.cos(i) * 1.5]}>
                    <sphereGeometry args={[0.025, 8, 8]} />
                    <meshBasicMaterial color="#6366f1" transparent opacity={0.5} />
                  </mesh>
                ))}
              </group>
            </Float>
          </group>

          <Environment preset="night" />
        </Suspense>
      </Canvas>
    </div>
  );
}
