"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { softenPaint } from "./art";

// The Blender exports are shared between instances. Keep each geometry in
// the cache, including its vertex paint, and retry failed loads on remount.
export function paintedModel<K extends string>(file: string, ...names: K[]) {
  async function load() {
    const { scene } = await new GLTFLoader().loadAsync(`/live/town/${file}.glb`);
    const parts = {} as Record<K, THREE.BufferGeometry>;
    for (const name of names) {
      const mesh = scene.getObjectByName(name);
      if (!(mesh instanceof THREE.Mesh) || !mesh.geometry.attributes.color) throw new Error(`Missing painted part: ${name}`);
      softenPaint(mesh.geometry.attributes.color);
      parts[name] = mesh.geometry;
    }
    return parts;
  }
  let cached: ReturnType<typeof load> | undefined;
  return () => cached ??= load().catch(error => {
    cached = undefined;
    console.warn(`Wonderland using spare model for ${file}`, error);
    throw error;
  });
}

export function usePaintedModel<T>(load: () => Promise<T>) {
  const [parts, setParts] = useState<T | null>();
  useEffect(() => {
    let active = true;
    load().then(model => { if (active) setParts(model); }, () => { if (active) setParts(null); });
    return () => { active = false; };
  }, [load]);
  return parts;
}
