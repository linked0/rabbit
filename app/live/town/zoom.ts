import type { Camera } from "three";

// 마우스 휠로 앨리스에게 다가가고 물러난다 (jay, 2026-12-21: "zoom in out feature with mouse vertical scroll because I wan the alice look").
// 0 이 보통 화면, 1 이 얼굴과 어깨가 화면을 채우는 자리, FAR 가 방에서 가장 먼 자리, FAR_OUT 이 광장에서 가장 먼 자리.
// 광장에서는 더 멀리 물러날 수 있다 (jay, 2026-12-23: "Let me zoom out farther with the mouse wheel"). FAR 보다 멀어지면 카메라가 뒤로 물러나는
// 것보다 더 빨리 올라가 지붕 너머로 내려다보고, 앨리스는 화면의 같은 자리에 남도록 고개를 숙인다. 구름(60m 위) 속으로는 들어가지 않게 CEIL 에서
// 멈춘다. 방은 벽이 있어 예전 FAR 까지만.

export const FAR = -0.6, FAR_OUT = -2;
const CEIL = 44;
const CLOSE = { back: 1.4, y: 2.36, tilt: 6 };

/** Put the camera on the `yaw` side of a spot on level ground (TownScene adds how high the ground is), or as near to the visitor as `zoom` says. Every turn of the wheel makes her larger by the same share. */
export function aim(camera: Camera, eye: { x: number; z: number; y: number; back: number; tilt: number }, yaw: number, zoom: number, who: { x: number; z: number }) {
  let { x, z, y, back, tilt } = eye;
  if (zoom > 0) {
    const d = back * (CLOSE.back / back) ** zoom, t = (back - d) / (back - CLOSE.back);
    x += (who.x - x) * t; z += (who.z - z) * t; y += (CLOSE.y - y) * t; tilt += (CLOSE.tilt - tilt) * t; back = d;
  } else {
    const near = Math.min(-zoom, -FAR), was = Math.atan2(y, back);
    back *= 1 + near * 0.9; y *= 1 + near * 0.9;
    const out = Math.max(0, Math.min(-zoom + FAR, (CEIL / y - 1) / 1.8));
    back *= 1 + out * 0.9; y *= 1 + out * 1.8;
    tilt += ((Math.atan2(y, back) - was) * 180) / Math.PI;
  }
  camera.position.set(x + Math.sin(yaw) * back, y, z + Math.cos(yaw) * back);
  camera.rotation.set((-tilt * Math.PI) / 180, yaw, 0, "YXZ");
}

/** Listen to the wheel over the game. Returns the way to stop listening. */
export function onWheel(el: HTMLElement, view: { current: { zoom: number; agora?: boolean } }, far: () => number) {
  const wheel = (e: WheelEvent) => {
    if (e.target instanceof Element && e.target.closest("[data-scroll]")) return; // 글이 넘치는 판(카페 메뉴) 위에서는 그 판이 넘어간다
    const pinch = e.ctrlKey, d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1); // 터치패드로 벌리고 오므리면 ctrl 이 눌린 휠로 온다
    e.preventDefault();
    if (view.current.agora) return; // 아고라에 앉아 있는 동안에는 휠이 아무것도 하지 않는다
    const v = view.current; v.zoom = Math.min(1, Math.max(far(), v.zoom - d * (pinch ? 0.01 : 0.0015)));
  };
  el.addEventListener("wheel", wheel, { passive: false });
  return () => el.removeEventListener("wheel", wheel);
}
