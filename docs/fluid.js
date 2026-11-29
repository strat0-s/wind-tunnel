// Jos Stam's stable fluids on a rectangular grid. Diffuse, project, advect, project, then the dye.
// Wind tunnel boundaries: inflow on the left, open outflow on the right, free-slip top and bottom,
// and a solid obstacle (its cells are forced to zero velocity and zero dye every time the boundary step runs).
export class Fluid {
  constructor(nx, ny, o = {}) {
    this.nx = nx; this.ny = ny; this.W = nx + 2;
    this.dt = o.dt ?? 0.1; this.iter = o.iter ?? 20; this.visc = o.visc ?? 0; this.diff = o.diff ?? 0;
    this.wind = o.wind ?? 0.1; this.windOn = true; this.box = o.box ?? true; this.t = 0;   // box: closed on all sides like the Processing sketch
    const S = this.W * (ny + 2), f = () => new Float32Array(S);
    this.u = f(); this.v = f(); this.u0 = f(); this.v0 = f();
    this.d = f(); this.d0 = f();                      // dye density, one number per cell like the Processing sketch
    this.solid = new Uint8Array(S); this.solidList = [];
  }
  clear() { for (const a of [this.u, this.v, this.u0, this.v0, this.d, this.d0]) a.fill(0); }
  setObstacle(shape, cx, cy, r) {
    const { nx, ny, W } = this; this.solid.fill(0); this.solidList.length = 0;
    for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
      const inside = shape === "square" ? Math.abs(i - cx) <= r && Math.abs(j - cy) <= r : (i - cx) ** 2 + (j - cy) ** 2 <= r * r;
      if (inside) { const k = i + W * j; this.solid[k] = 1; this.solidList.push(k); }
    }
  }
  // boundary step. b: 0 scalar, 1 horizontal velocity, 2 vertical velocity. kind 1 marks the pressure field.
  bnd(b, x, kind = 0) {
    const { nx, ny, W, solid, solidList } = this, inflow = this.windOn ? this.wind : 0;
    for (let j = 1; j <= ny; j++) {
      const L = W * j, R = nx + 1 + W * j;
      if (this.box) { x[L] = b === 1 ? -x[L + 1] : x[L + 1]; x[R] = b === 1 ? -x[R - 1] : x[R - 1]; }   // closed: walls reflect the normal velocity
      else { x[L] = b === 1 ? inflow : b === 2 ? 0 : x[L + 1]; x[R] = kind === 1 ? 0 : x[R - 1]; }          // open tunnel: wind in on the left, free outflow on the right
    }
    for (let i = 1; i <= nx; i++) {
      const B = i, T = i + W * (ny + 1);
      x[B] = b === 2 ? -x[B + W] : x[B + W]; x[T] = b === 2 ? -x[T - W] : x[T - W];
    }
    x[0] = 0.5 * (x[1] + x[W]); x[nx + 1] = 0.5 * (x[nx] + x[nx + 1 + W]);
    x[W * (ny + 1)] = 0.5 * (x[1 + W * (ny + 1)] + x[W * ny]); x[nx + 1 + W * (ny + 1)] = 0.5 * (x[nx + W * (ny + 1)] + x[nx + 1 + W * ny]);
    for (let n = 0; n < solidList.length; n++) {
      const k = solidList[n];
      if (kind === 1) { let s = 0, c = 0; for (const q of [k - 1, k + 1, k - W, k + W]) if (!solid[q]) { s += x[q]; c++; } x[k] = c ? s / c : 0; }
      else x[k] = 0;                                               // velocity and dye: nothing inside the obstacle
    }
  }
  solveLin(b, x, x0, a, c, kind) {
    const { nx, ny, W } = this, ic = 1 / c, n = a === 0 ? 1 : this.iter;
    for (let it = 0; it < n; it++) {
      for (let j = 1; j <= ny; j++) { let k = 1 + W * j; for (let i = 1; i <= nx; i++, k++) x[k] = (x0[k] + a * (x[k - 1] + x[k + 1] + x[k - W] + x[k + W])) * ic; }
      this.bnd(b, x, kind);
    }
  }
  diffuse(b, x, x0, d) { const a = this.dt * d * this.ny * this.ny; this.solveLin(b, x, x0, a, 1 + 4 * a, 0); }
  advect(b, d, d0, u, v) {
    const { nx, ny, W } = this, dt0 = this.dt * ny;
    for (let j = 1; j <= ny; j++) { let k = 1 + W * j; for (let i = 1; i <= nx; i++, k++) {
      let x = i - dt0 * u[k], y = j - dt0 * v[k];
      x = x < 0.5 ? 0.5 : x > nx + 0.5 ? nx + 0.5 : x; y = y < 0.5 ? 0.5 : y > ny + 0.5 ? ny + 0.5 : y;
      const i0 = x | 0, j0 = y | 0, s1 = x - i0, s0 = 1 - s1, t1 = y - j0, t0 = 1 - t1, q = i0 + W * j0;
      d[k] = s0 * (t0 * d0[q] + t1 * d0[q + W]) + s1 * (t0 * d0[q + 1] + t1 * d0[q + 1 + W]);
    } }
    this.bnd(b, d);
  }
  project(u, v, p, div) {
    const { nx, ny, W } = this, h = 1 / ny;
    for (let j = 1; j <= ny; j++) { let k = 1 + W * j; for (let i = 1; i <= nx; i++, k++) { div[k] = -0.5 * h * (u[k + 1] - u[k - 1] + v[k + W] - v[k - W]); p[k] = 0; } }
    this.bnd(0, div); this.bnd(0, p, 1); this.solveLin(0, p, div, 1, 4, 1);
    for (let j = 1; j <= ny; j++) { let k = 1 + W * j; for (let i = 1; i <= nx; i++, k++) { u[k] -= 0.5 * (p[k + 1] - p[k - 1]) / h; v[k] -= 0.5 * (p[k + W] - p[k - W]) / h; } }
    this.bnd(1, u); this.bnd(2, v);
  }
  addDensity(cx, cy, amt, r = 0) {
    const { W, nx, ny } = this;
    for (let j = Math.max(1, Math.floor(cy - r)); j <= Math.min(ny, Math.ceil(cy + r)); j++) for (let i = Math.max(1, Math.floor(cx - r)); i <= Math.min(nx, Math.ceil(cx + r)); i++) {
      const k = i + W * j; if (this.solid[k] || (i - cx) ** 2 + (j - cy) ** 2 > r * r + 0.01) continue;
      this.d[k] += amt;
    }
  }
  addVelocity(cx, cy, dx, dy, r) {
    const { W, nx, ny } = this;
    for (let j = Math.max(1, Math.floor(cy - r)); j <= Math.min(ny, Math.ceil(cy + r)); j++) for (let i = Math.max(1, Math.floor(cx - r)); i <= Math.min(nx, Math.ceil(cx + r)); i++) {
      const k = i + W * j; if (this.solid[k]) continue; const d2 = (i - cx) ** 2 + (j - cy) ** 2; if (d2 > r * r) continue;
      const w = 1 - d2 / (r * r); this.u[k] += dx * w; this.v[k] += dy * w;
    }
  }
  inflow() { // same source as the Processing sketch: a band across the middle third, columns 10 to 19, +10 density a frame
    if (!this.windOn) return;
    const { W, nx, ny } = this, band0 = Math.round(ny / 2 - 42), band1 = Math.round(ny / 2 + 43);
    if (!this.box) for (let j = 1; j <= ny; j++) for (let i = 1; i <= 3; i++) { this.u[i + W * j] = this.wind; this.v[i + W * j] = 0; }
    for (let j = band0; j < band1; j++) for (let i = 10; i < 20 && i <= nx; i++) { const k = i + W * j; this.u[k] = this.wind; this.v[k] = 0; this.d[k] += 10; }
  }
  step() {
    const { u, v, u0, v0 } = this; this.t += this.dt; this.inflow();
    this.diffuse(1, u0, u, this.visc); this.diffuse(2, v0, v, this.visc);
    this.project(u0, v0, u, v);
    this.advect(1, u, u0, u0, v0); this.advect(2, v, v0, u0, v0);
    this.project(u, v, u0, v0);
    if (this.diff > 0) this.diffuse(0, this.d0, this.d, this.diff); else this.d0.set(this.d);
    this.advect(0, this.d, this.d0, u, v);
  }
}
