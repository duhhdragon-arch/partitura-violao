// A folha vira MusicXML (14/12/2026, ideias 3/9/17): o formato que o MuseScore (e o Finale, o Sibelius, o Dorico) abre com
// as claves, a armadura, o compasso, a cifra em cima e as notas. Núcleo (sem tela). Diferente do MIDI, aqui vão os NOMES dos
// acordes (C/E, Csus4…) como cifra de verdade e a escrita com ♯/♭ do tom, não só as alturas.
// Alturas: a que SOA (com a transposição da tela). Violão, voz grave e baixo usam clave com 8 embaixo (clef-octave-change −1),
// que é como o MusicXML diz "escrito uma oitava acima do som", igual à folha do app.
// Ritmo: 2 divisões por semínima (a folha só tem meios tempos). Nota que passaria da próxima é cortada nela; buraco vira pausa.
// Texto que vem do usuário (o título) é escapado: um "<" no nome não vira marcação.
import {st,prof,trEsc,pautaDe} from './estado.js';
import {Q,SH,FL,flatKey} from './harmonia.js';
import {armadura} from './midi.js';
import {FIG} from './melodia.js'; // as figuras da folha: 4, 3, 2, 1½, 1, ½ tempo

const DIV=2,TIPO={4:['whole',0],3:['half',1],2:['half',0],1.5:['quarter',1],1:['quarter',0],.5:['eighth',0]};
export const xmlEsc=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
// Nome de nota → step/alter (C# = C +1, Db = D −1)
const grafia=(pc,fl)=>{const n=(fl?FL:SH)[((pc%12)+12)%12];return{s:n[0],a:n[1]=='#'?1:n[1]=='b'?-1:0}};
const tom=(m,fl)=>{const p=grafia(m,fl);return`<pitch><step>${p.s}</step>${p.a?`<alter>${p.a}</alter>`:''}<octave>${Math.floor(m/12)-1}</octave></pitch>`};
// Tipo de acorde no MusicXML (kind) e o texto que o programa mostra
const KIND=[['major',''],['minor','m'],['dominant','7'],['minor-seventh','m7'],['suspended-fourth','sus4'],['major','9'],['diminished','dim']];
function cifra(t,pos,fl){const r=t.r+st.tr,p=grafia(r,fl),[k,txt]=KIND[t.qi]||KIND[0];
 let x=`<harmony print-frame="no"><root><root-step>${p.s}</root-step>${p.a?`<root-alter>${p.a}</root-alter>`:''}</root><kind text="${xmlEsc(txt)}">${k}</kind>`;
 if(t.bx!=null&&t.bx!==t.r){const b=grafia(t.bx+st.tr,fl);x+=`<bass><bass-step>${b.s}</bass-step>${b.a?`<bass-alter>${b.a}</bass-alter>`:''}</bass>`}
 if(Q[t.qi]&&Q[t.qi].s=='9')x+=`<degree><degree-value>9</degree-value><degree-alter>0</degree-alter><degree-type>add</degree-type></degree>`;
 return x+(pos?`<offset>${Math.round(pos*DIV)}</offset>`:'')+`</harmony>`}
const pausa=(d,v,stf)=>{const[t,dot]=TIPO[d];return`<note><rest/><duration>${d*DIV}</duration><voice>${v}</voice><type>${t}</type>${dot?'<dot/>':''}${stf?`<staff>${stf}</staff>`:''}</note>`};
// Pausas de d tempos a partir de pos: no contratempo, primeiro uma de colcheia até o tempo; depois a maior figura que cabe
function pausas(pos,d,v,stf){let x='';while(d>1e-9){const f=pos%1>1e-9?.5:FIG.find(f=>f<=d+1e-9)||.5;x+=pausa(f,v,stf);d-=f;pos+=f}return x}
// Uma pauta de um compasso: notas (acorde = várias com <chord/>) e pausas nos buracos
function pauta(ns,bpb,v,stf,fl){if(!ns.length)return{cont:0,x:`<note><rest measure="yes"/><duration>${bpb*DIV}</duration><voice>${v}</voice>${stf?`<staff>${stf}</staff>`:''}</note>`};
 const g=new Map();for(const n of ns){const k=n.pos;if(!g.has(k))g.set(k,{pos:k,dur:n.dur,ms:[]});const e=g.get(k);e.dur=Math.max(e.dur,n.dur);e.ms.push(...(n.ms||[n.m]))}
 const L=[...g.values()].sort((a,b)=>a.pos-b.pos);let x='',t=0,cont=0;
 L.forEach((e,i)=>{if(e.pos>=bpb)return;if(e.pos>t+1e-9)x+=pausas(t,e.pos-t,v,stf);const fim=Math.min(bpb,i+1<L.length?L[i+1].pos:bpb,e.pos+e.dur);
  const d=FIG.find(f=>f<=fim-e.pos+1e-9)||.5,[tp,dot]=TIPO[d],ms=[...new Set(e.ms)].sort((a,b)=>a-b);
  ms.forEach((m,j)=>{x+=`<note>${j?'<chord/>':''}${tom(m+st.tr,fl)}<duration>${d*DIV}</duration><voice>${v}</voice><type>${tp}</type>${dot?'<dot/>':''}${stf?`<staff>${stf}</staff>`:''}</note>`;cont++});
  t=e.pos+d});
 if(t<bpb-1e-9)x+=pausas(t,bpb-t,v,stf);return{x,cont}}

// hoje: data de codificação (o teste passa uma fixa)
export function xmlDe(A,nome='Ouvido Fino',hoje=new Date().toISOString().slice(0,10)){
 const fl=flatKey(A.key),bpb=st.bpb,P=prof(),temNotas=A.bars.some(b=>b.notes.length);
 const grand=P.clef=='grand'&&st.ins!='voz'&&temNotas,oit=P.clef=='g8'||P.clef=='f'||st.ins=='voz'&&trEsc()==12;
 const clave=P.clef=='f'?['F',4]:['G',2];
 let notas=0,acordes=0,cur=null;
 const med=A.bars.map((b,i)=>{let x=`<measure number="${i+1}">`;
  if(i==0){x+=`<attributes><divisions>${DIV}</divisions><key><fifths>${armadura(A.key,fl)}</fifths><mode>${A.key.mi?'minor':'major'}</mode></key><time><beats>${bpb}</beats><beat-type>4</beat-type></time>`;
   x+=grand?`<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>`
    :`<clef><sign>${clave[0]}</sign><line>${clave[1]}</line>${oit?'<clef-octave-change>-1</clef-octave-change>':''}</clef>`;
   x+=`</attributes><direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${A.bpm}</per-minute></metronome></direction-type><sound tempo="${A.bpm}"/></direction>`}
  // Cifra: o acorde que muda (compasso vazio continua o anterior, sem repetir o nome); solo e "—" não escrevem nada
  if(!b.ch.some(c=>c.solo))for(const c of [...b.ch].sort((p,q)=>p.pos-q.pos)){if(!c.t){cur=null;continue}
   if(cur&&cur.r==c.t.r&&cur.qi==c.t.qi&&cur.bx==c.t.bx&&c.pos>0)continue;x+=cifra(c.t,c.pos,fl);cur=c.t;acordes++}else cur=null;
  if(grand){const a=pauta(b.notes.filter(n=>pautaDe(n,true)==0),bpb,1,1,fl),z=pauta(b.notes.filter(n=>pautaDe(n,true)==1),bpb,5,2,fl);
   x+=a.x+`<backup><duration>${bpb*DIV}</duration></backup>`+z.x;notas+=a.cont+z.cont}
  else{const a=pauta(b.notes,bpb,1,0,fl);x+=a.x;notas+=a.cont}
  if(i==A.bars.length-1)x+=`<barline location="right"><bar-style>light-heavy</bar-style></barline>`;
  return x+`</measure>`});
 const xml=`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0"><work><work-title>${xmlEsc(nome)}</work-title></work><identification><encoding><software>Ouvido Fino</software><encoding-date>${hoje}</encoding-date></encoding></identification>
<part-list><score-part id="P1"><part-name>${xmlEsc(P.n)}</part-name></score-part></part-list>
<part id="P1">
${med.join('\n')}
</part></score-partwise>
`;
 return{xml,notas,acordes}}
