// Abrir arquivo MIDI (23/12/2026). Núcleo direto no Node, como o teste9/22. Confere:
// 1) leitor: formato 0 (igual ao que o Corda Viva baixa: pedal CC64, programa, compasso) e formato 1 com várias faixas,
//    status corrido, "liga com força 0" = solta, mudança de andamento no meio, bateria (canal 10) fora, nota sem "solta",
//    nota religada antes de soltar, tempo SMPTE, nome com caractere de controle;
// 2) arquivos ruins dão erro (nunca travam nem leem fora): truncado, VLQ longo, status sem antes, byte de dado > 127,
//    cabeçalho errado, não-MIDI, grande demais; e os limites de 4 minutos e de notas;
// 3) bpValida (o que volta do IndexedDB);
// 4) ponta a ponta: duas mãos em C–Am–F–G a 96 bpm com tempo "humano" → MIDI → lerMidi → som gerado (kb) → análise com as
//    notas do arquivo no lugar das da IA: 8 compassos, os acordes certos, as alturas da folha = as do arquivo.
// Uso: node testes/teste33.mjs
import {SR, st} from '../js/estado.js';
import {frames} from '../js/dsp.js';
import {analise} from '../js/analise.js';
import {kb} from '../js/sintese.js';
import {lerMidi, eMidi, notasBP, bpGuarda, bpValida, MIDI_MAX_S, MIDI_MAX_NOTAS} from '../js/midiler.js';

let falhas = 0;
const ok = (c, txt) => { if (!c) falhas++; console.log(c ? 'ok   ' : 'FALHA', txt); };
const erro = (f) => { try { f(); return null; } catch (e) { return e.message; } };

// ---- escritor mínimo, independente do js/midiler.js ----
const vlq = (n) => { const b = [n & 127]; while ((n >>= 7)) b.unshift(128 | (n & 127)); return b; };
const u32 = (n) => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255];
const trk = (bytes) => [0x4d, 0x54, 0x72, 0x6b, ...u32(bytes.length), ...bytes];
const smf = (fmt, div, tracks) => new Uint8Array([0x4d, 0x54, 0x68, 0x64, ...u32(6), 0, fmt, 0, tracks.length, div >> 8 & 255, div & 255, ...tracks.flatMap(trk)]);
// eventos {t (tique), d (bytes)} → faixa com deltas, terminando com fim de faixa
const faixa = (ev) => { ev.sort((a, b) => a.t - b.t); let t = 0; const o = []; for (const e of ev) { o.push(...vlq(e.t - t), ...e.d); t = e.t; } return [...o, 0, 0xff, 0x2f, 0]; };

console.log('Leitor:');
{ // formato 0 como o do Corda Viva: 960 tiques por segundo, pedal, programa, compasso
  const ev = [{t: 0, d: [0xff, 0x03, 10, ...new TextEncoder().encode('Corda Viva')]}, {t: 0, d: [0xff, 0x51, 3, 0x07, 0xa1, 0x20]},
    {t: 0, d: [0xff, 0x58, 4, 4, 2, 24, 8]}, {t: 0, d: [0xc0, 0]},
    {t: 288, d: [0x90, 60, 64]}, {t: 288, d: [0xb0, 64, 127]}, {t: 768, d: [0x80, 60, 64]}, {t: 768, d: [0x90, 64, 102]},
    {t: 1248, d: [0x80, 64, 64]}, {t: 1300, d: [0xb0, 64, 0]}];
  const r = lerMidi(smf(0, 480, [faixa(ev)]));
  ok(r.nome === 'Corda Viva' && r.notas.length === 2 && !r.cortou, `formato 0 do Corda Viva: 2 notas, nome "${r.nome}"`);
  ok(Math.abs(r.notas[0].t - 0.3) < 1e-9 && Math.abs(r.notas[0].d - 0.5) < 1e-9 && r.notas[0].m === 60 && Math.abs(r.notas[0].v - 64 / 127) < 1e-9, 'tempo, duração, altura e força certos');
  ok(Math.abs(r.notas[1].t - 0.8) < 1e-9 && Math.abs(r.notas[1].v - 102 / 127) < 1e-9, 'segunda nota e força');
}
{ // formato 1: condutor com andamento que muda + 2 faixas, status corrido, força 0 = solta, bateria, nota sem solta, religada
  const cond = faixa([{t: 0, d: [0xff, 0x51, 3, 0x07, 0xa1, 0x20]}, {t: 960, d: [0xff, 0x51, 3, 0x03, 0xd0, 0x90]}]); // 120 → 240 bpm no tique 960
  const mel = [0, ...[0x90, 72, 100], ...vlq(240), ...[72, 0], 0, ...[74, 90], ...vlq(1200), ...[74, 0], 0, 0xff, 0x2f, 0];             // status corrido
  const bx = faixa([{t: 0, d: [0x91, 48, 80]}, {t: 0, d: [0x99, 36, 120]}, {t: 100, d: [0x89, 36, 0]}, {t: 480, d: [0x91, 48, 70]},
    {t: 600, d: [0x81, 48, 0]}, {t: 960, d: [0x81, 48, 0]}, {t: 1500, d: [0x91, 41, 60]}, {t: 1800, d: [0x90, 30, 10]}]); // 48 religada; 41 sem solta
  const r = lerMidi(smf(1, 480, [cond, mel, bx]));
  const so = (m) => r.notas.filter((n) => n.m === m);
  ok(!r.notas.some((n) => n.m === 36), 'bateria (canal 10) fica de fora');
  ok(so(72).length === 1 && Math.abs(so(72)[0].d - 0.25) < 1e-9, 'status corrido e "liga com força 0" = solta');
  // 74: tiques 240 a 1440; até 960 a 120 bpm (0,25 s → 1 s), depois a 240 bpm: 480 tiques = 0,25 s → termina em 1,25 s
  ok(so(74).length === 1 && Math.abs(so(74)[0].t - 0.25) < 1e-9 && Math.abs(so(74)[0].t + so(74)[0].d - 1.25) < 1e-9, `mudança de andamento no meio (fim do Ré5 em ${(so(74)[0].t + so(74)[0].d).toFixed(3)} s)`);
  ok(so(48).length === 2 && Math.abs(so(48)[0].d - 0.625) < 1e-9 && Math.abs(so(48)[1].t - 0.5) < 1e-9, 'tecla religada antes de soltar: duas notas, solta na ordem');
  const fim = r.notas.reduce((m, n) => Math.max(m, n.t + n.d), 0);
  ok(so(41).length === 1 && Math.abs(so(41)[0].t + so(41)[0].d - fim) < 1e-9, 'nota sem "solta" vai até o fim do arquivo');
}
{ // SMPTE: 25 quadros × 40 tiques = 1000 tiques por segundo, sem efeito de andamento
  const r = lerMidi(smf(0, (256 - 25) << 8 | 40, [faixa([{t: 0, d: [0xff, 0x51, 3, 0x0f, 0x42, 0x40]}, {t: 500, d: [0x90, 60, 90]}, {t: 1500, d: [0x80, 60, 0]}])]));
  ok(Math.abs(r.notas[0].t - 0.5) < 1e-9 && Math.abs(r.notas[0].d - 1) < 1e-9, 'tempo SMPTE (25 quadros/s)');
  const n = lerMidi(smf(0, 480, [faixa([{t: 0, d: [0xff, 0x03, 7, ...new TextEncoder().encode('a\u0007<b>\u0000x')]}, {t: 0, d: [0x90, 60, 90]}, {t: 9, d: [0x80, 60, 0]}])]));
  ok(n.nome === 'a<b>x', 'nome sem caractere de controle (vai para a tela só como texto)');
}

console.log('Arquivos ruins:');
const bom = smf(0, 480, [faixa([{t: 0, d: [0x90, 60, 90]}, {t: 480, d: [0x80, 60, 0]}])]);
ok(eMidi(bom) && !eMidi(new Uint8Array([0x52, 0x49, 0x46, 0x46])), 'reconhece MIDI pelo começo ("MThd"), recusa WAV');
ok(erro(() => lerMidi(new Uint8Array([1, 2, 3]))) === 'nao-midi', 'não-MIDI');
ok(erro(() => lerMidi(bom.slice(0, bom.length - 6))) === 'truncado', 'arquivo cortado no meio');
ok(erro(() => lerMidi(smf(0, 480, [[0x80, 0x80, 0x80, 0x80, 0x00, 0x90, 60, 90]]))) === 'vlq', 'tempo com mais de 4 bytes');
ok(erro(() => lerMidi(smf(0, 480, [[0, 60, 90, 0, 0xff, 0x2f, 0]]))) === 'status', 'dado sem status antes');
ok(erro(() => lerMidi(smf(0, 480, [[0, 0x90, 200, 90, 0, 0xff, 0x2f, 0]]))) === 'dado', 'byte de dado acima de 127');
ok(erro(() => lerMidi(smf(0, 0, [faixa([])]))) === 'cabecalho', 'divisão zero no cabeçalho');
ok(erro(() => lerMidi(new Uint8Array(2e6 + 1))) === 'grande', 'mais de 2 MB');
{ const len = smf(0, 480, [[0, 0xff, 0x01, 0x7f, 65]]); ok(erro(() => lerMidi(len)) === 'truncado', 'meta dizendo ser maior que o arquivo'); }
{ const lixo = smf(0, 480, [faixa([{t: 0, d: [0x90, 60, 90]}, {t: 480, d: [0x80, 60, 0]}])]);
  const comChunk = new Uint8Array([...lixo.slice(0, 14), 0x58, 0x46, 0x49, 0x48, ...u32(3), 1, 2, 3, ...lixo.slice(14)]);
  comChunk[11] = 2; ok(lerMidi(comChunk).notas.length === 1, 'pedaço desconhecido é pulado'); }
{ const ev = []; for (let i = 0; i < 300; i++) ev.push({t: i * 960, d: [0x90, 60, 90]}, {t: i * 960 + 480, d: [0x80, 60, 0]});
  const r = lerMidi(smf(0, 480, [faixa(ev)])); // 1 nota por segundo a 120 bpm (960 tiques = 1 s), 300 s
  ok(r.cortou && r.notas.length === MIDI_MAX_S && r.notas.at(-1).t < MIDI_MAX_S, `mais de 4 minutos: fica o começo (${r.notas.length} notas)`); }
{ const ev = []; for (let i = 0; i < MIDI_MAX_NOTAS + 50; i++) ev.push({t: i, d: [0x90, 40 + i % 40, 90]}, {t: i + 1, d: [0x80, 40 + i % 40, 0]});
  const r = lerMidi(smf(0, 480, [faixa(ev)])); ok(r.cortou && r.notas.length === MIDI_MAX_NOTAS, `limite de ${MIDI_MAX_NOTAS} notas`); }

console.log('Guardar nas Gravações:');
{ const bp = notasBP([{t: 0.15, d: 0.5004, m: 60, v: 0.5}, {t: 1.23456, d: 1, m: 64, v: 1}]), g = bpGuarda(bp), v = bpValida(JSON.parse(JSON.stringify(g)));
  ok(v && v.length === 2 && v[1].t === 1.235 && v[0].d === 0.5 && v[0].a === 0.9 && v[0].o === 1, 'guarda [t, d, m] e volta no formato da IA');
  ok([null, 'x', [], [[1, 2]], [[-1, 1, 60]], [[0, 0, 60]], [[0, 1, 60.5]], [[0, 1, 128]], [[0, NaN, 60]], [[1e9, 1, 60]], [{t: 0, d: 1, m: 60}]].every((a) => bpValida(a) === null),
    'dado estranho do IndexedDB é recusado'); }

console.log('Ponta a ponta (duas mãos, C–Am–F–G):');
{ // mão esquerda: baixo + quinta em mínimas; direita: melodia em semínimas com tempo e força "humanos" (semente fixa)
  const bpm = 96, b = 60 / bpm, PROG = [[48, 55, [64, 67, 72, 67]], [45, 52, [69, 72, 76, 72]], [41, 48, [69, 72, 77, 72]], [43, 50, [67, 71, 74, 71]]];
  let s = 7; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, j = () => (rnd() - 0.5) * 0.03;
  const tq = (seg) => Math.round(seg * 960), ev = [{t: 0, d: [0xff, 0x51, 3, 0x07, 0xa1, 0x20]}], esp = [];
  for (let c = 0; c < 8; c++) {
    const [ba, qu, mel] = PROG[c % 4], c0 = 0.3 + c * 4 * b;
    for (const h of [0, 2]) for (const m of [ba, qu]) { const t0 = c0 + h * b + j(); ev.push({t: tq(t0), d: [0x90, m, 70]}, {t: tq(t0 + 1.9 * b), d: [0x80, m, 0]}); esp.push(m); }
    mel.forEach((m, k) => { const t0 = c0 + k * b + j(); ev.push({t: tq(t0), d: [0x90, m, 85 + Math.round(rnd() * 30)]}, {t: tq(t0 + 0.9 * b), d: [0x80, m, 0]}); esp.push(m); });
  }
  const r = lerMidi(smf(0, 480, [faixa(ev)]));
  ok(r.notas.length === esp.length, `lido: ${r.notas.length} notas (esperadas ${esp.length})`);
  // o mesmo que a tela faz (app.js, loadMidi/somDasNotas): 1ª nota em 0,15 s, som de piano com a força de cada nota
  const d0 = r.notas[0].t - 0.15, ns = r.notas.map((n) => ({...n, t: n.t - d0}));
  const x = new Float32Array(Math.ceil((Math.max(...ns.map((n) => n.t + n.d)) + 1.5) * SR));
  for (const n of ns) kb(x, Math.round(n.t * SR), n.m, Math.round(n.d * SR), 0.04 + 0.16 * n.v, 'piano');
  let mx = 0; for (const v of x) mx = Math.max(mx, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= 0.5 / mx;
  Object.assign(st, {ins: 'piano', mode: 'melodia', tr: 0, bpb: 4, lagMul: 1, grid: null, buf: x, BP: notasBP(ns)});
  st.F = frames(x); analise();
  const A = st.A, nomes = A.bars.map((bar) => { const t = bar.ch[0] && bar.ch[0].t; return t ? ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][t.r] + (t.qi === 1 ? 'm' : t.qi === 0 ? '' : '?' + t.qi) : '—'; });
  ok(A.bars.length === 8, `8 compassos (${A.bars.length}), ${Math.round(A.bpm)} bpm`);
  ok(nomes.join(' ') === 'C Am F G C Am F G', `acordes: ${nomes.join(' ')}`);
  ok(Math.abs(A.bpm - bpm) <= 2, `andamento ${A.bpm.toFixed(1)} (tocado a ${bpm})`);
  const folha = A.bars.flatMap((bar) => bar.notes.flatMap((n) => n.ms || [n.m])).sort((p, q) => p - q), ref = [...esp].sort((p, q) => p - q);
  ok(folha.join() === ref.join(), `as alturas da folha são exatamente as do arquivo (${folha.length} de ${ref.length})`);
  const fa = A.bars.flatMap((bar) => bar.notes.filter((n) => n.sf)).length, sol = A.bars.flatMap((bar) => bar.notes.filter((n) => !n.sf)).length;
  ok(fa > 0 && sol > 0 && A.bars.every((bar) => bar.notes.filter((n) => !n.sf).length === 4), `clave de sol com 4 notas por compasso e clave de fá com o baixo (${sol} / ${fa})`);
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
process.exitCode = falhas ? 1 : 0;
