// Teclado pelo cabo (MIDI, 27/12/2026). Núcleo no Node: MidiVivo (mensagens ao vivo → notas), notasNoTempo (relógio da
// contagem) e a regra "nota exata não passa pela limpeza da IA" (staccato e nota repetida ficam na folha).
// Uso: node testes/teste39.mjs
import {SR, PRE, st} from '../js/estado.js';
import {frames} from '../js/dsp.js';
import {analise} from '../js/analise.js';
import {kb} from '../js/sintese.js';
import {MidiVivo, notasNoTempo, notasBP, MIDI_MAX_NOTAS, MIDI_MAX_S} from '../js/midiler.js';
let falhas = 0; const ok = (c, t) => { if (!c) falhas++; console.log(c ? 'ok   ' : 'FALHA', t); };
const M = (...e) => { const v = new MidiVivo(); for (const [p, t, ...b] of e) v.msg(p, b, t); return v; };
const txt = (ns) => ns.map((n) => `${n.m}@${n.t.toFixed(2)}+${n.d.toFixed(2)}`).join(' ');

console.log('Mensagens:');
ok(txt(M(['a', 1, 0x90, 60, 90], ['a', 1.5, 0x80, 60, 0], ['a', 2, 0x90, 64, 90], ['a', 2.4, 0x90, 64, 0]).fim(3)) === '60@1.00+0.50 64@2.00+0.40', 'aperta e solta (0x80 e força 0)');
ok(txt(M(['a', 1, 0x90, 60, 90], ['a', 1.5, 0x90, 60, 90]).fim(2)) === '60@1.00+0.50 60@1.50+0.50', 'religada sem soltar e tecla presa no Parar');
ok(M(['a', 1, 0x90, 60, 90], ['b', 1.004, 0x90, 60, 90], ['a', 1.5, 0x80, 60, 0], ['b', 1.504, 0x80, 60, 0]).fim(2).length === 1, 'teclado com duas portas não dobra a nota');
ok(M(['a', 1, 0x90, 60, 90], ['a', 1.05, 0x80, 60, 0], ['a', 1.06, 0x90, 60, 90]).fim(2).length === 2, 'nota repetida depressa na mesma porta conta');
ok(M(['a', 1, 0xf8], ['a', 1, 0xfe], ['a', 1, 0xf0, 1, 2], ['a', 1, 0x99, 36, 90], ['a', 1, 0xb0, 64, 127], ['a', 1, 0x90, 200, 90], ['a', 1, 0x90, 60], ['a', NaN, 0x90, 60, 90], ['a', 1, 5, 60, 90]).total === 0, 'relógio, sysex, bateria, pedal e lixo são ignorados');
{ const v = M(['a', 1, 0x90, 60, 90], ['b', 1, 0x90, 64, 90]); v.fechaPorta('a', 1.3); ok(v.abertas.size === 1 && v.notas[0].m === 60, 'cabo solto fecha só as teclas daquela porta'); }
{ const v = new MidiVivo(); for (let i = 0; i < MIDI_MAX_NOTAS + 9; i++) { v.msg('a', [0x90, 60, 90], i); v.msg('a', [0x80, 60, 0], i + 0.5); } ok(v.cheio && v.total === MIDI_MAX_NOTAS, 'limite de notas'); }

console.log('Relógio:');
const N = (...t) => t.map((x) => ({t: x, d: 0.2, m: 60, v: 0.5}));
ok(notasNoTempo(N(7, 9.9, 10, 10.5), -10 + PRE, 0.15).map((n) => n.t.toFixed(2)).join() === '0.02,0.12,0.62', 'o que soou na contagem sai; o tempo 1 cai em PRE');
ok(notasNoTempo(N(9.8), -10 + PRE, 0.15)[0].t === 0, 'entrou adiantado: puxado para o começo');
ok(notasNoTempo(N(5, 6), null, 0.15).map((n) => n.t.toFixed(2)).join() === '0.15,1.15', 'sem contagem: 1ª nota em 0,15 s');
ok(notasNoTempo(N(0, MIDI_MAX_S + 1), 0, 0.15).length === 1 && notasNoTempo([], null, 0.15).length === 0, 'limite de 4 minutos e lista vazia');

console.log('Staccato e notas repetidas (100 bpm, metrônomo):');
for (const ins of ['auto', 'piano', 'orgao', 'strings', 'pad']) {
  const b = 0.6, PR = [[48, [64, 64, 67, 67]], [45, [69, 69, 72, 72]], [41, [69, 69, 72, 72]], [43, [67, 67, 71, 71]]], ns = [];
  for (let c = 0; c < 8; c++) { const [ba, me] = PR[c % 4], c0 = PRE + c * 4 * b;
    for (const m of [ba, ba + 7]) ns.push({t: c0, d: 3.9 * b, m, v: 0.6});
    me.forEach((m, k) => ns.push({t: c0 + k * b, d: k % 2 ? 0.05 : b - 0.01, m, v: 0.7})); } // uma legato, outra de 50 ms
  const x = new Float32Array(Math.ceil(34 * b * SR)); for (const n of ns) kb(x, Math.round(n.t * SR), n.m, Math.max(1100, Math.round(n.d * SR)), 0.04 + 0.16 * n.v, ins === 'auto' ? 'piano' : ins);
  let mx = 0; for (const v of x) mx = Math.max(mx, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= 0.5 / mx;
  Object.assign(st, {ins, mode: 'melodia', tr: 0, bpb: 4, lagMul: 1, grid: {bpm: 100, met: true, lat: 0, med: false}, buf: x, BP: notasBP(ns)});
  st.F = frames(x); analise();
  const folha = st.A.bars.flatMap((r) => r.notes.flatMap((n) => n.ms)).sort((p, q) => p - q).join(), ref = ns.map((n) => n.m).sort((p, q) => p - q).join();
  ok(st.A.bars.length === 8 && folha === ref, `${ins}: ${st.A.bars.length} compassos, ${folha.split(',').length} de ${ns.length} notas`);
}
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK'); process.exitCode = falhas ? 1 : 0;
