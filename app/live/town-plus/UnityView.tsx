"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { FILES } from "./player";
import type { Camera, Scene } from "three";
import type { TownStream } from "./export";

export type PlayerStatus = "loading" | "unity" | "failed";

type Instance = { Quit(): Promise<void> };
type Bridge = { packets: Uint8Array[]; ready(): void; fail(message: string): void };
type PlayerWindow = Window & {
  wonderlandPlus?: Bridge;
  createUnityInstance?: (canvas: HTMLCanvasElement, config: Record<string, unknown>) => Promise<Instance>;
};

// Keep Unity's globals, audio context and document listeners local to its player.
// Pointer and keyboard events still reach the shared camera, controls and raycaster.
// Both canvases have the same CSS bounds, including after a phone rotates.
function startPlayer(surface: HTMLCanvasElement, stream: TownStream, onPlayer: (state: PlayerStatus) => void) {
  const frame = document.createElement("iframe");
  frame.title = "Wonderland+ Unity WebGL";
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:absolute;inset:0;border:0;width:100%;height:100%;pointer-events:none;opacity:0";
  let stopped = false, announced = false, instance: Instance | undefined;
  const timeout = window.setTimeout(() => bridge.fail("The player did not draw its first frame."), 120_000);

  function dispose() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timeout);
    bridge.packets.length = 0;
    frame.onload = null;
    if (instance) void instance.Quit().catch(() => {});
    frame.remove();
  }
  const bridge: Bridge = {
    packets: [],
    ready() {
      if (stopped || announced) return;
      clearTimeout(timeout);
      announced = true;
      frame.style.opacity = "1";
      onPlayer("unity");
    },
    fail(message) {
      if (stopped) return;
      console.warn("Wonderland+ Unity player failed.", message);
      dispose();
      onPlayer("failed");
    },
  };

  frame.onload = () => {
    frame.onload = null;
    const win = frame.contentWindow as PlayerWindow;
    const doc = win.document;
    const canvas = doc.querySelector("canvas")!;
    win.wonderlandPlus = bridge;
    const script = doc.createElement("script");
    // The iframe's document URL is about:srcdoc. Unity also resolves its
    // empty StreamingAssets directory, so give the loader absolute URLs.
    const absolute = (url: string) => new URL(url, location.origin).href;
    script.src = absolute(FILES.loader);
    script.onerror = () => bridge.fail("Unity loader unavailable.");
    script.onload = async () => {
      if (stopped) return;
      try {
        if (!win.createUnityInstance) throw Error("Unity loader unavailable.");
        canvas.addEventListener("webglcontextlost", () => bridge.fail("Unity lost its WebGL context."));
        instance = await win.createUnityInstance(canvas, {
          dataUrl: absolute(FILES.dataUrl),
          frameworkUrl: absolute(FILES.frameworkUrl),
          codeUrl: absolute(FILES.codeUrl),
          streamingAssetsUrl: absolute("/wonderland-plus/StreamingAssets"),
          companyName: "Jayverse", productName: "WonderlandPlus", productVersion: "1",
          devicePixelRatio: Math.min(window.devicePixelRatio, 1.5),
          showBanner(message: string, type: string) {
            if (type === "error") bridge.fail(message);
          },
          errorHandler(message: string) {
            bridge.fail(message);
            return true; // TownLazy offers a retry instead of a blocking alert.
          },
        });
        if (stopped) await instance.Quit();
      } catch (error) { bridge.fail(String(error)); }
    };
    doc.head.appendChild(script);
  };
  // Emscripten uses the canvas ID as a CSS selector for input callbacks.
  frame.srcdoc = '<!doctype html><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas id="unity-canvas"></canvas>';
  surface.parentElement!.appendChild(frame);
  return {
    dispose,
    draw(scene: Scene, camera: Camera) {
      if (stopped || !instance) return;
      // Never enqueue a second frame behind an unfinished one. A slow upload
      // skips intermediate poses and keeps the most recent simulation state.
      if (!bridge.packets.length) {
        try { bridge.packets = stream.frame(scene, camera); }
        catch (error) { bridge.fail(String(error)); }
      }
    },
  };
}

export function UnityView({ sceneReady, onPlayer }: { sceneReady: boolean; onPlayer: (state: PlayerStatus) => void }) {
  const surface = useThree((state) => state.gl.domElement);
  const player = useRef<ReturnType<typeof startPlayer>>();
  useEffect(() => {
    let mounted = true;
    import("./export").then(({ TownStream }) => {
      if (mounted) player.current = startPlayer(surface, new TownStream(), onPlayer);
    }).catch(() => { if (mounted) onPlayer("failed"); });
    return () => {
      mounted = false;
      player.current?.dispose();
      player.current = undefined;
    };
  }, [onPlayer, surface]);

  // Own the draw loop from the very first frame. R3F still updates the
  // simulation and hit targets, but only Unity renders on Wonderland+.
  useFrame(({ scene, camera }) => {
    if (sceneReady) player.current?.draw(scene, camera);
  }, 1);
  return null;
}
