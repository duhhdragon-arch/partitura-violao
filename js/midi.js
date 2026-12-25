// Exportar MIDI (14/12/2026, ideia 17): a folha vira um arquivo .mid (Standard MIDI File, formato 1) para abrir no MuseScore,
// num programa de música ou no próprio teclado. Núcleo, sem tela: midiDe(A) devolve os bytes.
// O que vai é o que está escrito na folha (com as correções e a transposição), no andamento da folha (A.bpm, constante):
// é uma partitura, não a gravação tocada. Faixas: 0 = condutor (nome, andamento, compasso, tom e o nome de cada acorde
// como marcador); depois Melodia (pauta de cima), Mão esquerda (clave de fá, só se houver) e Acordes (tônica no grave +
// acorde fechado em volta do Dó central). Altura = a que soa (o violão é escrito uma oitava acima, mas soa como está aqui).
import {st} from './estado.js';
import {Q,chName,flatKey} from './harmonia.js';

export const PPQ=480; // tiques por semínima
// Instrumento General MIDI por perfil (número do programa, 0 a 127): para quem abrir ouvir algo parecido
export const GM={piano:0,auto:0,orgao:19,strings:48,pad:89,violao:24,guitarra:27,voz:52,baixo:33};

const vlq=n=>{const b=[n&127];while(n>>=7)b.unshift(128|(n&127));return b};
const txt=s=>[...new TextEncoder().encode(s)];
const meta=(tp,d)=>[0xFF,tp,...vlq(d.length),...d];
// Uma faixa: eventos {t (tique), d (bytes), o (ordem no mesmo tique: desligar nota antes de ligar)}
function faixa(ev){ev.sort((a,b)=>a.t-b.t||a.o-b.o);const out=[];let t=0;
 for(const e of ev){out.push(...vlq(e.t-t),...e.d);t=e.t}
 out.push(0,...meta(0x2F,[]));return[0x4D,0x54,0x72,0x6B,out.length>>>24&255,out.length>>>16&255,out.length>>>8&255,out.length&255,...out]}
// Armadura: quantos ♯ (+) ou ♭ (−) tem o tom maior (ou o relativo maior do menor), com a escrita que a folha usa
export function armadura(key,fl){const R=((key.r+st.tr+(key.mi?3:0))%12+12)%12;
 const M={0:0,7:1,2:2,9:3,4:4,11:5,5:-1,10:-2,3:-3,8:-4};return R in M?M[R]:R==6?(fl?-6:6):(fl?-5:7)}
const nota=(ev,ch,m,t0,t1,v)=>{m=Math.max(0,Math.min(127,Math.round(m)));if(t1<=t0)return;
 ev.push({t:t0,o:1,d:[0x90|ch,m,v]},{t:t1,o:0,d:[0x80|ch,m,0]})};

export function midiDe(A,nome='Ouvido Fino'){
 const bpb=st.bpb,fl=flatKey(A.key),tr=st.tr,T=b=>Math.round(b*PPQ),bar=i=>i*bpb*PPQ,fim=bar(A.bars.length);
 const prog=GM[st.ins]??0,progAc=st.ins=='voz'||st.ins=='baixo'?0:prog; // voz e baixo: acordes no piano
 // 0: condutor
 const us=Math.round(6e7/A.bpm); // microssegundos por semínima
 const c0=[{t:0,o:0,d:meta(3,txt(nome))},{t:0,o:0,d:meta(0x51,[us>>>16&255,us>>>8&255,us&255])},
  {t:0,o:0,d:meta(0x58,[bpb,2,24,8])},{t:0,o:0,d:meta(0x59,[armadura(A.key,fl)&255,A.key.mi?1:0])}];
 // Acordes: cada acorde vale até o próximo; compasso vazio continua o anterior; solo (sem acompanhamento) e "—" calam
 const ac=[],seg=[];let cur=null,t0=0;
 const troca=(t,c)=>{if(cur)seg.push({t0,t1:t,c:cur});cur=c;t0=t};
 A.bars.forEach((b,i)=>{if(b.ch.some(c=>c.solo)){troca(bar(i),null);return}
  for(const c of [...b.ch].sort((p,q)=>p.pos-q.pos)){const t=bar(i)+T(c.pos);if(c.t&&cur&&cur.r==c.t.r&&cur.qi==c.t.qi&&cur.bx==c.t.bx)continue;troca(t,c.t||null)}});
 troca(fim,null);
 for(const s of seg){const r=((s.c.r+tr)%12+12)%12,iv=Q[s.c.qi].iv;
  c0.push({t:s.t0,o:2,d:meta(6,txt(chName(s.c,fl)))});
  const rb=s.c.bx!=null?((s.c.bx+tr)%12+12)%12:r;nota(ac,2,(rb>=4?36:48)+rb,s.t0,s.t1,72); // baixo (tônica ou o do C/E), de Mi2 a Ré#3
  for(const i of iv)nota(ac,2,55+((r+i-7)%12+12)%12,s.t0,s.t1,64)} // acorde fechado de Sol3 a Fá#4
 // Notas da folha, pauta de cima e de baixo (sf = 1: clave de fá)
 const mel=[],esq=[];A.bars.forEach((b,i)=>b.notes.forEach(n=>{const a=bar(i)+T(n.pos),z=a+T(n.dur);
  for(const m of n.ms||[n.m])nota(n.sf===1?esq:mel,n.sf===1?1:0,m+tr,a,z,n.ed?90:84)}));
 const F=[faixa(c0)],cab=(n,ch,p)=>[{t:0,o:0,d:meta(3,txt(n))},{t:0,o:0,d:[0xC0|ch,p]}];
 if(mel.length)F.push(faixa([...cab('Melodia',0,prog),...mel]));
 if(esq.length)F.push(faixa([...cab('Mão esquerda',1,prog),...esq]));
 if(ac.length)F.push(faixa([...cab('Acordes',2,progAc),...ac]));
 const h=[0x4D,0x54,0x68,0x64,0,0,0,6,0,1,0,F.length,PPQ>>8,PPQ&255];
 return{bytes:new Uint8Array([...h,...F.flat()]),notas:(mel.length+esq.length)/2,acordes:seg.length,faixas:F.length-1}}
