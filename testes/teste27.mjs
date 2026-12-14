// Exportar MusicXML (14/12/2026). Importa o núcleo direto no Node e confere o arquivo com um leitor escrito aqui (pilha de
// tags, sem biblioteca): XML bem formado; título com "<", "&" e aspas escapado; armadura, modo, compasso e andamento; pauta
// dupla (claves de sol e fá, <backup> e a soma das durações de CADA pauta de CADA compasso = o compasso inteiro); clave com
// 8 no violão e no baixo; cifra (maior, m, 7, sus4, 9 com <degree>, dim, baixo trocado C/E com <bass>) com <offset> no
// meio do compasso; acorde que continua não repete; solo sem cifra; acorde da folha (<chord/>); figuras e pontos; pausas
// nos buracos; transposição (+2: C → D, com a armadura certa); folha só de acordes (pausas de compasso inteiro); e uma
// análise de verdade (C–Am–F–G sintetizado).
// Uso: node testes/teste27.mjs
import {SR, st} from '../js/estado.js';
import {frames} from '../js/dsp.js';
import {analise} from '../js/analise.js';
import {xmlDe} from '../js/musicxml.js';

let falhas = 0;
const ok = (c, txt) => { if (!c) falhas++; console.log(c ? 'ok   ' : 'FALHA', txt); };

// Leitor mínimo: devolve a árvore {n, a (atributos), f (filhos), t (texto)}; joga erro se não for bem formado
function le(xml) {
  const s = xml.replace(/<\?xml[^>]*\?>/, '').replace(/<!DOCTYPE[^>]*>/, '');
  const raiz = {n: '#', f: []}, pilha = [raiz]; let i = 0;
  const ent = (t) => { if (/&(?!(amp|lt|gt|quot|apos);)/.test(t)) throw new Error('& solto: ' + t.slice(0, 40)); return t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'); };
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    const txt = s.slice(i, lt < 0 ? s.length : lt);
    if (txt.trim()) { if (txt.includes('>')) throw new Error('> solto'); pilha[pilha.length - 1].t = (pilha[pilha.length - 1].t || '') + ent(txt); }
    if (lt < 0) break;
    const gt = s.indexOf('>', lt); if (gt < 0) throw new Error('tag sem fim');
    const tag = s.slice(lt + 1, gt);
    if (tag[0] == '/') { const n = tag.slice(1).trim(), top = pilha.pop(); if (!top || top.n != n) throw new Error(`fechou ${n}, aberto ${top && top.n}`); }
    else {
      const auto = tag.endsWith('/'), m = tag.replace(/\/$/, '').match(/^([\w:-]+)([\s\S]*)$/); if (!m) throw new Error('tag ruim: ' + tag);
      const a = {}; for (const x of m[2].matchAll(/([\w:-]+)="([^"]*)"/g)) { if (x[2].includes('<')) throw new Error('< em atributo'); a[x[1]] = ent(x[2]); }
      const no = {n: m[1], a, f: []}; pilha[pilha.length - 1].f.push(no); if (!auto) pilha.push(no);
    }
    i = gt + 1;
  }
  if (pilha.length != 1) throw new Error('tags abertas: ' + pilha.map((p) => p.n).join('>'));
  return raiz.f[0];
}
const filhos = (no, n) => no.f.filter((x) => x.n == n), um = (no, n) => no.f.find((x) => x.n == n), txt = (no, n) => { const x = um(no, n); return x ? x.t : undefined; };
const todos = (no, n, out = []) => { for (const x of no.f) { if (x.n == n) out.push(x); todos(x, n, out); } return out; };

// Soma das durações por pauta em cada compasso (o <backup> volta ao começo; <chord/> não anda)
function somas(med) {
  const por = {}; let t = 0, max = 0;
  for (const x of med.f) {
    if (x.n == 'backup') { t -= +txt(x, 'duration'); continue; }
    if (x.n != 'note') continue;
    if (um(x, 'chord')) continue;
    const st2 = txt(x, 'staff') || '1'; por[st2] = (por[st2] || 0) + +txt(x, 'duration'); t += +txt(x, 'duration'); max = Math.max(max, t);
  }
  return por;
}

const T = (r, qi, bx) => ({r, qi, ...(bx != null ? {bx} : {})});
// Folha montada à mão: 4/4, Dó maior, 4 compassos, pauta dupla
function folha() {
  return {bpm: 92, key: {r: 0, mi: false}, bars: [
    {ch: [{pos: 0, t: T(0, 0)}, {pos: 2, t: T(0, 0, 4)}], notes: [
      {pos: 0, dur: 1, m: 64, ms: [64]}, {pos: 1, dur: .5, m: 65, ms: [65]}, {pos: 2, dur: 2, m: 67, ms: [60, 64, 67]},
      {pos: 0, dur: 4, m: 36, ms: [36, 43], sf: 1}]},
    {ch: [{pos: 0, t: T(5, 4)}, {pos: 2, t: T(5, 5)}], notes: [{pos: 1, dur: 1.5, m: 69, ms: [69]}]}, // buraco no tempo 1 e depois
    {ch: [{pos: 0, t: null, solo: true}], notes: [{pos: 0, dur: 3, m: 72, ms: [72]}, {pos: 3, dur: 1, m: 71, ms: [71]}]},
    {ch: [{pos: 0, t: T(11, 6)}, {pos: 2, t: T(7, 2)}], notes: [{pos: 0, dur: 4, m: 72, ms: [72], sf: 0}]},
  ]};
}
Object.assign(st, {ins: 'piano', tr: 0, bpb: 4, mode: 'melodia', vozGrave: false});
{ const r = xmlDe(folha(), 'Hino <1> & "Fé" d\'água', '2026-12-14'); let x;
  try { x = le(r.xml); ok(x.n == 'score-partwise' && x.a.version == '4.0', 'XML bem formado, score-partwise 4.0'); } catch (e) { ok(false, 'XML mal formado: ' + e.message); }
  if (x) {
    ok(txt(um(x, 'work'), 'work-title') == 'Hino <1> & "Fé" d\'água' && !r.xml.includes('<1>'), 'título com < & " \' escapado e lido de volta igual');
    const part = um(x, 'part'), meds = filhos(part, 'measure'), at = um(meds[0], 'attributes');
    ok(meds.length == 4 && txt(at, 'divisions') == '2' && txt(um(at, 'key'), 'fifths') == '0' && txt(um(at, 'key'), 'mode') == 'major' && txt(um(at, 'time'), 'beats') == '4', '4 compassos, 2 divisões, Dó maior, 4/4');
    const cl = filhos(at, 'clef').map((c) => txt(c, 'sign') + txt(c, 'line')).join(',');
    ok(txt(at, 'staves') == '2' && cl == 'G2,F4', `pauta dupla: ${cl}`);
    ok(todos(meds[0], 'per-minute')[0].t == '92' && todos(meds[0], 'sound')[0].a.tempo == '92', 'andamento 92');
    const s = meds.map(somas);
    ok(s.every((p) => p['1'] == 8 && p['2'] == 8), 'cada pauta de cada compasso soma 4 tempos: ' + s.map((p) => p['1'] + '/' + p['2']).join(' '));
    const hs = todos(part, 'harmony').map((h) => { const rt = um(h, 'root'), k = um(h, 'kind'), b = um(h, 'bass'), d = um(h, 'degree');
      return txt(rt, 'root-step') + (txt(rt, 'root-alter') || '') + ':' + k.t + '(' + k.a.text + ')' + (b ? '/' + txt(b, 'bass-step') : '') + (d ? '+' + txt(d, 'degree-value') : '') + '@' + (txt(h, 'offset') || 0); });
    ok(hs.join(' ') == 'C:major()@0 C:major()/E@4 F:suspended-fourth(sus4)@0 F:major(9)+9@4 B:diminished(dim)@0 G:dominant(7)@4', 'cifra: ' + hs.join(' '));
    const n0 = filhos(meds[0], 'note'), acorde = n0.filter((n) => um(n, 'chord')).length;
    ok(acorde == 3, `acorde da folha: ${acorde} notas com <chord/> (Dó-Mi-Sol na de cima e o Sol na de baixo)`);
    const tipos = n0.filter((n) => !um(n, 'chord')).map((n) => txt(n, 'type') + (um(n, 'dot') ? '.' : '') + (um(n, 'rest') ? 'P' : '')).join(' ');
    ok(tipos == 'quarter eighth eighthP half whole', 'figuras do compasso 1: ' + tipos);
    const t2 = filhos(meds[1], 'note').filter((n) => txt(n, 'staff') == '1').map((n) => txt(n, 'type') + (um(n, 'dot') ? '.' : '') + (um(n, 'rest') ? 'P' : '')).join(' ');
    ok(t2 == 'quarterP quarter. eighthP quarterP', 'buracos viram pausas (compasso 2): ' + t2);
    const sol = filhos(meds[2], 'harmony').length, cheia = filhos(meds[2], 'note').some((n) => um(n, 'rest') && um(n, 'rest').a.measure == 'yes');
    ok(sol == 0 && cheia, 'solo sem cifra; pauta vazia com pausa de compasso inteiro');
    ok(r.notas == 11 && r.acordes == 6, `contagem: ${r.notas} notas, ${r.acordes} acordes`);
    ok(um(meds[3], 'barline') && txt(um(meds[3], 'barline'), 'bar-style') == 'light-heavy', 'barra final');
  }
}
// Transposição +2: Dó → Ré (2 sustenidos), C/E → D/F#, nota Mi4 → Fá#4
{ st.tr = 2; const x = le(xmlDe(folha(), 't', '2026-12-14').xml), p = um(x, 'part'), m0 = filhos(p, 'measure')[0];
  const h = todos(m0, 'harmony')[1], b = um(h, 'bass'), n = filhos(m0, 'note')[0], pt = um(n, 'pitch');
  ok(txt(um(um(m0, 'attributes'), 'key'), 'fifths') == '2' && txt(um(h, 'root'), 'root-step') == 'D' && txt(b, 'bass-step') == 'F' && txt(b, 'bass-alter') == '1'
    && txt(pt, 'step') == 'F' && txt(pt, 'alter') == '1' && txt(pt, 'octave') == '4', 'transposição +2: Ré maior, D/F#, Mi4 → Fá#4');
  st.tr = 0; }
// Tom com bemóis (Fá maior): Bb escrito como Si bemol
{ const A = folha(); A.key = {r: 5, mi: false}; A.bars[1].notes = [{pos: 0, dur: 4, m: 70, ms: [70]}];
  const x = le(xmlDe(A, 't').xml), m1 = filhos(um(x, 'part'), 'measure')[1], pt = um(filhos(m1, 'note').find((n) => um(n, 'pitch')), 'pitch');
  ok(txt(um(um(filhos(um(x, 'part'), 'measure')[0], 'attributes'), 'key'), 'fifths') == '-1' && txt(pt, 'step') == 'B' && txt(pt, 'alter') == '-1', 'Fá maior: armadura −1 e Lá#/Si♭ escrito Si♭'); }
// Violão (sol com 8) e baixo (fá com 8): uma pauta só
for (const [ins, sg] of [['violao', 'G2-1'], ['baixo', 'F4-1'], ['voz', 'G2']]) {
  Object.assign(st, {ins, vozGrave: false}); const A = folha(); A.bars.forEach((b) => b.notes.forEach((n) => delete n.sf));
  const x = le(xmlDe(A, 't').xml), at = um(filhos(um(x, 'part'), 'measure')[0], 'attributes'), c = um(at, 'clef');
  const s = filhos(um(x, 'part'), 'measure').map(somas);
  ok(txt(c, 'sign') + txt(c, 'line') + (txt(c, 'clef-octave-change') || '') == sg && !um(at, 'staves') && s.every((p) => p['1'] == 8), `${ins}: clave ${sg}, uma pauta, compassos inteiros`);
}
// Folha só de acordes (Cifra sem a Melodia): sem notas, pausa de compasso inteiro, cifra presente, pauta simples
{ Object.assign(st, {ins: 'piano'}); const A = folha(); A.bars.forEach((b) => { b.notes = []; });
  const r = xmlDe(A, 't'), x = le(r.xml), meds = filhos(um(x, 'part'), 'measure');
  ok(r.notas == 0 && r.acordes == 6 && !um(um(meds[0], 'attributes'), 'staves') && meds.every((m) => filhos(m, 'note').length == 1 && um(filhos(m, 'note')[0], 'rest').a.measure == 'yes'), 'só acordes: pausas de compasso inteiro e 6 cifras'); }
// 3/4
{ Object.assign(st, {bpb: 3}); const A = {bpm: 96, key: {r: 7, mi: false}, bars: [{ch: [{pos: 0, t: T(7, 0)}], notes: [{pos: 0, dur: 3, m: 67, ms: [67]}]}, {ch: [{pos: 0, t: T(2, 2)}], notes: [{pos: 1, dur: 2, m: 66, ms: [66]}]}]};
  const x = le(xmlDe(A, 't').xml), meds = filhos(um(x, 'part'), 'measure'), s = meds.map(somas);
  ok(txt(um(um(meds[0], 'attributes'), 'time'), 'beats') == '3' && txt(um(um(meds[0], 'attributes'), 'key'), 'fifths') == '1' && s.every((p) => p['1'] == 6 && p['2'] == 6), '3/4 em Sol: compassos de 3 tempos nas 2 pautas'); st.bpb = 4; }
// Análise de verdade (C–Am–F–G sintetizado, como o teste9)
{ const AC = [[48, 52, 55, 60], [45, 48, 52, 57], [41, 45, 48, 53], [43, 47, 50, 55]], spb = 60 / 96, x = new Float32Array(Math.ceil((32 * spb + 1) * SR));
  for (let b = 0; b < 8; b++) for (let k = 0; k < 4; k++) { const i0 = Math.round(((b * 4 + k) * spb + .1) * SR), n = Math.round(spb * SR);
    for (const m of AC[b % 4]) { const f = 440 * 2 ** ((m - 69) / 12); for (let i = 0; i < n && i0 + i < x.length; i++) { const t = i / SR; let s = 0; for (let h = 1; h <= 4; h++) s += Math.sin(2 * Math.PI * f * h * t) * .6 ** (h - 1); x[i0 + i] += .08 * Math.min(1, t / .005) * Math.exp(-t / .5) * s; } } }
  Object.assign(st, {ins: 'piano', tr: 0, bpb: 4, lagMul: 1, grid: null, BP: null, demo: false}); st.buf = x; st.F = frames(x); analise();
  const r = xmlDe(st.A, 'Demo'), d = le(r.xml), hs = todos(d, 'harmony').map((h) => txt(um(h, 'root'), 'root-step') + (um(h, 'kind').t == 'minor' ? 'm' : '')).join(' ');
  ok(hs == 'C A F G C A F G'.replace(/A/g, 'Am') && filhos(um(d, 'part'), 'measure').length == 8, 'análise sintetizada: ' + hs); }

console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO OK');
process.exit(falhas ? 1 : 0);
