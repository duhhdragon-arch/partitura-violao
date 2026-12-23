// Abrir arquivo MIDI (23/12/2026, ideia do autor: levar o que o tio tocou no Corda Viva para a partitura).
// Núcleo, sem tela: lerMidi(bytes) devolve as notas em segundos. Um .mid não tem som, tem a LISTA das notas (qual tecla,
// quando, com que força), então aqui não há nada para adivinhar: as notas entram no lugar das da IA, exatas.
// Lê formato 0 e 1 (e 2, tratado como 1), status corrido, nota com força 0 = soltar, mudanças de andamento e tempo SMPTE.
// Canal 10 (bateria) fica de fora. O arquivo vem de fora: tudo é conferido (tamanho, limites, pedaços truncados) e
// um arquivo estranho dá erro, nunca trava nem lê fora do arquivo.
export const MIDI_MAX_BYTES = 2e6, MIDI_MAX_NOTAS = 20000, MIDI_MAX_S = 240;

export const eMidi = (b) => b.length >= 4 && b[0] === 0x4d && b[1] === 0x54 && b[2] === 0x68 && b[3] === 0x64; // "MThd"

export function lerMidi(dados) {
  const b = dados instanceof Uint8Array ? dados : new Uint8Array(dados);
  if (b.length > MIDI_MAX_BYTES) throw new Error('grande');
  if (b.length < 14 || !eMidi(b)) throw new Error('nao-midi');
  const u16 = (p) => (b[p] << 8) | b[p + 1], u32 = (p) => ((b[p] << 24) >>> 0) + (b[p + 1] << 16) + (b[p + 2] << 8) + b[p + 3];
  const hl = u32(4), ntr = u16(10), div = u16(12);
  if (hl < 6 || !div) throw new Error('cabecalho');
  // Tempo: tiques por semínima (o comum) ou SMPTE (quadros por segundo × tiques por quadro, tempo fixo)
  const smpte = div & 0x8000 ? (256 - (div >> 8)) * (div & 0xff) : 0;
  if (div & 0x8000 && !smpte) throw new Error('cabecalho');
  const ev = [], tempos = [];
  let p = 8 + hl, nome = '';
  for (let tr = 0; tr < ntr && p + 8 <= b.length; tr++) {
    const id = String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]), len = u32(p + 4), fim = Math.min(b.length, p + 8 + len);
    let q = p + 8; p = p + 8 + len;
    if (id !== 'MTrk') continue; // pedaço desconhecido: pula, como manda o formato
    let tick = 0, corrido = 0;
    const vlq = () => { let v = 0; for (let k = 0; k < 4; k++) { if (q >= fim) throw new Error('truncado'); const c = b[q++]; v = v * 128 + (c & 0x7f); if (!(c & 0x80)) return v; } throw new Error('vlq'); };
    while (q < fim) {
      tick += vlq();
      if (q >= fim) throw new Error('truncado');
      let s = b[q];
      if (s & 0x80) { q++; if (s < 0xf0) corrido = s; } else { if (!corrido) throw new Error('status'); s = corrido; }
      if (s === 0xff) {
        if (q >= fim) throw new Error('truncado');
        const tipo = b[q++], n = vlq();
        if (q + n > fim) throw new Error('truncado');
        if (tipo === 0x51 && n === 3) tempos.push({ tick, us: (b[q] << 16) | (b[q + 1] << 8) | b[q + 2] });
        else if (tipo === 0x03 && !nome && n) nome = new TextDecoder().decode(b.subarray(q, q + Math.min(n, 120)));
        q += n;
        if (tipo === 0x2f) break;
      } else if (s === 0xf0 || s === 0xf7) { const n = vlq(); q += n; if (q > fim) throw new Error('truncado'); corrido = 0; }
      else {
        const hi = s & 0xf0, ch = s & 15, n = hi === 0xc0 || hi === 0xd0 ? 1 : 2;
        if (q + n > fim) throw new Error('truncado');
        const d1 = b[q], d2 = n === 2 ? b[q + 1] : 0; q += n;
        if (d1 > 127 || d2 > 127) throw new Error('dado');
        if (ch === 9 || (hi !== 0x80 && hi !== 0x90)) continue;
        ev.push({ tick, on: hi === 0x90 && d2 > 0, ch, m: d1, v: d2 / 127 });
      }
    }
  }
  // Tique → segundos, respeitando cada mudança de andamento
  tempos.sort((x, y) => x.tick - y.tick);
  const mapa = [{ tick: 0, s: 0, us: 500000 }];
  for (const t of tempos) {
    const u = mapa[mapa.length - 1], s = u.s + (t.tick - u.tick) * u.us / 1e6 / div;
    if (t.tick === u.tick) u.us = t.us; else mapa.push({ tick: t.tick, s, us: t.us });
  }
  let im = 0;
  const seg = (tick) => {
    if (smpte) return tick / smpte;
    while (im + 1 < mapa.length && mapa[im + 1].tick <= tick) im++;
    while (im > 0 && mapa[im].tick > tick) im--;
    const u = mapa[im]; return u.s + (tick - u.tick) * u.us / 1e6 / div;
  };
  // Junta cada "liga" com o "solta" da mesma tecla no mesmo canal (no mesmo tique, soltar vem antes de ligar)
  ev.sort((x, y) => x.tick - y.tick || x.on - y.on);
  const abertas = new Map(), notas = [];
  let cortou = false;
  for (const e of ev) {
    const k = e.ch * 128 + e.m, t = seg(e.tick);
    if (e.on) { if (!abertas.has(k)) abertas.set(k, []); abertas.get(k).push({ t, v: e.v }); continue; }
    const pilha = abertas.get(k); if (!pilha || !pilha.length) continue;
    const a = pilha.shift();
    if (t > a.t) notas.push({ t: a.t, d: t - a.t, m: e.m, v: a.v });
  }
  const fimS = ev.length ? seg(ev[ev.length - 1].tick) : 0;
  for (const [k, pilha] of abertas) for (const a of pilha) if (fimS > a.t) notas.push({ t: a.t, d: fimS - a.t, m: k % 128, v: a.v }); // nota sem "solta": vai até o fim
  notas.sort((x, y) => x.t - y.t || x.m - y.m);
  const t0 = notas.length ? notas[0].t : 0;
  const ok = [];
  for (const n of notas) {
    if (n.t - t0 >= MIDI_MAX_S || ok.length >= MIDI_MAX_NOTAS) { cortou = true; break; }
    ok.push(n);
  }
  return { notas: ok, nome: nome.replace(/[\u0000-\u001f\u007f]/g, '').trim(), cortou };
}

// Notas do MIDI no formato das notas da IA ({t, d, m, a, o}). Confiança 0,9 e ataque marcado: a limpeza da IA
// (harmônicos, fantasmas, emendas) só mexe em nota fraca ou sem ataque, então nenhuma nota do arquivo é tirada,
// a não ser as de menos de 0,1 s (mesma regra de sempre) e as fora da faixa do instrumento.
export const notasBP = (notas) => notas.map((n) => ({ t: n.t, d: n.d, m: n.m, a: 0.9, o: 1 }));
// Para guardar nas Gravações: [t, d, m] com 3 casas. bpValida confere o que volta do IndexedDB antes de usar.
export const bpGuarda = (bp) => bp.map((n) => [Math.round(n.t * 1000) / 1000, Math.round(n.d * 1000) / 1000, n.m]);
export function bpValida(a) {
  if (!Array.isArray(a) || !a.length || a.length > MIDI_MAX_NOTAS) return null;
  const out = [];
  for (const n of a) {
    if (!Array.isArray(n) || n.length !== 3) return null;
    const [t, d, m] = n;
    if (!Number.isFinite(t) || !Number.isFinite(d) || t < 0 || t > MIDI_MAX_S + 30 || d <= 0 || d > MIDI_MAX_S + 30 || !Number.isInteger(m) || m < 0 || m > 127) return null;
    out.push({ t, d, m, a: 0.9, o: 1 });
  }
  return out;
}
