"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// The horizon and the far end of the sea meet at the same colour.
export const horizon = (night: boolean) => night ? "#455986" : "#badeef";

const vertexShader = `
  varying vec3 direction;
  void main() {
    direction = position;
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = clip.xyww;
  }
`;
const fragmentShader = `
  varying vec3 direction;
  uniform vec3 low, middle, high, lightDir, halo;
  void main() {
    vec3 d = normalize(direction);
    float h = max(d.y, 0.0);
    vec3 sky = mix(low, middle, smoothstep(0., .31, h));
    sky = mix(sky, high, smoothstep(.21, .85, h));
    float r = distance(d, lightDir);
    sky += halo * (.22 * exp(-4. * r) + .46 * exp(-21. * r));
    sky = mix(sky, vec3(1., .97, .84), 1. - smoothstep(.038, .041, r));
    gl_FragColor = vec4(sky, 1.);
    #include <colorspace_fragment>
  }
`;

// Cloud banks rise from a long, flat base. Bake the soft underside into a
// single shell and instance it for every lobe, without any alpha overdraw.
const puffs = (() => {
  const matrices: THREE.Matrix4[] = [], o = new THREE.Object3D();
  for (let i = 0; i < 29; i++) {
    const a = i * 2.4 - 0.52, k = 0.58 + 0.4 * Math.cos(i * 1.8) ** 2;
    const y = [103, 43, 81, 124, 63][i % 5] + 9 * Math.sin(i * 4.3);
    const puff = (x: number, dy: number, w: number, h: number, r: number) => {
      o.rotation.y = -a;
      o.position.set(x * k * Math.cos(a) + r * Math.sin(a), y + dy * k, x * k * Math.sin(a) - r * Math.cos(a));
      o.scale.set(w * k, h * k, w * k * 0.72);
      o.updateMatrix(); matrices.push(o.matrix.clone());
    };
    const drift = Math.sin(i * 3.8), height = 0.85 + 0.32 * Math.cos(i);
    puff(0, -1, 47 + 8 * drift, 4, 350);
    puff(-21, 7, 17, 12 + 4 * Math.sin(i), 346);
    puff(9 * drift, 10 * height, 24, 19 * height, 350);
    puff(17, 6, 17, 12 - 4 * drift, 344);
    puff(32, 3, 11, 8 - 2 * drift, 349);
    if (i % 3) puff(44, -3, 20, 1.9, 349);
    if (i % 2) puff(-49, -6, 9, 2, 352);
  }
  return matrices;
})();

function Clouds({ night, still }: { night: boolean; still: boolean }) {
  const bank = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = bank.current!;
    puffs.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, []);
  useLayoutEffect(() => {
    const geo = bank.current!.geometry, pos = geo.getAttribute("position");
    const top = new THREE.Color(night ? "#354579" : "#fffdf2"), base = new THREE.Color(night ? "#222f5c" : "#c6e6f7");
    if (!geo.hasAttribute("color")) geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
    const tint = new THREE.Color(), colors = geo.getAttribute("color");
    for (let i = 0; i < pos.count; i++) {
      tint.copy(base).lerp(top, THREE.MathUtils.smoothstep(pos.getY(i) - pos.getX(i) * 0.18, -0.98, 0.55));
      colors.setXYZ(i, tint.r, tint.g, tint.b);
    }
    colors.needsUpdate = true;
  }, [night]);
  useFrame(({ clock }) => { if (!still && bank.current) bank.current.rotation.y = clock.elapsedTime * 0.002; });
  return (
    <instancedMesh ref={bank} args={[undefined, undefined, puffs.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 12, 8]} />
      <meshBasicMaterial vertexColors fog={false} />
    </instancedMesh>
  );
}

function Stars() {
  const dots = useMemo(() => {
    const out = new Float32Array(3 * 1100);
    for (let i = 0; i < out.length / 3; i++) {
      const h = 0.05 + 0.95 * i * 3 / out.length, r = Math.sqrt(1 - h * h);
      out.set([r * Math.sin(i * 2.39996), h, r * Math.cos(i * 2.39996)], i * 3);
    }
    return out;
  }, []);
  return (
    <points scale={575}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[dots, 3]} /></bufferGeometry>
      <pointsMaterial color="#fffbe1" fog={false} size={1.45} sizeAttenuation={false} />
    </points>
  );
}

export function Sky({ night, still }: { night: boolean; still: boolean }) {
  const sky = useRef<THREE.Group>(null);
  // Keep the sky at infinity even at the far end of the trail. World updates the camera earlier in the frame.
  useFrame(({ camera }) => { sky.current?.position.copy(camera.position); });
  const uniforms = useMemo(() => ({
    low: { value: new THREE.Color(horizon(night)) },
    middle: { value: new THREE.Color(night ? "#1d2c60" : "#64b7eb") },
    high: { value: new THREE.Color(night ? "#101336" : "#266cc5") },
    lightDir: { value: (night ? new THREE.Vector3(0.12, 0.31, -1) : new THREE.Vector3(-45, 54, 26)).normalize() },
    halo: { value: new THREE.Color(night ? "#94cfff" : "#fff2c4") },
  }), [night]);
  return (
    <group ref={sky}>
      <mesh frustumCulled={false} renderOrder={5}>
        <sphereGeometry args={[1, 24, 12]} />
        <shaderMaterial key={night ? "night" : "day"} side={THREE.BackSide} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} depthWrite={false} />
      </mesh>
      {night && <Stars />}
      <Clouds night={night} still={still} />
    </group>
  );
}
