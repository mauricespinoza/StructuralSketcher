// Modelos cinemáticos: leyes físicas, relaciones publicadas y robustez.
import { loadSW } from "./load.mjs";

const SW = loadSW(["js/geom.js", "js/geom_polygons.js", "js/topology.js", "js/restore.js", "js/forward.js"]);
const F = SW.forward, D = Math.PI / 180;
let fails = 0;
const ok = (name, cond, extra = "") => {
  if (cond) console.log("  ok   " + name);
  else { fails++; console.log("  FAIL " + name + " " + extra); }
};
const base = o => Object.assign({ method: "fpf", s0: 4000, zd: -5000, verg: 1, theta: 25, H: 0, L0: 1000,
  phi: 60, ps: 1.5, conc: 1, sym: 0.5, psi: 0, alpha: 0, slip: 1500, steps: 60, faultSrc: "param",
  faultLine: [], top: 3000, x0: -16000, x1: 16000 }, o);
const len = a => a.reduce((L, q, i) => i ? L + Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) : 0, 0);
const area = r => r.reduce((A, q, i) => i ? A + r[i - 1][0] * q[1] - q[0] * r[i - 1][1] : 0, 0) / 2;
const finite = a => a.every(q => isFinite(q[0]) && isFinite(q[1]));
const bed = (z, a = -12000, b = 20000, n = 641) => Array.from({ length: n }, (_, i) => [a + (b - a) * i / (n - 1), z]);
const line = l => ({ faultSrc: "line", faultLine: l });
const listric = Array.from({ length: 16 }, (_, i) => [4000 + 3000 * Math.sin(i * 0.06), -5000 + 3000 * (1 - Math.cos(i * 0.06))]);

// anillos de 60 m con los lados densos; los que corta una falla no cuentan
const h = 60, M = 12;
function ring(x, z) {
  const c = [[x, z], [x + h, z], [x + h, z + h], [x, z + h]], o = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i < M; i++)
    o.push([0, 1].map(j => c[k][j] + (c[(k + 1) % 4][j] - c[k][j]) * i / M));
  o.push([x, z]);
  return o;
}
const rings = [];
for (let x = -6000; x < 14000; x += 1130) for (let z = -6500; z < 2500; z += 790) rings.push(ring(x, z));
function worst(move) {
  const q = move(rings.flat());
  if (!finite(q)) return NaN;
  const e = [];
  rings.forEach((r, i) => {
    const a = q.slice(i * r.length, (i + 1) * r.length);
    if (a.some((v, k) => k && Math.hypot(v[0] - a[k - 1][0], v[1] - a[k - 1][1]) > h / 2)) return;
    e.push(Math.abs(area(a) / (h * h) - 1));
  });
  return e.filter(x => x > 0.05).length / e.length;
}

// -- relaciones publicadas ------------------------------------------------------
for (const [th, g] of [[10, 84.8], [20, 78.4], [30, 60]])
  ok("Suppe 1983: γ a " + th + "°", Math.abs(F.suppeGamma(th * D) / D - g) < 0.1);
for (const th of [10, 20, 30, 45, 55]) {
  const g = F.setup(base({ method: "fpfold", theta: th })), f = g.tl.legs[0].fd, t = th * D, c = Math.cos(f.gst);
  ok("Suppe y Medwedeff 1990 a " + th + "°",
    Math.abs((1 + 2 * c * c) / Math.sin(2 * f.gst) - (2 - Math.cos(t)) / Math.sin(t)) < 1e-9 &&
    Math.abs(f.ps - 1 / (1 - Math.sin(t) / Math.sin(2 * f.gst))) < 1e-9);
}

// -- los pliegues de Suppe conservan el largo de las capas ----------------------
for (const [method, th] of [["fbf", 15], ["fbf", 28], ["fpfold", 12], ["fpfold", 30], ["fpfold", 45]])
  for (const z of [-2500, 0]) {
    const p = base({ method, theta: th, H: 2000, L0: 0, slip: 3000, steps: 300 });
    const r = F.run(p, { a: bed(z) });
    const pcs = F.splitAtFault(r.outputs.a, r.fault);
    if (pcs.length > 1) continue;
    const d = len(r.outputs.a) - 32000;
    ok(method + " " + th + "° z " + z + ": largo de capa", Math.abs(d) < 60, d.toFixed(0) + " m");
  }

// -- área -----------------------------------------------------------------------
const cases = {
  "flujo paralelo lístrico": base(line(listric)),
  "flujo paralelo rampa-plano": base({ H: 2000 }),
  "propagación 30°": base({ method: "fpfold", theta: 30 }),
  "propagación en dos tramos": base(Object.assign({ method: "fpfold", L0: 2000 }, line([[4000, -5000], [8000, -4000], [12000, -1000]]))),
  "trishear simétrico": base({ method: "trishear", theta: 30, slip: 3000 }),
  "trishear asimétrico concentrado": base({ method: "trishear", theta: 30, phi: 100, sym: 0.3, conc: 2 }),
  "trishear con abanico ancho": base({ method: "trishear", theta: 30, psi: 170 }),
  "trishear muy ancho": base({ method: "trishear", theta: 20, phi: 120, sym: 0.95 }),
  "trishear lístrico con abanico": base(Object.assign({ method: "trishear", psi: 60, L0: 1500 }, line(listric))),
  "trishear con cizalla": base({ method: "trishear", theta: 30, triHW: "shear", alpha: -20 }),
  "cizalla inclinada normal": base(Object.assign({ method: "shear", alpha: 20, slip: -1500 }, line(listric))),
};
for (const [n, p] of Object.entries(cases)) {
  const m = F.prepare(p);
  const w = m.ok ? worst(q => m.move(q, 0, p.slip, p.steps)) : NaN;
  ok("área: " + n, w < 0.03, m.error || (w * 100).toFixed(1) + " % de celdas");
}
for (const [n, p, w] of [["rampa", base({}), { d: 3000, beta: 35, beyond: 0.3 }],
                         ["madre lístrica", base(line(listric)), { d: 2500, beta: 40, beyond: 0 }]]) {
  const W = F.wedge(p, w, 32000);
  ok("área: cuña, " + n, worst(q => W.move(q, 0, 1500, 10)) < 0.03);
  // el retro es material: la roca a 5 m de él sigue a unos 5 m y a su lado
  const b = W.bt(0), A = b[0], B = b[1], L = len([A, B]);
  const nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L;
  const X = [0.2, 0.5, 0.8].map(f => [A[0] + f * (B[0] - A[0]), A[1] + f * (B[1] - A[1])]);
  const q = W.move(X.flatMap(x => [[x[0] + 5 * nx, x[1] + 5 * nz], [x[0] - 5 * nx, x[1] - 5 * nz]]), 0, 1500, 10);
  const e = W.bt(1500), d = v => SW.geom.nearestPointOnPolyline(e, v)[3];
  ok("retro material: " + n, q.every(v => d(v) > 2 && d(v) < 12), q.map(v => d(v).toFixed(1)).join(" "));
}

// -- ida y vuelta ---------------------------------------------------------------
{
  const S = SW.restore.flowStrips([[-30000, -5000]].concat(listric, [[30000, 30000]]));
  let e = 0;
  for (let i = 0; i < 3000; i++) {
    const p = [(i * 37) % 16000 - 5000, (i * 91) % 9000 - 4900];
    if (!S.locate(p)) continue;
    const q = S.walk(S.walk(p, 1200), -1200);
    e = Math.max(e, Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  ok("flujo paralelo reversible", e < 1e-3, e);
  const f = listric.map(q => q.slice()), pts = bed(-1000, -3000, 5000, 60);
  const a = SW.restore.faultParallelFlow(f, pts, 900).points, b = SW.restore.faultParallelFlow(f, a, -900).points;
  ok("restauración reversible", b.every((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]) < 1e-3));
}

// -- cortes ----------------------------------------------------------------------
ok("una capa con un vértice justo sobre la falla se corta",
  F.cutPieces([[-10, 0], [0, 0], [10, 0], [20, 0], [30, 0]], [[0, -10], [20, 10]], 0.1).length === 2 &&
  F.splitAtFault([[-10, 0], [0, 0], [10, 0], [20, 0], [30, 0]], [[0, -10], [20, 10]]).length === 2);

// -- nada se cae: geometrías y parámetros extremos -------------------------------
{
  const faults = { param: null, listric, una: [[1, 1]], repetida: [[1, 1], [1, 1]], nula: [[0, NaN], [5, 5]],
    vertical: [[4000, -5000], [4000, -1000]], volcada: [[4000, -5000], [7000, -3500], [6500, -1000]],
    horizontal: [[4000, -5000], [9000, -5000]], zigzag: [[4000, -5000], [5000, -3000], [5500, -3800], [8000, -2000]] };
  const bad = [];
  let n = 0;
  for (const method of ["fpf", "fbf", "fpfold", "trishear", "shear"])
    for (const [fn, fl] of Object.entries(faults))
      for (const theta of fl ? [25] : [0, 1, 30, 60, 88.9, NaN])
        for (const slip of [0, 2500, -2500])
          for (const x of [{}, { psi: 170, phi: 169, sym: 0.95 }, { L0: 0, alpha: 88, triHW: "shear" },
                           { L0: 1e6, ps: 0 }, { wedge: { d: 1000, beta: 35, beyond: 0.5 } }, { growth: true }]) {
            const p = base(Object.assign({ method, theta, slip, H: 2000 }, fl ? line(fl) : {}, x));
            const tag = [method, fn, theta, slip, JSON.stringify(x)].join(" ");
            n++;
            try {
              const r = F.simulate({ main: p, splays: [], sets: { l0: bed(-3500, -6000, 14000, 41), m0: ring(6000, -2000) },
                surfaceKeys: () => true, S: slip, n: 3, increments: 5, wedge: p.wedge || null,
                growth: x.growth ? { datum: 100, rise: 50, s0: -6000, s1: 14000, spacing: 200 } : null });
              if (!r.ok) { if (!r.error) bad.push(tag + " sin mensaje"); continue; }
              for (const f of r.frames)
                if (!Object.values(f.sets).every(finite) || !f.faults.every(finite) ||
                    !f.axActive.concat(f.axInactive).every(a => finite(a.pts))) { bad.push(tag + " NaN"); break; }
            } catch (e) { bad.push(tag + " " + e.message); }
          }
  ok(n + " configuraciones extremas sin caídas ni NaN", bad.length === 0, bad.length + ": " + bad.slice(0, 4).join(" | "));
}

if (fails) process.exit(1);
console.log("Todo en orden");
