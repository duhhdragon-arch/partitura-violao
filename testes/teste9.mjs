// Núcleo sem tela (30/11/2026): importa os módulos de js/ direto no Node, sem stubs de DOM.
// Uso: node testes/teste9.mjs
// Gera C–Am–F–G (96 bpm, 8 compassos) com notas de harmônicos simples, roda frames → analise e confere
// acordes, tom e andamento nos 5 timbres; confere também o YIN, o WAV e o atraso medido nos cliques (latConta).
import {SR, st} from '../js/estado.js';
import {frames, yin, wav, latConta, estica} from '../js/dsp.js';
import {analise} from '../js/analise.js';
import {chName, flatKey, SH} from '../js/harmonia.js';

let falhas = 0;
const ok = (c, txt) => { if (!c) falhas++; console.log(c ? 'ok   ' : 'FALHA', txt); };

// Acorde: tônica no grave + tríade, 4 harmônicos decaindo; ataque curto e decaimento (piano) ou sustentado (pad)
function musica(bpm, lento) {
  const AC = [[48, 52, 55, 60], [45, 48, 52, 57], [41, 45, 48, 53], [43, 47, 50, 55]]; // C Am F G
  const spb = 60 / bpm, bars = 8, x = new Float32Array(Math.ceil((bars * 4 * spb + 1) * SR));
  for (let b = 0; b < bars; b++) for (let k = 0; k < 4; k++) {
    const t0 = (b * 4 + k) * spb + 0.1, i0 = Math.round(t0 * SR), n = Math.round(spb * SR);
    for (const m of AC[b % 4]) {
      const f = 440 * 2 ** ((m - 69) / 12);
      for (let i = 0; i < n && i0 + i < x.length; i++) {
        const t = i / SR, env = lento ? Math.min(1, t / 0.15) : Math.min(1, t / 0.005) * Math.exp(-t / 0.5);
        let s = 0; for (let h = 1; h <= 4; h++) s += Math.sin(2 * Math.PI * f * h * t) * 0.6 ** (h - 1);
        x[i0 + i] += 0.08 * env * s;
      }
    }
  }
  return x;
}

for (const ins of ['piano', 'violao', 'orgao', 'strings', 'pad']) {
  Object.assign(st, {ins, tr: 0, bpb: 4, lagMul: 1, grid: null, BP: null, demo: false});
  const x = musica(96, ins == 'strings' || ins == 'pad');
  st.buf = x; st.F = frames(x); analise();
  const A = st.A, fl = flatKey(A.key);
  const cif = A.bars.map((b) => b.ch.map((c) => chName(c.t, fl)).join(' ')).join(' | ');
  ok(cif == 'C | Am | F | G | C | Am | F | G' && !A.key.mi && SH[A.key.r] == 'C' && Math.abs(A.bpm - 96) <= 2,
    `${ins.padEnd(7)} ${cif}  tom ${SH[A.key.r]}${A.key.mi ? 'm' : ''}  ${A.bpm} bpm`);
}

// YIN: Lá 440 com harmônicos
{ const sr = 48000, x = new Float32Array(4096);
  for (let i = 0; i < x.length; i++) x[i] = 0.3 * Math.sin(2 * Math.PI * 440 * i / sr) + 0.1 * Math.sin(2 * Math.PI * 880 * i / sr);
  const r = yin(x, sr), c = r ? 1200 * Math.log2(r.f / 440) : NaN;
  ok(Math.abs(c) < 1, `YIN lê 440 Hz com ${c.toFixed(2)} cents de erro`); }

// WAV: cabeçalho de 44 bytes + 16 bits por amostra
{ const b = wav(new Float32Array(1000), 22050);
  ok(b.size == 44 + 2000 && b.type == 'audio/wav', `WAV com ${b.size} bytes`); }

// latConta: cliques da contagem chegando 250 ms atrasados, com ruído
{ const sr = 48000, lat = 0.25, x = new Float32Array(Math.round(3 * sr)), cl = [];
  let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (let i = 0; i < x.length; i++) x[i] = 0.002 * rnd();
  for (let k = 0; k < 4; k++) { const f = k ? 2093 : 2637, i0 = Math.round((0.2 + k * 0.5) * sr); cl.push({i: i0, f});
    const a = i0 + Math.round(lat * sr);
    for (let i = 0; i < 0.06 * sr && a + i < x.length; i++) { const t = i / sr; x[a + i] += 0.3 * Math.min(1, t / 0.005) * Math.exp(-t / 0.012) * Math.sin(2 * Math.PI * f * t); } }
  const m = latConta(x, sr, cl);
  ok(m !== null && Math.abs(m - lat) < 0.005, `atraso medido ${m === null ? 'null' : Math.round(m * 1000) + ' ms'} (real 250 ms)`); }

// Mais devagar sem mudar o tom (WSOLA, estica): duração, altura, volume estável e ritmo esticado na proporção
{ const tom = (fs, seg) => { const x = new Float32Array(Math.round(seg * SR)); for (const f of fs) for (let h = 1; h <= 4; h++) for (let i = 0; i < x.length; i++) x[i] += 0.15 / h / fs.length * Math.sin(2 * Math.PI * f * h * i / SR); return x; };
  const cents = (f, g) => 1200 * Math.log2(f / g);
  const rmsDb = (y, a, b) => { let e = 0; for (let i = a; i < b; i++) e += y[i] * y[i]; return 10 * Math.log10(e / (b - a) + 1e-20); };
  const igual = await estica(new Float32Array([1, 2, 3]), 1); ok(igual.length === 3 && igual[2] === 3, 'velocidade 100%: devolve uma cópia igual');
  for (const a of [0.85, 0.7, 0.5]) {
    const x = tom([220], 3), y = await estica(x, a), Lc = Math.floor(x.length / a);
    let pior = 0; for (let t = 0.5; t < 3 / a - 0.5; t += 0.25) { const r = yin(y.subarray(Math.round(t * SR), Math.round(t * SR) + 2048), SR); pior = Math.max(pior, r ? Math.abs(cents(r.f, 220)) : 999); }
    let mn = 99, mx = -99; for (let i = Math.round(0.3 * SR); i + 1024 < y.length - 0.3 * SR; i += 1024) { const d = rmsDb(y, i, i + 1024); mn = Math.min(mn, d); mx = Math.max(mx, d); }
    ok(y.length === Lc && pior < 3 && mx - mn < 1.5, `${Math.round(a * 100)}%: ${(y.length / SR).toFixed(2)} s (esperado ${(Lc / SR).toFixed(2)}), altura a ${pior.toFixed(2)} cents do Lá 220, volume varia ${(mx - mn).toFixed(2)} dB`); }
  { // acorde (Dó maior: notas que não são harmônicas uma da outra) a 50%: volume estável (sem "batimento" nas emendas)
    const y = await estica(tom([261.63, 329.63, 392], 3), 0.5); let mn = 99, mx = -99;
    for (let i = Math.round(0.3 * SR); i + 1024 < y.length - 0.3 * SR; i += 1024) { const d = rmsDb(y, i, i + 1024); mn = Math.min(mn, d); mx = Math.max(mx, d); }
    ok(mx - mn < 2, `acorde a 50%: volume varia ${(mx - mn).toFixed(2)} dB`); }
  { // ritmo: notas curtas a cada 0,5 s (120 bpm); a 70% devem vir a cada 0,714 s
    const x = new Float32Array(Math.round(6 * SR)), on = [];
    for (let k = 0; k < 12; k++) { const i0 = Math.round((0.25 + k * 0.5) * SR); for (let i = 0; i < 0.15 * SR; i++) x[i0 + i] += 0.5 * Math.exp(-i / SR / 0.04) * Math.sin(2 * Math.PI * 440 * i / SR); }
    // ataques pelo mesmo detector (envelope de 32 amostras, 1,45 ms) no original e no esticado; compara com o original ÷ a
    const ataques = (z) => { const env = [], r = []; for (let i = 0; i + 32 < z.length; i += 32) { let e = 0; for (let j = 0; j < 32; j++) e += z[i + j] * z[i + j]; env.push(e); }
      const top = Math.max(...env); let fora = false; for (let i = 1; i < env.length; i++) { if (!fora && env[i] > top * 0.05) { r.push(i * 32 / SR); fora = true; } else if (fora && env[i] < top * 0.001) fora = false; } return r; };
    const a = 0.7, y = await estica(x, a), o = ataques(x), e = ataques(y); on.push(...e);
    // O WSOLA adianta todo ataque um pouco (a janela que começa antes dele já traz um pedaço, atenuado pela Hann): um
    // desvio CONSTANTE não muda o ritmo; o que conta é a variação em volta da média (regularidade) e a média ser pequena.
    const dv = e.map((t, k) => (t - o[k] / a) * 1000), md = dv.reduce((p, v) => p + v, 0) / dv.length, jit = Math.max(...dv.map(v => Math.abs(v - md)));
    ok(on.length === 12 && jit < 6 && Math.abs(md) < 25, `ritmo a 70%: ${on.length} ataques, todos ${md.toFixed(0)} ms em média em relação ao original esticado, variação ±${jit.toFixed(1)} ms`); }
  { // tempo de cálculo: 3 min de música a 50% (o pior caso de uso)
    const x = tom([196, 246.9, 293.7], 180), t0 = performance.now(); let n = 0; const y = await estica(x, 0.5, () => n++);
    const s = (performance.now() - t0) / 1000; ok(y.length === Math.floor(x.length / 0.5) && s < 6, `3 min a 50%: ${s.toFixed(1)} s de cálculo, ${n} pausas para a tela`); } }

console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO OK');
process.exit(falhas ? 1 : 0);
