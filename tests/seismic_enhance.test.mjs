// Pruebas del módulo js/seismic/enhance.js y del lector/escritor SEG-Y.
// node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSW } from "./load.mjs";

const SW = loadSW();
const S = SW.seis;
const syn = S.synthetic();

function sec(data, nt, ns, dt = 0.004) {
  return { data: Float32Array.from(data), nt, ns, dt, t0: 0, domain: "time", kind: "amplitude" };
}
const plain = o => JSON.parse(JSON.stringify(o));   // objetos de otro reino
const rms = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
function corr(a, b) {
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
  return ab / Math.sqrt(aa * bb);
}

test("FFT round trip and known spectrum", () => {
  const n = 64, re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = Math.cos(2 * Math.PI * 5 * i / n);
  const r0 = Float64Array.from(re);
  S.fft(re, im, false);
  assert.ok(Math.abs(re[5] - n / 2) < 1e-9 && Math.abs(re[n - 5] - n / 2) < 1e-9);
  assert.ok(Math.abs(re[4]) < 1e-9);
  S.fft(re, im, true);
  for (let i = 0; i < n; i++) assert.ok(Math.abs(re[i] - r0[i]) < 1e-12 && Math.abs(im[i]) < 1e-12);
});

test("every operation preserves dimensions and leaves its input untouched", () => {
  const src = syn.noisy, copy = Float32Array.from(src.data);
  for (const op of Object.keys(S.OPS)) {
    const out = S.applyChain(src, [{ op }]);
    assert.equal(out.nt, src.nt, op);
    if (op !== "depth") assert.equal(out.ns, src.ns, op);      // la profundidad remuestrea
    else assert.equal(out.data.length, out.nt * out.ns, op);
    if (op !== "depth") assert.equal(out.data.length, src.data.length, op);
    assert.ok(out.data.every(Number.isFinite), op + " finite");
    assert.notEqual(out.data, src.data, op + " returns a new array");
  }
  assert.deepEqual(src.data, copy);
});

test("polarity flips the sign", () => {
  const out = S.polarity(sec([1, -2, 3, 0], 1, 4));
  assert.deepEqual(Array.from(out.data), [-1, 2, -3, -0]);
});

test("AGC equalizes RMS in its window", () => {
  const ns = 1000, d = new Float32Array(ns);
  for (let j = 0; j < ns; j++) d[j] = Math.sin(j * 0.7) * (j < 500 ? 0.01 : 100);
  const out = S.agc(sec(d, 1, ns), { window_ms: 200 });
  const early = rms(out.data.slice(100, 400)), late = rms(out.data.slice(600, 900));
  assert.ok(Math.abs(early - 1) < 0.05 && Math.abs(late - 1) < 0.05, early + " " + late);
});

test("t^n gain and trace normalization", () => {
  const out = S.tpow(sec([1, 1, 1], 1, 3, 0.5), { power: 2 });
  assert.deepEqual(Array.from(out.data), [0.0625, 0.25, 1]);   // t = dt/2, 0.5, 1
  const n = S.traceNorm(sec([0, 3, -4, 0, 0, 0], 2, 3), { mode: "max" });
  assert.deepEqual(Array.from(n.data), [0, 0.75, -1, 0, 0, 0]);
  const r = S.traceNorm(sec([3, -3, 3, -3], 1, 4), { mode: "rms" });
  assert.deepEqual(Array.from(r.data), [1, -1, 1, -1]);
});

test("bandpass is zero phase (symmetric pulse keeps its peak and symmetry)", () => {
  const ns = 501, dt = 0.004, d = new Float32Array(ns);
  for (let j = 0; j < ns; j++) d[j] = S.ricker((j - 250) * dt, 30);
  const out = S.bandpass(sec(d, 1, ns, dt), { f_low: 10, f_high: 40, order: 4 }).data;
  let k = 0;
  for (let j = 0; j < ns; j++) if (out[j] > out[k]) k = j;
  assert.equal(k, 250);
  for (let i = 1; i < 60; i++) assert.ok(Math.abs(out[250 - i] - out[250 + i]) < 1e-6 * Math.abs(out[250]) + 1e-9);
  // y la correlación cruzada con la entrada tiene su máximo en desfase 0
  let best = -Infinity, lag0 = null;
  for (let L = -10; L <= 10; L++) {
    let c = 0;
    for (let j = 20; j < ns - 20; j++) c += d[j] * out[j + L];
    if (c > best) { best = c; lag0 = L; }
  }
  assert.equal(lag0, 0);
});

test("bandpass passes in-band and rejects out-of-band sinusoids", () => {
  const ns = 1000, dt = 0.002, mk = f => {
    const d = new Float32Array(ns);
    for (let j = 0; j < ns; j++) d[j] = Math.sin(2 * Math.PI * f * j * dt);
    return d;
  };
  const p = { f_low: 10, f_high: 50, order: 4 };
  const mid = a => rms(a.slice(200, 800));
  assert.ok(mid(S.bandpass(sec(mk(25), 1, ns, dt), p).data) / mid(mk(25)) > 0.95);
  assert.ok(mid(S.bandpass(sec(mk(3), 1, ns, dt), p).data) / mid(mk(3)) < 0.01);
  assert.ok(mid(S.bandpass(sec(mk(150), 1, ns, dt), p).data) / mid(mk(150)) < 0.01);
  // esquina: |H|² = 0.5 en f_low (−6 dB de amplitud tras ida y vuelta)
  assert.ok(Math.abs(S.bandpassResponse(10, 10, 50, 4, 250) - 0.5) < 0.01);
  assert.throws(() => S.bandpass(sec(mk(25), 1, ns, dt), { f_low: 40, f_high: 20 }));
});

test("bandpass improves SNR of the synthetic (noise outside the wavelet band)", () => {
  const out = S.bandpass(syn.noisy, { f_low: 8, f_high: 50, order: 4 });
  assert.ok(corr(out.data, syn.clean.data) > corr(syn.noisy.data, syn.clean.data));
});

test("mean spectrum peaks near the synthetic wavelet frequency", () => {
  const sp = S.meanSpectrum(syn.clean);
  let k = 0;
  for (let i = 0; i < sp.amp.length; i++) if (sp.amp[i] > sp.amp[k]) k = i;
  assert.ok(sp.freq[k] > 15 && sp.freq[k] < 35, "peak " + sp.freq[k]);
  assert.ok(Math.abs(sp.freq[sp.freq.length - 1] - 125) < 1e-9);
});

test("complex-trace attributes of a cosine", () => {
  const ns = 1000, dt = 0.002, f = 20, d = new Float32Array(ns);
  for (let j = 0; j < ns; j++) d[j] = 3 * Math.cos(2 * Math.PI * f * j * dt);
  const s = sec(d, 1, ns, dt);
  const env = S.envelope(s).data, ph = S.instPhase(s).data, fr = S.instFreq(s, { smooth_ms: 0 }).data;
  for (let j = 100; j < 900; j++) {
    assert.ok(Math.abs(env[j] - 3) < 0.03, "env " + env[j]);
    assert.ok(Math.abs(fr[j] - f) < 0.2, "freq " + fr[j]);
    const want = ((2 * Math.PI * f * j * dt) * 180 / Math.PI + 180) % 360 - 180;
    let dph = Math.abs(ph[j] - want); dph = Math.min(dph, 360 - dph);
    assert.ok(dph < 1, "phase " + ph[j] + " vs " + want);
  }
  assert.equal(S.envelope(s).kind, "envelope");
});

test("cosine of instantaneous phase stays in [-1, 1]", () => {
  const c = S.cosPhase(syn.noisy);
  let lo = Infinity, hi = -Infinity;
  for (const v of c.data) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  assert.ok(lo >= -1 && hi <= 1 && hi > 0.99 && lo < -0.99, lo + " " + hi);
  const z = S.cosPhase(sec(new Float32Array(50), 1, 50));
  assert.ok(z.data.every(v => v === 0));
});

test("chain normalization: defaults, clamping, unknown steps, disabled steps", () => {
  const c = S.normalizeChain([{ op: "agc", params: { window_ms: -5 } }, { op: "bandpass" }]);
  assert.equal(c[0].params.window_ms, 4);
  assert.deepEqual(plain(c[1].params), { f_low: 8, f_high: 60, order: 4 });
  assert.throws(() => S.normalizeChain([{ op: "nope" }]), /unknown operation/);
  const s = sec([1, 2], 1, 2);
  assert.deepEqual(Array.from(S.applyChain(s, [{ op: "polarity", on: false }]).data), [1, 2]);
  const steps = [];
  S.applyChain(syn.noisy, [{ op: "agc" }, { op: "cosphase" }], (i, n, l) => steps.push([i, n]));
  assert.deepEqual(steps, [[0, 2], [1, 2], [2, 2]]);
});

test("display range and palette index", () => {
  const r = S.displayRange(syn.noisy, 98);
  assert.ok(r.hi > 0 && Math.abs(r.lo + r.hi) < 1e-12);
  assert.deepEqual(plain(S.displayRange({ ...syn.noisy, kind: "phase" }, 98)), { lo: -180, hi: 180 });
  const idx = S.toIndex(sec([-1, 0, 1, 5], 2, 2), -1, 1, 1, false);
  // filas de imagen: [muestra 0: traza 0, traza 1], [muestra 1: …]
  assert.deepEqual(Array.from(idx), [0, 255, 127, 255]);
});

test("synthetic: geometry, faults, reproducible", () => {
  const a = S.synthetic(), b = S.synthetic();
  assert.equal(a.noisy.nt, 300); assert.equal(a.noisy.ns, 751);
  assert.deepEqual(a.noisy.data, b.noisy.data);
  assert.deepEqual(plain(a.faults.map(f => f.type)), ["normal", "reverse"]);
  const sn = rms(a.clean.data) / rms(a.random.data);
  assert.ok(Math.abs(sn - 2) < 0.1);
});

/* -- SEG-Y ------------------------------------------------------------- */

function synthFile(format = 5) {
  const nt = syn.noisy.nt, coords = [], src = [];
  for (let i = 0; i < nt; i++) {
    coords.push(350000 + i * 20, 7400000 + i * 15);       // 25 m entre trazas
    src.push(350000 + i * 20 + 5, 7400000 + i * 15 - 5);
  }
  const buf = SW.segy.build({ data: syn.noisy.data, nt, ns: syn.noisy.ns, dt: 0.004,
    format, text: "SYNTHETIC LINE: FOLDED LAYERS, NORMAL + REVERSE FAULT\nCDP X 181 Y 185 SCALAR -100",
    coords, srcCoords: src, scalar: -100, cdp0: 1001 });
  return new Blob([buf]);
}

test("SEG-Y read of the synthetic: QC fields and EBCDIC header", async () => {
  const d = await SW.segy.read(synthFile());
  assert.equal(d.n_traces, 300); assert.equal(d.n_samples, 751);
  assert.equal(d.dt_ms, 4); assert.equal(d.sample_format, 5);
  assert.match(d.text_lines[0], /^C 1 SYNTHETIC LINE: FOLDED LAYERS, NORMAL \+ REVERSE FAULT/);
  assert.equal(d.text_lines.length, 40);
  assert.deepEqual([d.cdp_range.first, d.cdp_range.last], [1001, 1300]);
  assert.ok(Math.abs(d.spacing - 25) < 1e-6);
  assert.equal(d.coords[0], 350000); assert.equal(d.coords[1], 7400000);
  assert.deepEqual(d.amplitude, syn.noisy.data);
  // bytes de coordenadas redefinidos: fuente 73/77
  SW.segy.setCoordBytes(d, { x: 73, y: 77, scalar: 71 });
  assert.equal(d.coords[0], 350005); assert.equal(d.coords[1], 7399995);
  assert.throws(() => SW.segy.setCoordBytes(d, { x: 239, y: 77, scalar: 71 }));
});

test("SEG-Y round trip: read → process → write → read keeps headers intact", async () => {
  for (const fmt of [5, 1]) {
    const orig = await SW.segy.read(synthFile(fmt));
    const proc = S.applyChain({ data: orig.amplitude, nt: orig.n_traces, ns: orig.n_samples,
      dt: orig.dt_ms / 1000, t0: 0, domain: "time", kind: "amplitude" },
      [{ op: "agc" }, { op: "bandpass" }]);
    const back = await SW.segy.read(new Blob([SW.segy.write(orig, proc)]));
    assert.deepEqual(back.text_raw, orig.text_raw);
    assert.deepEqual(back.bin_raw, orig.bin_raw);
    assert.deepEqual(back.trace_headers, orig.trace_headers);
    assert.equal(back.sample_format, fmt);
    for (let i = 0; i < proc.data.length; i++) {
      const tol = fmt === 5 ? 0 : 1e-6 * Math.abs(proc.data[i]) + 1e-30;
      assert.ok(Math.abs(back.amplitude[i] - proc.data[i]) <= tol, "sample " + i);
    }
  }
});

test("IBM float conversion", () => {
  for (const v of [0, 1, -1, 0.15625, 118.625, -118.625, 3.4e30, 1e-30, 123456.789]) {
    const back = SW.segy.ibmToFloat(SW.segy.floatToIbm(v));
    assert.ok(Math.abs(back - v) <= Math.abs(v) * 1e-6, v + " → " + back);
  }
  assert.equal(SW.segy.floatToIbm(118.625) >>> 0, 0x4276a000);   // ejemplo clásico
  assert.equal(SW.segy.floatToIbm(-118.625) >>> 0, 0xc276a000);
});

test("Hilbert pairs: odd trace count, no cross-talk between paired traces", () => {
  const ns = 600, dt = 0.002, amps = [1, 5, 0.2];
  const d = new Float32Array(3 * ns);
  amps.forEach((A, t) => {
    for (let j = 0; j < ns; j++) d[t * ns + j] = A * Math.sin(2 * Math.PI * (15 + 10 * t) * j * dt);
  });
  const env = S.envelope(sec(d, 3, ns, dt)).data;
  amps.forEach((A, t) => {
    // cada traza da lo mismo que procesada sola (sin diafonía del par)
    const solo = S.envelope(sec(d.slice(t * ns, (t + 1) * ns), 1, ns, dt)).data;
    for (let j = 0; j < ns; j++) assert.ok(Math.abs(env[t * ns + j] - solo[j]) <= 1e-5 * A, t + ":" + j);
    // y la envolvente de una sinusoide de 1.2 s se aleja < 4 % lejos de los bordes
    for (let j = 100; j < 500; j++) assert.ok(Math.abs(env[t * ns + j] - A) < 0.04 * A, t + ":" + j);
  });
});

/* -- Fase 2 ------------------------------------------------------------ */

const add = (a, b) => ({ ...a, data: a.data.map((v, i) => v + b.data[i]) });
const errRms = (out, ref) => rms(out.data.map((v, i) => v - ref.data[i]));
const cleanPlusRandom = add(syn.clean, syn.random);
const cleanPlusCoherent = add(syn.clean, syn.coherent);

function faultContrast(c) {
  const { nt, ns } = c;
  let fault = 0, nf = 0, far = 0, nfar = 0;
  for (let j = Math.round(0.4 / 0.004); j < Math.round(2.4 / 0.004); j++) {
    const t = j * 0.004;
    const xs = syn.faults.map(F => syn.faultTraceAt(F, t));
    for (let tr = 5; tr < nt - 5; tr++) {
      const d = Math.min(...xs.map(x => Math.abs(tr - x)));
      if (d <= 1.5) { fault += c.data[tr * ns + j]; nf++; }
      else if (d >= 20) { far += c.data[tr * ns + j]; nfar++; }
    }
  }
  return { fault: fault / nf, far: far / nfar };
}

test("coherence is in [0, 1] and low along the synthetic faults", () => {
  const p = { traces: 5, window_ms: 24, max_dip: 6 };
  const c = S.coherence(S.bandpass(syn.clean, { f_low: 8, f_high: 50 }), p);
  assert.equal(c.kind, "coherence");
  assert.ok(c.data.every(v => v >= 0 && v <= 1));
  const k = faultContrast(c);
  assert.ok(k.far > 0.95 && k.fault < 0.7 * k.far, JSON.stringify(k));
  // con ruido: tras pasabanda + f-k + FX-decon el fondo sube y la falla sigue baja
  const pre = S.applyChain(syn.noisy, [{ op: "bandpass", params: { f_low: 8, f_high: 50 } },
                                       { op: "fk" }, { op: "fxdecon" }]);
  const kn = faultContrast(S.coherence(pre, p));
  const raw = faultContrast(S.coherence(syn.noisy, p));
  assert.ok(kn.far > raw.far + 0.1 && kn.fault < 0.85 * kn.far, JSON.stringify({ kn, raw }));
});

test("FX-decon attenuates random noise (SNR improves)", () => {
  // en la banda de la señal (fuera de ella FX-decon no actúa: eso es del pasabanda)
  const bp = x => S.bandpass(x, { f_low: 8, f_high: 50 });
  const inp = bp(cleanPlusRandom), ref = bp(syn.clean);
  const out = S.fxdecon(inp, { win_ms: 500, win_traces: 30, filter_len: 4, f_low: 3, f_high: 80 });
  const before = errRms(inp, ref), after = errRms(out, ref);
  assert.ok(after < 0.6 * before, "error rms " + after.toFixed(4) + " vs " + before.toFixed(4));
  assert.ok(corr(out.data, ref.data) > corr(inp.data, ref.data));
});

test("FX-decon leaves a single dipping plane wave almost unchanged", () => {
  const nt = 60, ns = 400, dt = 0.004, d = new Float32Array(nt * ns);
  for (let t = 0; t < nt; t++) for (let j = 0; j < ns; j++)
    d[t * ns + j] = S.ricker((j - 100 - 1.7 * t) * dt, 25);
  const s = sec(d, nt, ns, dt), out = S.fxdecon(s, { win_traces: 20 });
  assert.ok(errRms(out, s) < 0.05 * rms(s.data), "rel err " + (errRms(out, s) / rms(s.data)));
});

test("f-k removes the dipping coherent noise and keeps the reflectors", () => {
  const out = S.fkDip(cleanPlusCoherent, { dip_min: 10, dip_max: 25, side: "positive", taper: 2 });
  const before = errRms(cleanPlusCoherent, syn.clean), after = errRms(out, syn.clean);
  assert.ok(after < 0.35 * before, "error " + after.toFixed(4) + " vs " + before.toFixed(4));
  assert.ok(corr(out.data, syn.clean.data) > 0.9);
  // el lado opuesto no la toca: comprueba la convención de signo
  const wrong = S.fkDip(cleanPlusCoherent, { dip_min: 10, dip_max: 25, side: "negative", taper: 2 });
  assert.ok(errRms(wrong, syn.clean) > 0.8 * before);
  assert.throws(() => S.fkDip(syn.clean, { dip_min: 20, dip_max: 10 }));
});

test("structure tensor recovers a known dip", () => {
  const nt = 80, ns = 400, dt = 0.004, p = 1.5, d = new Float32Array(nt * ns);
  for (let t = 0; t < nt; t++) for (let j = 0; j < ns; j++)
    d[t * ns + j] = Math.sin(2 * Math.PI * 25 * (j - p * t) * dt);
  const dip = S.localDip(sec(d, nt, ns, dt), { sigma_x: 3, sigma_t: 3 });
  const v = [];
  for (let t = 15; t < nt - 15; t++) for (let j = 60; j < ns - 100; j++) v.push(dip.data[t * ns + j]);
  v.sort((a, b) => a - b);
  const med = v[v.length >> 1];
  assert.ok(Math.abs(med - p * dt * 1000) < 0.05 * p * dt * 1000, "median dip " + med + " ms/trace");
  assert.equal(dip.kind, "dip");
});

test("structure-oriented filter improves SNR (median, mean, diffusion)", () => {
  const base = S.bandpass(cleanPlusRandom, { f_low: 8, f_high: 50 });
  const ref = S.bandpass(syn.clean, { f_low: 8, f_high: 50 });
  const before = errRms(base, ref);
  for (const mode of ["median", "mean", "diffusion"]) {
    const out = S.sof(base, { mode, half_width: 3, iterations: 1 });
    const after = errRms(out, ref);
    assert.ok(after < 0.65 * before, mode + ": " + after.toFixed(4) + " vs " + before.toFixed(4));
  }
  // preservar bordes: la media no borronea tanto los saltos de las fallas
  const near = o => {
    let e = 0, n = 0;
    for (let j = 100; j < 600; j++) {
      const xs = syn.faults.map(F => syn.faultTraceAt(F, j * 0.004));
      for (let tr = 0; tr < o.nt; tr++)
        if (Math.min(...xs.map(x => Math.abs(tr - x))) <= 3) {
          const d = o.data[tr * o.ns + j] - ref.data[tr * o.ns + j]; e += d * d; n++;
        }
    }
    return Math.sqrt(e / n);
  };
  const on = near(S.sof(base, { mode: "mean", edge_preserving: "on" }));
  const off = near(S.sof(base, { mode: "mean", edge_preserving: "off" }));
  assert.ok(on < 0.8 * off, "near-fault error " + on.toFixed(4) + " (on) vs " + off.toFixed(4) + " (off)");
});

test("time to depth: constant, linear and table models; Dix", () => {
  const ns = 501, dt = 0.004, d = new Float32Array(ns);
  d[250] = 1;                                         // t = 1.0 s
  const s = sec(d, 1, ns, dt);
  const peak = o => { let k = 0; for (let i = 0; i < o.ns; i++) if (o.data[i] > o.data[k]) k = i; return o.t0 + k * o.dt; };
  const c = S.timeToDepth(s, { model: "constant", velocity: 2000 });
  assert.equal(c.domain, "depth"); assert.equal(c.dt, 4);
  assert.ok(Math.abs(peak(c) - 1000) <= 4, "constant " + peak(c));
  // v(t) = 1500 + 1000 t: z(1 s) = ∫0^1 (1500 + 1000 t)/2 dt = 1000 m
  const l = S.timeToDepth(s, { model: "linear", v0: 1500, k: 1000 });
  assert.ok(Math.abs(peak(l) - 1000) <= l.dt, "linear " + peak(l));
  // tabla de intervalo: 2000 m/s hasta 0.5 s, 3000 después → 500 + 750 = 1250 m
  const tb = S.timeToDepth(s, { model: "table", table: "500 2000\n2000 3000" });
  assert.ok(Math.abs(peak(tb) - 1250) <= tb.dt, "table " + peak(tb));
  // las mismas capas dadas como RMS → Dix devuelve 2000 y 3000
  const vr = Math.sqrt((2000 * 2000 * 0.5 + 3000 * 3000 * 0.5) / 1.0);
  const iv = S.dix([[0.5, 2000], [1.0, vr]]);
  assert.ok(Math.abs(iv[1][1] - 3000) < 1e-6);
  const tr = S.timeToDepth(s, { model: "table", table_kind: "rms", table: "500 2000; 1000 " + vr });
  assert.ok(Math.abs(peak(tr) - 1250) <= tr.dt, "rms table " + peak(tr));
  assert.throws(() => S.dix([[0.5, 3000], [1.0, 2000]]), /negative/);
  assert.throws(() => S.parseVelTable("500 abc"), /cannot read/);
  assert.throws(() => S.bandpass(c, {}), /time section/);
});

test("slow steps report fractional progress", () => {
  const seen = [];
  S.applyChain(syn.noisy, [{ op: "coherence", params: { max_dip: 0 } }], (i, n) => seen.push(i));
  assert.equal(seen[0], 0); assert.equal(seen[seen.length - 1], 1);
});

test("every operation has a level and a reason; basic vs advanced split", () => {
  const adv = ["coherence", "fxdecon", "fk", "dip", "sof", "depth"];
  for (const [k, o] of Object.entries(S.OPS)) {
    assert.ok(o.level === "basic" || o.level === "advanced", k + " level " + o.level);
    assert.ok(typeof o.why === "string" && o.why.length > 10, k + " has no reason");
  }
  for (const k of adv) assert.equal(S.OPS[k] && S.OPS[k].level, "advanced", k);
  for (const k of ["polarity", "agc", "bandpass", "envelope", "cosphase"])
    assert.equal(S.OPS[k] && S.OPS[k].level, "basic", k);
});

test("methods text: order, basic and advanced sentences, only cited references", () => {
  assert.match(S.methodsText([]), /No processing/);
  const txt = S.methodsText([{ op: "agc" }, { op: "bandpass" }, { op: "fk" }, { op: "sof" },
                             { op: "coherence", on: false }], { line: "L1" });
  assert.match(txt, /SEG-Y line L1/);
  assert.match(txt, /Basic conditioning/);
  assert.match(txt, /Advanced steps/);
  assert.match(txt, /Embree/);                      // f-k
  assert.ok(!/Marfurt/.test(txt), "disabled coherence must not be cited");
  const refs = txt.split("\n\nReferences\n")[1].split("\n");
  for (const r of refs) assert.ok(Object.values(S.REFS).includes(r), "unknown reference " + r);
  assert.deepEqual(refs, refs.slice().sort());
  // sólo pasos básicos → sin frase de pasos avanzados
  assert.ok(!/Advanced steps/.test(S.methodsText([{ op: "agc" }])));
});

test("applyChain keepPrev returns the input of the last step, input untouched", () => {
  const copy = Float32Array.from(syn.clean.data);
  const out = S.applyChain(syn.clean, [{ op: "bandpass" }, { op: "envelope" }], null, { keepPrev: true });
  assert.equal(out.kind, "envelope");
  assert.ok(out.prev && out.prev.kind === "amplitude");
  assert.deepEqual(out.prev.data, S.applyChain(syn.clean, [{ op: "bandpass" }]).data);
  assert.deepEqual(syn.clean.data, copy);
  assert.equal(S.applyChain(syn.clean, [{ op: "bandpass" }]).prev, undefined);
});

test("SEG-Y export of a depth section: interval in m×1000, headers otherwise intact", async () => {
  const orig = await SW.segy.read(synthFile(1));
  const s = { data: orig.amplitude, nt: orig.n_traces, ns: orig.n_samples,
              dt: orig.dt_ms / 1000, t0: 0, domain: "time", kind: "amplitude" };
  const z = S.applyChain(s, [{ op: "depth", params: { model: "constant", velocity: 2500 } }]);
  assert.equal(z.domain, "depth");
  const back = await SW.segy.read(new Blob([SW.segy.write(orig, z)]));
  assert.equal(back.n_samples, z.ns);
  assert.ok(Math.abs(back.dt_ms - z.dt) < 1e-9, back.dt_ms + " vs " + z.dt);
  assert.deepEqual(back.text_raw, orig.text_raw);
  for (let t = 0; t < orig.n_traces; t += 37) {
    const a = orig.trace_headers.subarray(t * 240, (t + 1) * 240);
    const b = back.trace_headers.subarray(t * 240, (t + 1) * 240);
    for (let i = 0; i < 240; i++) if (i < 114 || i > 117) assert.equal(b[i], a[i], "trace " + t + " byte " + (i + 1));
  }
  assert.throws(() => SW.segy.write(orig, Object.assign({}, z, { nt: z.nt - 1 })), /traces/);
});

test("line orientation from header coordinates: West/South on the left", async () => {
  const mk = pts => ({ n_traces: pts.length, coords: Float64Array.from(pts.flat()) });
  const line = (x0, y0, x1, y1, n = 50) =>
    mk(Array.from({ length: n }, (_, i) => [x0 + (x1 - x0) * i / (n - 1), y0 + (y1 - y0) * i / (n - 1)]));
  const we = SW.segy.lineOrientation(line(0, 0, 1000, 100));
  assert.equal(we.flip, false); assert.equal(we.left, "West"); assert.equal(we.from, "W");
  const ew = SW.segy.lineOrientation(line(258979.5, 5979969.28, 243622, 5988698.88));   // ESTA4a006
  assert.equal(ew.flip, true); assert.equal(ew.from, "ESE"); assert.equal(ew.to, "WNW");
  assert.ok(Math.abs(ew.azimuth - 299.6) < 0.2);
  const ns = SW.segy.lineOrientation(line(0, 5000, 300, 0));
  assert.equal(ns.ew, false); assert.equal(ns.flip, true); assert.equal(ns.left, "South");
  assert.equal(SW.segy.lineOrientation(line(5, 5, 5, 5)), null);
  assert.equal(SW.segy.lineOrientation({ n_traces: 10, coords: null }), null);
  // una traza suelta con coordenada mala en un extremo no cambia el sentido
  const bad = line(0, 0, 1000, 0, 200); bad.coords[0] = 5e6;
  assert.equal(SW.segy.lineOrientation(bad).flip, false);
  // la sintética corre de W a E: no se invierte
  const d = await SW.segy.read(synthFile());
  assert.equal(SW.segy.lineOrientation(d).flip, false);
});
