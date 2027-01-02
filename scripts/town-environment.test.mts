// Check the procedural building kits and the planted hillside without WebGL or the optional village pack.
//   npx tsx --test scripts/town-environment.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { DOORWAY, LIFT, VIEWS, hidden, liftAt, offEdge, toSantiago, viewAt, walkable } from "../app/live/town/ground.ts";
import { shopOf } from "../app/live/town/houses.ts";
import { PLACES, doorOf, eaves, frame, sill, type XZ } from "../app/live/town/places.ts";
import { hairRibbon } from "../app/live/town/ribbon.ts";
import { ModelPick, pickFirst } from "../app/live/town/model.tsx";

test("the upper-left model section shows the sole choice and lets visitors switch between two", () => {
  (globalThis as { React?: typeof React }).React = React;
  const claude = { id: "claude", label: "Claude Sonnet 5.5" } as const;
  const jayi = { id: "jayi", label: "jayi (qwen4:35b-a3b-nvfp4)" } as const;
  const offered = [jayi, claude];
  assert.equal(pickFirst(offered, "")[0], claude);
  assert.equal(pickFirst(offered, "auto")[0], claude);
  assert.equal(pickFirst(offered, "jayi")[0], jayi);
  assert.equal(pickFirst([jayi], "claude")[0], jayi);
  const props = { lang: "en" as const, onPick: () => {} };
  const single = renderToStaticMarkup(createElement(ModelPick, { ...props, now: claude.id, offered: [claude] }));
  assert.match(single, /Default model/);
  assert.match(single, /Sonnet 5.5/);
  assert.doesNotMatch(single, /<button/);
  const both = renderToStaticMarkup(createElement(ModelPick, { ...props, now: jayi.id, offered: [claude, jayi] }));
  assert.match(both, /aria-label="Claude Sonnet 5.5"/);
  assert.match(both, /aria-pressed="false">Sonnet 5.5/);
  assert.match(both, /aria-pressed="true">Qwen4/);
});

test("the ribbon fits the head and renders from both viewing directions in one mesh", () => {
  const ribbon = hairRibbon(), g = ribbon.geometry;
  g.computeBoundingBox();
  const b = g.boundingBox!;
  assert.ok(b.min.y > 0 && b.max.y < 0.36);
  assert.ok(b.min.x < -0.1 && b.max.x > 0.1);
  assert.equal(g.attributes.position.count, g.attributes.color.count);
  assert.equal(ribbon.material.side, THREE.DoubleSide);
  g.dispose();
  ribbon.material.dispose();
});

test("each glass roof spans its shop, with no gaps or overlapping bays at the eaves", () => {
  for (const shop of PLACES) {
    const { W, D } = frame(shop);
    const bays = shopOf(shop).filter((p) => p.p === "@dome" || (p.p === "@prism" && p.as?.flat === "pane"));
    bays.sort((a, b) => a.at![0] - b.at![0]);
    let edge = -W / 2;
    for (const { p, at, s } of bays) {
      assert.ok(at && Array.isArray(s) && s.every((v) => Number.isFinite(v) && v > 0), shop.key);
      const [x, y, z] = at, radius = p === "@dome" ? 1 : 0.5;
      assert.equal(y, eaves(shop), shop.key);
      assert.ok(Math.abs(x - s[0] * radius - edge) < 1e-6, `${shop.key} roof seam at ${edge}`);
      assert.ok(s[2] * radius >= D / 2 + Math.abs(z), `${shop.key} roof too short`);
      edge = x + s[0] * radius;
    }
    assert.ok(Math.abs(edge - W / 2) < 1e-6, `${shop.key} roof misses the right wall`);
  }
});

test("the awnings, glass panels and columns leave the walkable entrance clear", () => {
  for (const shop of PLACES) {
    // Both points lie on the shop's local +z axis. Leave room for the floor trim.
    const depth = ([x, z]: XZ) => Math.hypot(x - shop.at[0], z - shop.at[1]);
    const entrance = new THREE.Box3(new THREE.Vector3(-DOORWAY, 0.16, depth(sill(shop))), new THREE.Vector3(DOORWAY, 2.6, depth(doorOf(shop))));
    for (const { p, at, s, r = 0 } of shopOf(shop)) {
      if (p !== "@pane" && p !== "@box" && p !== "@roundBox" && p !== "@drum" && p !== "@canvas") continue;
      assert.ok(at && Array.isArray(s), shop.key);
      const angle = typeof r === "number" ? new THREE.Euler(0, r, 0) : new THREE.Euler(...r);
      const size = new THREE.Vector3(...s);
      if (p === "@pane") size.z = 0;
      if (p === "@drum") size.multiply(new THREE.Vector3(2, 1, 2));
      const center = p === "@canvas" ? new THREE.Vector3(0, -size.y / 2, size.z / 2) : new THREE.Vector3();
      const bounds = new THREE.Box3().setFromCenterAndSize(center, size)
        .applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(angle)).translate(new THREE.Vector3(...at));
      assert.ok(!entrance.intersectsBox(bounds), `${shop.key} entrance blocked by ${p} at ${at}`);
    }
  }
});

test("tree crowns stay clear of both sides of the lift at head height for the whole ride", () => {
  for (let i = 0; i <= 100; i++) {
    const { x, y, z } = liftAt(i / 100);
    for (const dx of [-LIFT.r, 0, LIFT.r]) {
      assert.ok(!hidden(x + dx, y + 2, z), `lift obstructed at ${i}% and x=${x + dx}`);
    }
  }
});

test("the Santiago marker follows the painted trail from the lift to the cathedral view", () => {
  let [x, z] = VIEWS.find((v) => v.key === "camino")!.at;
  for (const [a, b] of toSantiago([x, z])) {
    for (let i = 1; i <= 10; i++) {
      const px = x + (a - x) * i / 10, pz = z + (b - z) * i / 10;
      assert.ok(walkable(px, pz) && offEdge(px, pz) <= 0, `off the trail at ${px}, ${pz}`);
    }
    [x, z] = [a, b];
  }
  assert.equal(viewAt(x, z)?.key, "santiago");
});
