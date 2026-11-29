import { Fluid } from "./fluid.js";
const f = new Fluid(256, 144, { iter: 20, box: true }); f.setObstacle("circle", 80, 64, 16);
let t0 = performance.now();
for (let n = 0; n < 400; n++) f.step();
const ms = (performance.now() - t0) / 400;
let bad = 0, mx = 0, solidV = 0, inside = 0, dyeSum = 0, wake = 0;
for (let k = 0; k < f.u.length; k++) { if (!Number.isFinite(f.u[k]) || !Number.isFinite(f.v[k])) bad++; mx = Math.max(mx, Math.abs(f.u[k]), Math.abs(f.v[k])); }
for (const k of f.solidList) { solidV = Math.max(solidV, Math.abs(f.u[k]), Math.abs(f.v[k]), f.d[k]); inside++; }
for (let k = 0; k < f.u.length; k++) dyeSum += f.d[k];
// wake: slower flow just behind the obstacle than the free stream above it
const W = f.W, behind = f.u[(80 + 22) + W * 64], free = f.u[(80 + 22) + W * 100];
console.log({ stepMs: +ms.toFixed(2), nonFinite: bad, maxSpeed: +mx.toFixed(3), insideSolid: inside, solidMaxValue: solidV, dyeSum: +dyeSum.toFixed(1), uBehindObstacle: +behind.toFixed(3), uFreeStream: +free.toFixed(3) });
