// Atraso do som medido nos cliques da contagem (latConta, js/dsp.js), sem navegador.
// Uso: node testes/teste10.mjs        (DET=1 mostra caso a caso)
// Regra de ouro: nunca devolver um atraso ERRADO. Na dúvida, null (o app usa a estimativa do navegador).
// Casos que enganavam a 1ª versão (30/11/2026): o microfone falso do Chrome solta um pulso de onda quadrada de 20 ms a
// cada 0,5 s (energia em todas as frequências, inclusive nas dos cliques) e "mediu" 486–617 ms; uma nota segurada com
// harmônico na frequência do clique também pode parecer clique.
import {latConta} from '../js/dsp.js';

let sd = 7; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648 * 2 - 1;
// Clique igual ao clickAt (js/sintese.js): seno 2637 (1º) / 2093 Hz, sobe em 5 ms, cai até 0,001 em 60 ms, para em 80 ms
function clique(x, sr, t, acc, amp) {
  const f = acc ? 2637 : 2093, a = Math.round(t * sr), pk = (acc ? .6 : .4) * amp;
  for (let i = 0; i < .08 * sr && a + i < x.length; i++) { if (a + i < 0) continue; const tt = i / sr;
    const g = tt < .005 ? pk * tt / .005 : pk * Math.pow(.001 / pk, (tt - .005) / .055);
    x[a + i] += (tt < .06 ? g : 0) * Math.sin(2 * Math.PI * f * tt); }
}
const ruido = (x, a) => { for (let i = 0; i < x.length; i++) x[i] += a * rnd(); };
// Pulso de onda quadrada (como o bipe do microfone falso): 20 ms a cada `per` s, começando em `fase`
function bipes(x, sr, per, fase, f, amp) {
  for (let t = fase; t < x.length / sr; t += per) { const a = Math.round(t * sr);
    for (let i = 0; i < .02 * sr && a + i < x.length; i++) x[a + i] += amp * Math.sign(Math.sin(2 * Math.PI * f * i / sr)); }
}
// Nota de piano/teclado segurada (6 harmônicos), do instante t0 até o fim
function nota(x, sr, t0, f, amp, dec) {
  const a = Math.max(0, Math.round(t0 * sr));
  for (let i = a; i < x.length; i++) { const tt = (i - a) / sr; let v = 0; for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f * h * tt) / h; x[i] += amp * v * Math.exp(-tt * dec); }
}
// Eco de sala / caixa Bluetooth: soma cópias atrasadas e mais fracas
function eco(x, sr) { const y = Float32Array.from(x); for (const [ms, g] of [[7, .5], [13, .35], [23, .25], [41, .15]]) { const d = Math.round(ms / 1000 * sr); for (let i = d; i < x.length; i++) y[i] += g * x[i - d]; } return y; }

const R = { certo: 0, nulo: 0, errado: 0 }, porTipo = {};
function caso(tipo, esperaNull, sr, bpm, bpb, L, monta) {
  const spb = 60 / bpm, t1 = .2, PRE = .12, cut = t1 + bpb * spb - PRE, len = Math.ceil((cut + .9) * sr);
  let x = new Float32Array(len); const ctx = { sr, spb, t1, L, bpb, len };
  x = monta(x, ctx) || x;
  const cl = []; const Pn = Math.round(cut * sr);
  for (let i = 0; i < bpb; i++) cl.push({ i: Math.round(t1 * sr + i * spb * sr), f: i == 0 ? 2637 : 2093 });
  const m = latConta(x, sr, cl);
  const T = porTipo[tipo] = porTipo[tipo] || { n: 0, certo: 0, nulo: 0, errado: 0, pior: 0 }; T.n++;
  let r;
  if (m === null) r = esperaNull ? 'certo' : 'nulo';
  else if (esperaNull) r = 'errado';
  else { const e = Math.abs(m - L) * 1000; T.pior = Math.max(T.pior, e); r = e <= 6 ? 'certo' : 'errado'; }
  T[r]++; R[r]++;
  if (process.env.DET || r == 'errado') console.log(`${r.toUpperCase().padEnd(6)} ${tipo.padEnd(22)} ${sr} ${bpm}bpm ${bpb}/4 L=${Math.round(L * 1000)}ms → ${m === null ? 'null' : Math.round(m * 1000) + 'ms'}`);
}

const LS = [0, .03, .08, .15, .25, .39, .5, .62];
for (const sr of [48000, 44100]) for (const bpm of [60, 80, 130, 190]) for (const L of LS) {
  const C = (x, c, amp = .3) => { for (let i = 0; i < c.bpb; i++) clique(x, c.sr, c.t1 + i * c.spb + c.L, i == 0, amp); };
  caso('cliques limpos', false, sr, bpm, 4, L, (x, c) => C(x, c));
  caso('cliques 3/4', false, sr, bpm, 3, L, (x, c) => C(x, c));
  caso('cliques fracos+ruído', false, sr, bpm, 4, L, (x, c) => { C(x, c, .03); ruido(x, .003); });
  caso('cliques+ruído+notas', false, sr, bpm, 4, L, (x, c) => { C(x, c); ruido(x, .01);
    nota(x, c.sr, c.t1 + c.bpb * c.spb + c.L, 659.3, .25, 3); nota(x, c.sr, c.t1 + 1.5 * c.spb, 1046.5, .25, 3); });
  caso('cliques com eco', false, sr, bpm, 4, L, (x, c) => { C(x, c); ruido(x, .005); return eco(x, c.sr); });
  caso('cliques+bipe quadrado', false, sr, bpm, 4, L, (x, c) => { C(x, c); bipes(x, c.sr, .5, .07 + L / 3, 1000, .3); });
  caso('cliques+nota segurada', false, sr, bpm, 4, L, (x, c) => { C(x, c); nota(x, c.sr, 0, 1046.5, .15, .2); });
  // Sem clique (fone de ouvido): tem que dar null
  caso('só bipe quadrado', true, sr, bpm, 4, L, (x, c) => { bipes(x, c.sr, .5, .05 + L, 1000, .5); ruido(x, .002); });
  caso('só bipe 440 Hz', true, sr, bpm, 4, L, (x, c) => { bipes(x, c.sr, .5, .11 + L, 440, .5); });
  caso('só nota segurada C6', true, sr, bpm, 4, L, (x, c) => { nota(x, c.sr, 0, 1046.5, .3, .2); ruido(x, .003); });
  caso('só notas tocadas', true, sr, bpm, 4, L, (x, c) => { for (let k = 0; k < 6; k++) nota(x, c.sr, .1 + k * c.spb * .75 + L / 2, [523.25, 659.3, 783.99, 1046.5, 1318.5, 2093][k], .2, 4); });
  caso('só ruído', true, sr, bpm, 4, L, (x) => { ruido(x, .01); });
}
console.log('\ntipo                     casos  certo  null(perdeu)  ERRADO  pior erro');
for (const [t, T] of Object.entries(porTipo)) console.log(`${t.padEnd(24)} ${String(T.n).padStart(5)} ${String(T.certo).padStart(6)} ${String(T.nulo).padStart(13)} ${String(T.errado).padStart(7)}  ${T.pior ? T.pior.toFixed(1) + ' ms' : ''}`);
console.log(`\nTOTAL: ${R.certo} certos, ${R.nulo} null onde havia clique, ${R.errado} ERRADOS`);
console.log(R.errado ? 'FALHOU: atraso errado é pior que null' : 'TUDO OK (nenhum atraso errado)');
process.exit(R.errado ? 1 : 0);
