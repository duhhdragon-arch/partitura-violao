// Exportar MIDI (14/12/2026). Importa o núcleo direto no Node (como o teste9) e lê o .mid gerado com um leitor escrito aqui,
// independente do js/midi.js. Confere: cabeçalho (formato 1, 480 tiques), faixas, andamento, compasso, armadura (Dó, Fá,
// Si♭ menor, Fá♯/Sol♭ conforme a escrita), marcadores com o nome de cada acorde, acorde que continua no compasso vazio,
// solo e "—" calando, notas da melodia e da mão esquerda (acorde da folha = várias notas juntas), duração, transposição,
// programa General MIDI por instrumento e uma análise de verdade (C–Am–F–G sintetizado → 8 acordes, 32 tempos).
// Uso: node testes/teste22.mjs
import {SR, st} from '../js/estado.js';
import {frames} from '../js/dsp.js';
import {analise} from '../js/analise.js';
import {midiDe, PPQ} from '../js/midi.js';

let falhas = 0;
const ok = (c, txt) => { if (!c) falhas++; console.log(c ? 'ok   ' : 'FALHA', txt); };

// Leitor de MIDI (só o que o arquivo usa: meta, nota, programa; com running status por garantia)
function le(b) {
  const u32 = (i) => (b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]) >>> 0, txt = (s) => String.fromCharCode(...s);
  if (txt(b.slice(0, 4)) != 'MThd' || u32(4) != 6) throw new Error('sem MThd');
  const fmt = b[8] << 8 | b[9], n = b[10] << 8 | b[11], div = b[12] << 8 | b[13], T = [];
  let p = 14;
  for (let k = 0; k < n; k++) {
    if (txt(b.slice(p, p + 4)) != 'MTrk') throw new Error('sem MTrk na faixa ' + k);
    const len = u32(p + 4), fim = p + 8 + len; p += 8;
    let t = 0, rs = 0, fechou = false;const ev = [];
    const vlq = () => { let v = 0, c; do { c = b[p++]; v = v << 7 | c & 127 } while (c & 128); return v; };
    while (p < fim) {
      t += vlq(); let s = b[p];
      if (s == 0xFF) { p++; const tp = b[p++], l = vlq(), d = b.slice(p, p + l); p += l; ev.push({t, meta: tp, d}); if (tp == 0x2F) fechou = true; continue; }
      if (s & 128) { rs = s; p++; } else s = rs;
      const tp = s & 0xF0, ch = s & 15;
      if (tp == 0xC0) ev.push({t, prog: b[p++], ch});
      else { const a = b[p++], v = b[p++]; ev.push({t, on: tp == 0x90 && v > 0, off: tp == 0x80 || tp == 0x90 && v == 0, m: a, v, ch}); }
    }
    if (p != fim || !fechou) throw new Error('faixa ' + k + ' com tamanho errado ou sem fim');
    // notas: liga → desliga
    const ab = {}, notas = [];
    for (const e of ev) { if (e.on) (ab[e.m] ||= []).push(e); else if (e.off) { const o = ab[e.m].shift(); notas.push({m: e.m, t0: o.t, t1: e.t, v: o.v, ch: o.ch}); } }
    const meta = (tp) => ev.filter((e) => e.meta == tp);
    T.push({ev, notas, nome: meta(3).map((e) => new TextDecoder().decode(e.d))[0], mar: meta(6).map((e) => [e.t, new TextDecoder().decode(e.d)]), meta, prog: ev.find((e) => e.prog !== undefined)?.prog});
  }
  return {fmt, div, T};
}
const C = (r, qi = 0) => ({r, qi});
const bar = (ch, notes = []) => ({t0: 0, t1: 0, ch, notes});

// Folha feita à mão: Dó maior, 4/4, 100 bpm
{ Object.assign(st, {ins: 'piano', tr: 0, bpb: 4});
  const A = {bpm: 100, key: {r: 0, mi: false}, bars: [
    bar([{pos: 0, t: C(0)}, {pos: 2, t: C(9, 1)}], [{pos: 0, dur: 2, m: 72}, {pos: 2, dur: 1, m: 69, ms: [64, 69]}, {pos: 3, dur: .5, m: 48, sf: 1}]),
    bar([], [{pos: 0, dur: 4, m: 67, ed: true}]),                       // compasso vazio: o Am continua
    bar([{pos: 0, t: C(7, 2)}, {pos: 2, t: null}]),                     // G7 e depois "—"
    bar([{pos: 0, t: null, solo: true}], [{pos: 1, dur: 1.5, m: 76}]), // solo (compasso 4 começa no tempo 12)
    bar([{pos: 0, t: C(5)}]),
  ]};
  const r = midiDe(A, 'Teste <b>'), M = le(r.bytes);
  ok(M.fmt == 1 && M.div == PPQ && M.T.length == 4, `cabeçalho: formato ${M.fmt}, ${M.div} tiques, ${M.T.length} faixas (condutor, melodia, mão esquerda, acordes)`);
  const [c0, mel, esq, ac] = M.T;
  const us = c0.meta(0x51)[0].d, ts = c0.meta(0x58)[0].d, ks = c0.meta(0x59)[0].d;
  ok((us[0] << 16 | us[1] << 8 | us[2]) == 600000 && ts[0] == 4 && ts[1] == 2 && ks[0] == 0 && ks[1] == 0, `andamento 100 bpm (600000 µs), compasso ${ts[0]}/${2 ** ts[1]}, armadura ${ks[0]} ${ks[1] ? 'menor' : 'maior'}`);
  ok(c0.nome == 'Teste <b>' && mel.nome == 'Melodia' && esq.nome == 'Mão esquerda' && ac.nome == 'Acordes', `nomes: ${M.T.map((t) => t.nome).join(' / ')}`);
  ok(JSON.stringify(c0.mar) == JSON.stringify([[0, 'C'], [960, 'Am'], [3840, 'G7'], [7680, 'F']]), `marcadores: ${c0.mar.map(([t, n]) => t / PPQ + ':' + n).join(' ')}`);
  const seg = {}; for (const n of ac.notas) (seg[n.t0 + '-' + n.t1] ||= []).push(n.m);
  const segTxt = Object.entries(seg).map(([k, ms]) => k.split('-').map((x) => x / PPQ).join('–') + ' [' + ms.sort((a, b) => a - b).join(',') + ']').join('  ');
  ok(segTxt == '0–2 [48,55,60,64]  2–8 [45,57,60,64]  8–10 [43,55,59,62,65]  16–20 [41,57,60,65]',
    `acordes (tempos e notas): ${segTxt}  [Am segue no compasso vazio; "—" e solo calam]`);
  const nt = (t) => t.notas.map((n) => `${n.t0 / PPQ}+${(n.t1 - n.t0) / PPQ}:${n.m}`).sort().join(' ');
  ok(nt(mel) == '0+2:72 13+1.5:76 2+1:64 2+1:69 4+4:67' && nt(esq) == '3+0.5:48', `melodia: ${nt(mel)} | mão esquerda: ${nt(esq)}`);
  ok(mel.notas.find((n) => n.m == 67).v == 90 && mel.notas.every((n) => n.ch == 0) && esq.notas.every((n) => n.ch == 1) && ac.notas.every((n) => n.ch == 2), 'nota corrigida mais forte; canais 1, 2 e 3 separados');
  ok(r.notas == 6 && r.acordes == 4 && r.faixas == 3, `resumo: ${r.notas} notas, ${r.acordes} acordes, ${r.faixas} faixas`);

  // Transposição +2: tudo sobe, armadura e nomes também (D maior, 2 sustenidos)
  st.tr = 2; const T2 = le(midiDe(A).bytes);
  ok(T2.T[0].meta(0x59)[0].d[0] == 2 && T2.T[0].mar.map((m) => m[1]).join(' ') == 'D Bm A7 G' && T2.T[1].notas.some((n) => n.m == 74),
    `+2: armadura ${T2.T[0].meta(0x59)[0].d[0]}, acordes ${T2.T[0].mar.map((m) => m[1]).join(' ')}, Dó5 virou Ré5`);
  st.tr = 0;

  // Armaduras: Fá maior (−1), Si♭ menor (relativo Ré♭: −5), Sol♭ × Fá♯ conforme a escrita do app
  const arm = (r, mi, tr = 0) => { st.tr = tr; const k = le(midiDe({...A, key: {r, mi}}).bytes).T[0].meta(0x59)[0].d; st.tr = 0; return (k[0] << 24 >> 24) + (k[1] ? 'm' : ''); };
  const a = [arm(5, false), arm(10, true), arm(6, false), arm(4, true), arm(9, false), arm(2, true), arm(1, false)];
  ok(a.join(' ') == '-1 -5m -6 1m 3 -1m -5', `armaduras F, Bbm, Gb, Em, A, Dm, Db: ${a.join(' ')}`);

  // Programas: órgão 19, violão 24, voz 52 com acordes no piano (0)
  const pr = (ins) => { st.ins = ins; const t = le(midiDe(A).bytes).T; return t.slice(1).map((x) => x.prog).join(','); };
  ok(pr('orgao') == '19,19,19' && pr('violao') == '24,24,24' && pr('voz') == '52,52,0', `programas: órgão ${pr('orgao')}, violão ${pr('violao')}, voz ${pr('voz')}`);
  st.ins = 'piano';

  // 3/4 e só cifra (sem notas): 2 faixas
  st.bpb = 3; const T3 = le(midiDe({...A, bars: A.bars.map((b) => ({...b, notes: []}))}).bytes);
  ok(T3.T.length == 2 && T3.T[0].meta(0x58)[0].d[0] == 3 && T3.T[0].mar[1][0] == 960, `3/4 só cifra: ${T3.T.length} faixas, compasso ${T3.T[0].meta(0x58)[0].d[0]}/4, Am no tique ${T3.T[0].mar[1][0]}`);
  st.bpb = 4;
  // Folha vazia: arquivo válido sem faixas de nota
  const V = le(midiDe({bpm: 90, key: {r: 0, mi: false}, bars: []}).bytes);
  ok(V.T.length == 1, 'folha vazia: só o condutor, arquivo válido');
}

// Análise de verdade (como no teste9): C–Am–F–G a 96 bpm, piano
{ const AC = [[48, 52, 55, 60], [45, 48, 52, 57], [41, 45, 48, 53], [43, 47, 50, 55]], spb = 60 / 96, x = new Float32Array(Math.ceil((32 * spb + 1) * SR));
  for (let b = 0; b < 8; b++) for (let k = 0; k < 4; k++) { const i0 = Math.round(((b * 4 + k) * spb + .1) * SR), n = Math.round(spb * SR);
    for (const m of AC[b % 4]) { const f = 440 * 2 ** ((m - 69) / 12); for (let i = 0; i < n && i0 + i < x.length; i++) { const t = i / SR; let s = 0; for (let h = 1; h <= 4; h++) s += Math.sin(2 * Math.PI * f * h * t) * .6 ** (h - 1); x[i0 + i] += .08 * Math.min(1, t / .005) * Math.exp(-t / .5) * s; } } }
  Object.assign(st, {ins: 'piano', tr: 0, bpb: 4, lagMul: 1, grid: null, BP: null, demo: false}); st.buf = x; st.F = frames(x); analise();
  const M = le(midiDe(st.A).bytes), mar = M.T[0].mar.map((m) => m[1]).join(' '), fim = Math.max(...M.T[1].notas.map((n) => n.t1)) / PPQ;
  ok(mar == 'C Am F G C Am F G' && fim == 32, `análise sintetizada → ${mar}, acordes até o tempo ${fim} (${st.A.bpm} bpm)`);
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
process.exit(falhas ? 1 : 0);
