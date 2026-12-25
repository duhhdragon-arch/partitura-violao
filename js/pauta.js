// Desenho da folha (SVG): pauta, notas, cursor do Ouvir, folha "se escrevendo" e o quadro "Acordes desta música".
import {SR,st,prof,BPS,trEsc,pautaDe,cordas,temTab} from './estado.js';
import {CORDAS,tabDe} from './braco.js';
import {SH,FL,Q,flatKey,nm,chName} from './harmonia.js';
import {$} from './dom.js';
import {TB,kb,corda} from './sintese.js';
import {PK,repUI} from './app.js';

export function render(){
 const A=st.A;if(!A)return;const fl=flatKey(A.key);
 $('kKey').textContent=nm(A.key.r,fl)+(A.key.mi?' menor':' maior');$('kBpm').textContent=A.bpm+' bpm';$('kBars').textContent=A.bars.length+(A.bars.length==1?' compasso':' compassos');$('kTr').textContent=(st.tr>0?'+':'')+st.tr;$('kTrW').hidden=!st.tr;
 $('pinfo').textContent=`Tom ${nm(A.key.r,fl)}${A.key.mi?' menor':' maior'} · ${A.bpm} bpm · ${st.bpb}/4 · ${prof().n}${st.tr?` · transposto ${st.tr>0?'+':''}${st.tr}`:''}`;
 // Voz: grave (mediana das notas abaixo do G3) é escrita uma oitava acima, com o 8 embaixo da clave (como o violão)
 if(st.ins=='voz'){const ms=A.bars.flatMap(b=>b.notes.map(n=>n.m)).sort((a,c)=>a-c);st.vozGrave=ms.length?ms[ms.length>>1]<55:false}
 const I={...prof(),tr:trEsc(),clef:st.ins=='voz'?(st.vozGrave?'g8':'g'):prof().clef},box=$('score'),W=st.printW||Math.max(300,box.clientWidth),per=W<560?2:4,G=8,top=64;
 // Pautas do sistema: violão = sol com 8; teclado = sol (cifra) ou sol + fá (melodia). b = passo diatônico da linha de baixo
 const grand=I.clef=='grand'&&st.mode=='melodia';
 const SV=grand?[{y:top,c:'g',b:30},{y:top+4*G+48,c:'f',b:18}]:I.clef=='f'?[{y:top,c:'f',b:18}]:[{y:top,c:I.clef=='g8'?'g8':'g',b:30}];
 // Tablatura (25/12/2026): 6 linhas embaixo da pauta (a 1ª corda em cima) com a casa no lugar de cada nota. ti = começo de
 // cada compasso na lista tb (uma lista só: a mão anda pela música inteira, não recomeça a cada compasso).
 const tb=temTab()?tabDe(A.bars.flatMap(b=>b.notes.map(n=>evTab(n)))):null,ti=[];if(tb){let q=0;A.bars.forEach(b=>{ti.push(q);q+=b.notes.length})}
 const uy=SV[SV.length-1].y+4*G,ty=uy+50,TG=12,last=tb?ty+5*TG:uy,H=last+(tb?26:54);
 const sys=[];for(let i=0;i<A.bars.length;i+=per)sys.push(A.bars.slice(i,i+per));
 const midY=top+2*G,out=[];
 sys.forEach((bs,si)=>{const lm=si==0?70:44,bw=(W-lm)/per;let g='<g>';
  bs.forEach((b,k)=>{const bi=si*per+k;g+=`<rect class="hl${st.rep&&st.rep.on&&bi>=st.rep.de&&bi<=st.rep.ate?' rp':''}" data-b="${bi}" x="${lm+k*bw}" y="${top-46}" width="${bw}" height="${last-top+(tb?66:86)}" rx="6"/>`});
  SV.forEach(s=>{const bot=s.y+4*G;
   for(let l=0;l<5;l++)g+=`<line x1="0" x2="${lm+bs.length*bw}" y1="${s.y+l*G}" y2="${s.y+l*G}" stroke="currentColor" stroke-width="1"/>`;
   if(s.c=='f')g+=`<text x="4" y="${s.y+G}" font-family="'Noto Music'" font-size="${4*G}">𝄢</text>`;
   else g+=`<text x="4" y="${bot-G}" font-family="'Noto Music'" font-size="${4*G}">𝄞</text>`+(s.c=='g8'?`<text x="12" y="${bot+22}" font-size="10" font-weight="600">8</text>`:'');
   if(si==0)g+=`<text x="40" y="${s.y+2*G-2}" font-family="Archivo" font-weight="800" font-size="19">${st.bpb}</text><text x="40" y="${bot-2}" font-family="Archivo" font-weight="800" font-size="19">4</text>`});
  if(tb){for(let l=0;l<6;l++)g+=`<line class="tbl" x1="0" x2="${lm+bs.length*bw}" y1="${ty+l*TG}" y2="${ty+l*TG}" stroke="currentColor" stroke-width="1"/>`;
   ['T','A','B'].forEach((c,l)=>{g+=`<text x="6" y="${ty+TG*(1.35+l*1.5)}" font-family="Archivo" font-weight="800" font-size="15">${c}</text>`})}
  if(grand)g+=`<line x1="0" x2="0" y1="${top}" y2="${last}" stroke="currentColor" stroke-width="2"/>`;
  g+=`<text x="${lm}" y="${top-34}" font-size="11" fill="var(--mute)">${si*per+1}</text>`;
  bs.forEach((b,k)=>{const bi=si*per+k,x0=lm+k*bw,pad=16,step=(bw-pad*1.5)/st.bpb,X=pos=>x0+pad+pos*step;
   g+=`<line x1="${x0+bw}" x2="${x0+bw}" y1="${top}" y2="${last}" stroke="currentColor" stroke-width="${si==sys.length-1&&k==bs.length-1?3:1.2}"/>`;
   // Áreas de toque, uma por tempo, para corrigir o acorde (desenhadas antes do texto; o texto não recebe clique)
   for(let p=0;p<st.bpb;p++){const c=b.ch.find(c=>c.pos==p);g+=`<rect class="hit" data-b="${bi}" data-p="${p}" x="${X(p)-9}" y="${top-34}" width="${step}" height="28" rx="7" tabindex="0" role="button" aria-label="Compasso ${bi+1}, tempo ${p+1}${c?': '+chName(c.t,fl):''}. Corrigir acorde"/>`}
   // Nome do acorde: fonte menor quando o tempo é estreito (celular com acorde mudando a cada tempo), para não encavalar
   const cf=Math.round(Math.max(10,Math.min(17,step*.55)));
   b.ch.forEach(c=>{if(!c.solo&&(c.t||st.ins!='voz'))g+=`<text x="${X(c.pos)-4}" y="${top-14}" font-family="Archivo" font-weight="800" font-size="${cf}"${c.ed?' style="fill:var(--acc)"':''}>${chName(c.t,fl)}</text>`});
   if(st.mode=='cifra'){for(let p=0;p<st.bpb;p++){const x=X(p)+2;g+=`<line x1="${x-5}" y1="${midY+6}" x2="${x+5}" y2="${midY-6}" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>`}}
   else{let hits='';
    // Espaço vazio da pauta (14/12/2026): tocar acrescenta uma nota ali (tempo pela posição, altura pela linha ou espaço).
    // Fica por baixo das notas; os números (x da posição 0, largura do tempo, linha de baixo) vão nos data- para o clique.
    SV.forEach((s,si2)=>{const y0=si2==0?top-6:s.y-24,y1=s.y+4*G+24;g+=`<rect class="ehit" data-b="${bi}" data-s="${si2}" data-x="${X(0)+4}" data-st="${step}" data-y="${s.y+4*G}" data-bs="${s.b}" x="${X(0)-10}" y="${y0}" width="${x0+bw-X(0)+6}" height="${y1-y0}"/>`});
    b.notes.forEach((nt,j)=>{const s=SV[pautaDe(nt,grand)],x=X(nt.pos)+4,n=note(x,nt,fl,s.y,G,s.b,I.tr);
     g+=nt.ed?`<g style="color:var(--acc)">${n}</g>`:n;
     // Área de toque da nota (05/12/2026): para corrigir a altura ou apagar. Na pauta de cima começa abaixo da área do acorde.
     const w=Math.max(12,Math.min(24,step*.5)),y0=s===SV[0]?top-6:s.y-24,y1=s.y+4*G+24;
     if(tb){const w2=Math.max(16,Math.min(24,step*.5));tb[ti[bi]+j].forEach(t=>{const y=ty+(5-t.c)*TG,tw=t.f>9?17:11;
       g+=`<rect class="tbf" x="${x-tw/2}" y="${y-6}" width="${tw}" height="12"/><text class="tbn" x="${x}" y="${y+4.6}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="13"${nt.ed?' style="fill:var(--acc)"':''}>${t.f}</text>`});
      hits+=`<rect class="nhit" data-b="${bi}" data-n="${j}" data-tab="1" x="${x-w2/2}" y="${ty-9}" width="${w2}" height="${5*TG+18}" rx="5" aria-hidden="true"/>`}
     hits+=`<rect class="nhit" data-b="${bi}" data-n="${j}" x="${x-w/2}" y="${y0}" width="${w}" height="${y1-y0}" rx="5" tabindex="0" role="button" aria-label="Compasso ${bi+1}, nota ${nomesNota(nt.ms||[nt.m],fl)}. Corrigir nota"/>`});g+=hits}});
  out.push(`<svg viewBox="0 0 ${W} ${H}" height="${H}" style="color:var(--ink);--i:${si}" role="group" aria-label="Compassos ${si*per+1} a ${si*per+bs.length}">${g}</g></svg>`)});
 avisoTab(tb&&A.bars.reduce((s,b)=>s+b.notes.reduce((q,n)=>q+(n.ms||[n.m]).length,0),0)-tb.reduce((s,t)=>s+t.length,0));
 box.innerHTML=out.length?out.join(''):'<p>Nada reconhecido.</p>';renderChords(fl);repUI();
 if(st.mode=='melodia'&&!A.bars.some(b=>b.notes.length)&&!BPS.busy&&(st.BP||BPS.fail))$('msg').textContent='Nenhuma nota encontrada.'}
// Um item da tablatura: alturas como soam (com a transposição) e a corda escolhida pela pessoa (nt.cd = {altura: corda})
// Casa e corda que a tablatura dá agora para as notas de um item: [{m, c, f}] (m sem a transposição)
export const tabNota=(b,n)=>{const A=st.A;let q=n;for(let i=0;i<b;i++)q+=A.bars[i].notes.length;return(tabDe(A.bars.flatMap(x=>x.notes.map(evTab)))[q]||[]).map(t=>({...t,m:t.m-st.tr}))};
export const evTab=n=>{const ms=(n.ms||[n.m]).map(m=>m+st.tr);if(!n.cd)return{ms};const cd={};for(const[k,c]of Object.entries(n.cd))cd[+k+st.tr]=c;return{ms,cd}};
function avisoTab(n){const e=$('tabA');if(!e)return;e.hidden=!(n>0);if(n>0)e.textContent=n==1?'1 nota ficou só na pauta: não cabe no braço junto com as outras.':`${n} notas ficaram só na pauta: não cabem no braço junto com as outras.`}
// base = passo diatônico da linha de baixo da pauta (sol: E4 = 30; fá: G2 = 18); tr = semitons para escrever
// Nome de nota com oitava, como aparece escrita (ex.: A4). m = altura real; soma a transposição e a do instrumento.
export const nomeNota=(m,fl)=>{const w=m+st.tr+trEsc();return(fl?FL:SH)[((w%12)+12)%12]+(Math.floor(w/12)-1)};
export const nomesNota=(ms,fl)=>ms.map(m=>nomeNota(m,fl)).join(' ');
export function note(x,nt,fl,top,G,base=30,tr=12){
 const L=fl?[0,1,1,2,2,3,4,4,5,5,6,6]:[0,0,1,1,2,3,3,4,4,5,5,6],bot=top+4*G,Y=k=>bot-(k-base)*G/2;
 // Cada nota vira um passo diatônico (linha/espaço); acorde = várias cabeças na mesma haste
 const H=(nt.ms||[nt.m]).map(m0=>{const m=m0+st.tr+tr,pc=((m%12)+12)%12,oc=Math.floor(m/12)-1;return{s:oc*7+L[pc],acc:[1,3,6,8,10].includes(pc)?(fl?'♭':'♯'):''}}).sort((p,q)=>p.s-q.s);
 const sLo=H[0].s,sHi=H[H.length-1].s,d=nt.dur,open=d>=2,up=(sLo+sHi)/2<base+4;let g='';
 for(let k=base-2;k>=sLo;k-=2)g+=`<line x1="${x-9}" x2="${x+9}" y1="${Y(k)}" y2="${Y(k)}" stroke="currentColor"/>`;
 for(let k=base+10;k<=sHi;k+=2)g+=`<line x1="${x-9}" x2="${x+9}" y1="${Y(k)}" y2="${Y(k)}" stroke="currentColor"/>`;
 // Notas vizinhas (segunda) não cabem uma em cima da outra: a de cima vai para o lado
 let ac=0;H.forEach((h,i)=>{const yy=Y(h.s);h.sh=i>0&&h.s-H[i-1].s<=1&&!H[i-1].sh?(up?10:-10):0;const cx=x+h.sh;
  g+=`<ellipse cx="${cx}" cy="${yy}" rx="5.4" ry="3.9" transform="rotate(-20 ${cx} ${yy})" fill="${open?'none':'currentColor'}" stroke="currentColor" stroke-width="${open?1.6:1}"/>`;
  if(h.acc){g+=`<text x="${x-17-(ac%2)*9}" y="${yy+5}" font-size="15">${h.acc}</text>`;ac++}
  if(d==3||d==1.5)g+=`<circle cx="${x+10+Math.max(0,h.sh)}" cy="${yy-2}" r="1.7" fill="currentColor"/>`});
 const s=up?sLo:sHi,y=Y(s),y2=Y(up?sHi:sLo);
 if(d<4){const sx=up?x+5:x-5,ey=up?y2-28:y2+28;g+=`<line x1="${sx}" x2="${sx}" y1="${y}" y2="${ey}" stroke="currentColor" stroke-width="1.3"/>`;
  if(d<1)g+=`<path d="M${sx} ${ey} q8 ${up?8:-8} 6 ${up?18:-18}" fill="none" stroke="currentColor" stroke-width="1.8"/>`}
 return g}
export function cifraTxt(){const A=st.A;if(!A)return'';const fl=flatKey(A.key);const lines=[];for(let i=0;i<A.bars.length;i+=4)lines.push('| '+A.bars.slice(i,i+4).map(b=>(b.ch.some(c=>c.solo)?'':b.ch.map(c=>chName(c.t,fl)).join(' ')||'%').padEnd(9)).join('| ')+'|');
 return`Tom: ${nm(A.key.r,fl)}${A.key.mi?'m':''} · ${A.bpm} bpm · ${st.bpb}/4\n`+lines.join('\n')}
// Folha "se escrevendo" (sistema por sistema, ~0,5 s cada, em cascata). Só quando chega áudio novo, não ao transpor.
// Se a Folha não está aberta, espera ela abrir.
export function escreve(){if(st.aba&&st.aba!='folha'){st.wrP=true;return}st.wrP=false;const b=$('score');b.classList.remove('wr');void b.offsetWidth;b.classList.add('wr');clearTimeout(st.wrT);st.wrT=setTimeout(()=>b.classList.remove('wr'),2000)}
// Cursor do Ouvir (29/11/2026): uma linha que anda dentro do compasso que está tocando, na mesma escala dos tempos do
// render (pad 16, tempos em bw−24). Ao passar para outra linha da pauta, rola a página até ela (a folha acompanha).
export function cursor(bi,t){const r=bi>=0?document.querySelector('.hl[data-b="'+bi+'"]'):null;
 document.querySelectorAll('.ph').forEach(p=>{if(!r||p.ownerSVGElement!==r.ownerSVGElement)p.remove()});if(!r)return;
 const b=st.A.bars[bi],f=Math.min(1,Math.max(0,(t-b.t0)/((b.t1-b.t0)||1))),x=+r.getAttribute('x')+16+f*(+r.getAttribute('width')-24),sv=r.ownerSVGElement;let p=sv.querySelector('.ph');
 if(!p){p=document.createElementNS('http://www.w3.org/2000/svg','line');p.setAttribute('class','ph');const y=+r.getAttribute('y')+30;p.setAttribute('y1',y);p.setAttribute('y2',y+ +r.getAttribute('height')-50);r.parentNode.appendChild(p);
  if(st.aba=='folha')sv.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
 p.setAttribute('x1',x);p.setAttribute('x2',x)}
// ---- Formas de acorde no violão (casas da 6ª à 1ª corda; -1 = não tocar, 0 = solta)
// Abertas para os acordes comuns; o resto vira pestana na forma de Mi (tônica na 6ª) ou de Lá (tônica na 5ª), a que ficar mais perto da cabeça.
export const ABERTOS={'0:0':[-1,3,2,0,1,0],'0:2':[-1,3,2,3,1,0],'2:0':[-1,-1,0,2,3,2],'2:1':[-1,-1,0,2,3,1],'2:2':[-1,-1,0,2,1,2],'2:3':[-1,-1,0,2,1,1],
 '4:0':[0,2,2,1,0,0],'4:1':[0,2,2,0,0,0],'4:2':[0,2,0,1,0,0],'4:3':[0,2,0,0,0,0],'7:0':[3,2,0,0,0,3],'7:2':[3,2,0,0,0,1],
 '9:0':[-1,0,2,2,2,0],'9:1':[-1,0,2,2,1,0],'9:2':[-1,0,2,0,2,0],'9:3':[-1,0,2,0,1,0],'11:2':[-1,2,1,2,0,2],
 // sus4, 9 (com nona) e dim abertos (14/12/2026)
 '2:4':[-1,-1,0,2,3,3],'4:4':[0,2,2,2,0,0],'9:4':[-1,0,2,2,3,0],'0:5':[-1,3,2,0,3,0],'4:5':[0,2,2,1,0,2],'7:5':[3,2,0,2,0,3],'9:5':[-1,0,2,4,2,0],
 '2:6':[-1,-1,0,1,3,1],'4:6':[0,1,2,0,-1,-1],'9:6':[-1,0,1,2,1,-1]};
export const FORMA_MI=[[0,2,2,1,0,0],[0,2,2,0,0,0],[0,2,0,1,0,0],[0,2,0,0,0,0],[0,2,2,2,0,0],[0,2,2,1,0,2],[0,1,2,0,-1,-1]],
 FORMA_LA=[[-1,0,2,2,2,0],[-1,0,2,2,1,0],[-1,0,2,0,2,0],[-1,0,2,0,1,0],[-1,0,2,2,3,0],[-1,0,2,4,2,0],[-1,0,1,2,1,-1]];
export function forma(r,q){const k=r+':'+q;if(ABERTOS[k])return{f:ABERTOS[k],pest:0};
 const fe=((r-4)%12+12)%12||12,fa=((r-9)%12+12)%12||12,e=fe<=fa;const f=e?fe:fa;
 return{f:(e?FORMA_MI:FORMA_LA)[q].map(v=>v<0?-1:v+f),pest:f}}
// Notas de um acorde para tocar: violão = as cordas da forma (rasgueado); teclado = baixo + acorde na região média
// bx (baixo trocado): no teclado, o baixo é ele; no violão, ele no grave (6ª ou 5ª corda) e a forma do acorde só acima dele
export const notasAcorde=(r,q,bx)=>{if(prof().clef!='g8')return[36+(bx??r),...Q[q].iv.map(i=>60+r+i)];
 const ns=forma(r,q).f.map((v,i)=>v<0?null:CORDAS[i]+v).filter(v=>v!==null);if(bx==null)return ns;const b=40+((bx-4+12)%12);return[b,...ns.filter(m=>m>b)]};
export let somAcorde=null;
export function playChord(r,q,bx){tocaMs(notasAcorde(r,q,bx))}
// Toca notas (MIDI, altura real) no timbre do instrumento: o acorde da correção e a nota da correção de melodia
export function tocaMs(ns){try{st.ctx=st.ctx||new AudioContext();st.ctx.resume();if(somAcorde)try{somAcorde.stop()}catch(e){}
 const vio=cordas(),tim=vio?'':(TB[st.ins]?st.ins:'piano'),x=new Float32Array(Math.round((vio?1.8:1.6)*SR));
 ns.forEach((m,i)=>vio?corda(x,i*Math.round(.022*SR),m,Math.round(1.6*SR),.25,st.ins):kb(x,0,m,Math.round(1*SR),.2,tim));
 let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));if(mx>0)for(let i=0;i<x.length;i++)x[i]*=.45/mx;
 const b=st.ctx.createBuffer(1,x.length,SR);b.copyToChannel(x,0);const s=st.ctx.createBufferSource();s.buffer=b;s.connect(st.ctx.destination);s.start();somAcorde=s}catch(e){}}
export function hearChord(){playChord(PK.r,PK.q,PK.bx)}
// ---- Desenhos (SVG gerado só com números e nomes fixos)
export function svgViolao(r,q){const {f,pest}=forma(r,q),on=f.filter(v=>v>0),base=Math.max(...on)>4?Math.min(...on):1,X=i=>14+i*15,Y=j=>24+j*17;
 let g=`<svg viewBox="0 0 106 116" role="img" aria-label="Posição no violão">`;
 for(let i=0;i<6;i++)g+=`<line x1="${X(i)}" x2="${X(i)}" y1="${Y(0)}" y2="${Y(5)}" stroke="currentColor" stroke-width="1"/>`;
 for(let j=0;j<=5;j++)g+=`<line x1="${X(0)}" x2="${X(5)}" y1="${Y(j)}" y2="${Y(j)}" stroke="currentColor" stroke-width="${j==0&&base==1?4:1}"/>`;
 if(base>1)g+=`<text x="${X(5)+6}" y="${Y(0)+12}" font-size="11" font-weight="700" fill="currentColor">${base}ª</text>`;
 if(pest&&pest>=base){const cs=f.map((v,i)=>v==pest?i:-1).filter(i=>i>=0),y=Y(pest-base)+8.5;g+=`<rect x="${X(cs[0])-5}" y="${y-5}" width="${X(cs[cs.length-1])-X(cs[0])+10}" height="10" rx="5" fill="currentColor"/>`}
 f.forEach((v,i)=>{if(v<0)g+=`<text x="${X(i)}" y="${Y(0)-6}" font-size="11" text-anchor="middle" fill="currentColor">×</text>`;
  else if(v==0)g+=`<circle cx="${X(i)}" cy="${Y(0)-9}" r="3.6" fill="none" stroke="currentColor" stroke-width="1.3"/>`;
  else if(v!=pest)g+=`<circle cx="${X(i)}" cy="${Y(v-base)+8.5}" r="5.4" fill="currentColor"/>`});
 return g+'</svg>'}
// Com baixo trocado, as teclas começam no baixo (a inversão: C/E = Mi Sol Dó)
export function svgTeclado(r,q,bx){const WW=8,BW=5.4,on=new Set(Q[q].iv.map(i=>bx==null?r+i:bx+((r+i-bx)%12+12)%12)),WI=[0,0,1,1,2,3,3,4,4,5,5,6],BL={1:0,3:1,6:3,8:4,10:5};
 let w='',b='';for(let s=0;s<24;s++){const o=Math.floor(s/12),pc=s%12;
  if(!(pc in BL)){const x=(o*7+WI[pc])*WW;w+=`<rect class="kw" x="${x}" y="0" width="${WW}" height="44"/>`;if(on.has(s))w+=`<circle class="kon${s%12==r?' krt':''}" cx="${x+WW/2}" cy="36" r="3.6"/>`}
  else{const x=(o*7+BL[pc]+1)*WW-BW/2;b+=`<rect class="kbk" x="${x}" y="0" width="${BW}" height="27"/>`;if(on.has(s))b+=`<circle class="kon${s%12==r?' krt':''}" cx="${x+BW/2}" cy="21" r="2.6"/>`}}
 return`<svg viewBox="-1 -1 114 47" role="img" aria-label="Teclas do acorde">${w}${b}</svg>`}
// Quadro "Acordes desta música": um cartão por acorde diferente, na ordem em que aparecem (já transpostos)
export function renderChords(fl){const A=st.A,box=$('chd');if(!A)return;const vist=new Set(),L=[];
 A.bars.forEach(b=>b.ch.forEach(c=>{if(!c.t)return;const r=(c.t.r+st.tr+120)%12,bx=c.t.bx!=null&&c.t.bx!==c.t.r?(c.t.bx+st.tr+120)%12:null,k=r+':'+c.t.qi+':'+bx;if(!vist.has(k)){vist.add(k);L.push([r,c.t.qi,bx])}}));
 if(!L.length){box.innerHTML='';return}const vio=prof().clef=='g8',N=fl?FL:SH;
 box.innerHTML=`<h4>Acordes desta música <small>${vio?'posição '+(st.ins=='guitarra'?'na guitarra':'no violão'):'teclas no teclado (laranja = tônica)'} · toque para ouvir</small></h4><div class="chg">`+
  L.map(([r,q,bx])=>{const nome=N[r]+Q[q].s+(bx==null?'':'/'+N[bx]);return`<button type="button" class="cc" data-r="${r}" data-q="${q}" data-x="${bx??''}" aria-label="Ouvir ${nome}"><b>${nome}</b>${vio?svgViolao(r,q):svgTeclado(r,q,bx)}<small>${Q[q].iv.map(i=>N[(r+i)%12]).join(' · ')}${bx==null?'':' · baixo '+N[bx]}</small></button>`}).join('')+'</div>'}
$('chd').addEventListener('click',e=>{const c=e.target.closest('.cc');if(c)playChord(+c.dataset.r,+c.dataset.q,c.dataset.x===''||c.dataset.x==null?null:+c.dataset.x)});
