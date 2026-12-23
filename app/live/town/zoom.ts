import type { Camera } from "three";

// 마우스 휠로 앨리스에게 다가가고 물러난다 (jay, 2026-12-21: "zoom in out feature with mouse vertical scroll because I wan the alice look").
// 0 이 보통 화면, 1 이 얼굴과 어깨가 화면을 채우는 자리, FAR 가 가장 먼 자리. 거리와 방이 같이 쓴다.

export const FAR = -0.6;
const CLOSE = { back: 1.4, y: 2.36, tilt: 6 };

/** Put the camera on the `yaw` side of a spot, or as near to the visitor as `zoom` says. Every turn of the wheel makes her larger by the same share. */
export function aim(camera: Camera, eye: { x: number; z: number; y: number; back: number; tilt: number }, yaw: number, zoom: number, who: { x: number; z: number }) {
  let { x, z, y, back, tilt } = eye;
  if (zoom > 0) {
    const d = back * (CLOSE.back / back) ** zoom, t = (back - d) / (back - CLOSE.back);
    x += (who.x - x) * t; z += (who.z - z) * t; y += (CLOSE.y - y) * t; tilt += (CLOSE.tilt - tilt) * t; back = d;
  } else { back *= 1 - zoom * 0.9; y *= 1 - zoom * 0.9; }
  camera.position.set(x + Math.sin(yaw) * back, y, z + Math.cos(yaw) * back);
  camera.rotation.set((-tilt * Math.PI) / 180, yaw, 0, "YXZ");
}

/** Listen to the wheel over the game. The page below the game scrolls with the same wheel, so it takes over when the view is as far out as it
 *  goes and the wheel has rested, and it comes all the way back up before the wheel zooms again. Returns the way to stop listening. */
export function onWheel(el: HTMLElement, view: { current: { zoom: number } }) {
  let zoomedAt = 0, scrolledAt = 0;
  const wheel = (e: WheelEvent) => {
    if (e.target instanceof Element && e.target.closest("[data-scroll]")) return; // 글이 넘치는 판(안내판 글) 위에서는 그 판이 넘어간다
    const now = e.timeStamp, pinch = e.ctrlKey, d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1); // 터치패드로 벌리고 오므리면 ctrl 이 눌린 휠로 온다
    if (!d) return;
    if (!pinch && (window.scrollY > 0 || now - scrolledAt < 250)) { scrolledAt = now; if (window.scrollY <= 0) e.preventDefault(); return; }
    const v = view.current, to = Math.min(1, Math.max(FAR, v.zoom - d * (pinch ? 0.01 : 0.0015)));
    if (to === v.zoom && to === FAR && !pinch && now - zoomedAt > 300) { scrolledAt = now; return; } // 이제 페이지가 넘어간다
    e.preventDefault(); v.zoom = to; zoomedAt = now;
  };
  el.addEventListener("wheel", wheel, { passive: false });
  return () => el.removeEventListener("wheel", wheel);
}
