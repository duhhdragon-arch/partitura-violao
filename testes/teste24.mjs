// Tipos de acorde novos (14/12/2026): sus4, 9 (com nona), dim e baixo trocado (C/E), direto no núcleo, sem tela.
// Uso: node testes/teste24.mjs
// Gera progressões com notas de harmônicos simples (como o teste9) em vários timbres e confere o nome de cada compasso.
// Confere também que tríades com o baixo na tônica (e com oitava no grave) continuam sem "/" e o nome/validação.
import {SR, st} from '../js/estado.js';
import {frames} from '../js/dsp.js';
import {analise} from '../js/analise.js';
import {chName, flatKey, acValido, Q} from '../js/harmonia.js';

let falhas = 0;
const ok = (c, txt) => { if (!c) falhas++; console.log(c ? 'ok   ' : 'FALHA', txt); };

// Vozes (MIDI, como soam): baixo + acorde na região do meio
const V = {
  'C': [48, 52, 55, 60], 'Csus4': [48, 53, 55, 60], 'C9': [48, 52, 55, 62], 'C/E': [40, 55, 60, 64],
  'F': [41, 53, 57, 60], 'G': [43, 50, 55, 59], 'G/B': [47, 55, 59, 62], 'Am': [45, 52, 57, 60],
  'Bdim': [47, 50, 53, 59], 'Dsus4': [50, 55, 57, 62], 'D': [50, 54, 57, 62], 'G9': [43, 50, 57, 59], 'G9f': [43, 55, 57, 59, 62],
  'Em': [40, 52, 55, 59], 'C8': [36, 48, 52, 55, 60], 'Am8': [33, 45, 52, 57, 60],
};
function musica(seq, bpm, lento) {
  const spb = 60 / bpm, x = new Float32Array(Math.ceil((seq.length * 4 * spb + 1) * SR));
  seq.forEach((nome, b) => { for (let k = 0; k < 4; k++) {
    const t0 = (b * 4 + k) * spb + 0.1, i0 = Math.round(t0 * SR), n = Math.round(spb * SR);
    for (const m of V[nome]) {
      const f = 440 * 2 ** ((m - 69) / 12);
      for (let i = 0; i < n && i0 + i < x.length; i++) {
        const t = i / SR, env = lento ? Math.min(1, t / 0.15) : Math.min(1, t / 0.005) * Math.exp(-t / 0.5);
        let s = 0; for (let h = 1; h <= 4; h++) s += Math.sin(2 * Math.PI * f * h * t) * 0.6 ** (h - 1);
        x[i0 + i] += 0.08 * env * s;
      }
    }
  } });
  return x;
}
const nomeEsperado = s => s.replace(/8$/, '').replace('G9f', 'G');
const PROG = [
  ['C', 'Csus4', 'C', 'C9', 'F', 'G', 'C', 'C'],
  ['C', 'C/E', 'F', 'G/B', 'C', 'Am', 'F', 'G'],
  ['C', 'F', 'Bdim', 'C', 'Am', 'F', 'G', 'C'],
  ['G', 'Dsus4', 'D', 'G9', 'Em', 'C', 'D', 'G'],
  ['C8', 'Am8', 'C8', 'Am8', 'C', 'Am', 'F', 'G'], // oitava no grave: nada de "/"
  ['G', 'G9f', 'C', 'D', 'G', 'G9f', 'C', 'D'], // nona fraca (1 de 5 notas, Sol dobrado): fica G, o lado seguro
];
for (const ins of ['piano', 'orgao', 'pad', 'violao']) for (const seq of PROG) {
  // pelo áudio cru não há baixo trocado (só pelas notas da IA): C/E e G/B saem C e G
  const esp = seq.map(nomeEsperado).map(s => s.replace(/\/.*/, '')).join(' | ');
  Object.assign(st, {ins, tr: 0, bpb: 4, lagMul: 1, grid: {bpm: 96}, BP: null, demo: false});
  const x = musica(seq, 96, ins == 'pad');
  st.buf = x; st.F = frames(x); analise();
  const A = st.A, fl = flatKey(A.key);
  const cif = A.bars.map(b => b.ch.map(c => chName(c.t, fl)).join(' ')).join(' | ');
  ok(cif == esp, `${ins.padEnd(7)} ${cif}${cif == esp ? '' : '   (esperado ' + esp + ')'}`);
}

// Baixo pelas notas da IA (Melodia já lida). Teclado: terça e quinta no baixo; violão: só a terça. Oitava no grave: nada.
const comIA = (ins, seq) => { Object.assign(st, {ins, tr: 0, bpb: 4, lagMul: 1, grid: {bpm: 96}, demo: false});
  const spb = 60 / 96, BP = [];
  seq.forEach((nome, b) => { for (let k = 0; k < 4; k++) for (const m of V[nome]) BP.push({t: (b * 4 + k) * spb + 0.1, d: spb * 0.9, m, a: 0.8, o: 1}); });
  const x = musica(seq, 96, false); st.buf = x; st.F = frames(x); st.BP = BP; analise(); st.BP = null;
  const fl = flatKey(st.A.key); return st.A.bars.map(b => b.ch.map(c => chName(c.t, fl)).join(' ')).join(' | '); };
V['C/G'] = [43, 55, 60, 64];
for (const [ins, seq, esp] of [
  ['piano', ['C', 'C/E', 'F', 'G/B', 'C', 'C/G', 'G', 'C'], 'C | C/E | F | G/B | C | C/G | G | C'],
  ['orgao', ['C', 'C/E', 'F', 'G/B', 'C8', 'Am8', 'G', 'C'], 'C | C/E | F | G/B | C | Am | G | C'],
  ['violao', ['C', 'C/E', 'F', 'G/B', 'C', 'C/G', 'G', 'C'], 'C | C/E | F | G/B | C | C | G | C'],
]) { const cif = comIA(ins, seq); ok(cif == esp, `${ins.padEnd(7)} com as notas da IA: ${cif}${cif == esp ? '' : '   (esperado ' + esp + ')'}`); }

// Nome e validação do que vem guardado
ok(chName({r: 0, qi: 0, bx: 4}, false) == 'C/E' && chName({r: 10, qi: 4}, true) == 'Bbsus4' && chName({r: 11, qi: 6}, false) == 'Bdim'
  && chName({r: 2, qi: 5}, false) == 'D9' && chName({r: 0, qi: 0, bx: 0}, false) == 'C', 'nomes: C/E, Bbsus4, Bdim, D9, baixo igual à tônica some');
const v1 = acValido({r: 0, qi: 99}), v2 = acValido({r: '0', qi: 0}), v3 = acValido({r: 3, qi: 1, bx: 3, x: '<img>'}), v4 = acValido({r: 7, qi: 6, bx: 11});
ok(v1 === null && v2 === null && JSON.stringify(v3) == '{"r":3,"qi":1}' && JSON.stringify(v4) == '{"r":7,"qi":6,"bx":11}', 'acValido recusa tipo inexistente e texto, tira campo estranho e baixo = tônica');
ok(Q.length == 7 && Q.slice(0, 4).map(q => q.s).join(',') == ',m,7,m7', 'os 4 tipos antigos continuam nos mesmos índices (gravações guardadas)');

console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO OK');
process.exit(falhas ? 1 : 0);
