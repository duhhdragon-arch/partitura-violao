// Núcleo sem tela (30/11/2026): importa os módulos de js/ direto no Node, sem stubs de DOM.
// Uso: node testes/teste9.mjs
// Gera C–Am–F–G (96 bpm, 8 compassos) com notas de harmônicos simples, roda frames → analise e confere
// acordes, tom e andamento nos 5 timbres; confere também o YIN, o WAV e o atraso medido nos cliques (latConta).
import {SR, st} from '../js/estado.js';
import {frames, yin, wav, latConta} from '../js/dsp.js';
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

console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO OK');
process.exit(falhas ? 1 : 0);
