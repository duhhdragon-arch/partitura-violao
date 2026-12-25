// Progressões do treino de ouvido com ritmo (19/12/2026, tio: "o acorde é estático; quando muda para o outro, já não dá
// mais para ter percepção se aquilo era uma progressão; teria que ter um ritmo"). Antes: 4 acordes batidos uma vez, 1,3 s
// cada, sempre na posição fundamental. Agora: contagem, um compasso por acorde, baixo + piano em levada, bateria leve
// opcional, inversões que andam pouco (condução de vozes) e sequências que se usam de verdade, em vez de graus soltos.
// Não toca na tela. Nada gravado: piano/violão do sintese.js e as levadas da bateria do app.
import {SR} from './estado.js';
import {kb,pluck,corda,clickAt} from './sintese.js';
import {passo,rit,sala} from './bateria.js';

// Graus: 0 I, 1 ii, 2 iii, 3 IV, 4 V, 5 vi. Fácil: todas as 8 possíveis com I, IV e V sem repetir em seguida.
export const PG_SEQ=[
 ['0340','0304','0343','0430','0434','0403','0404','0303'],
 ['0453','0534','0514','0345','0354','0134','0140','0314','0435','0543','0145','0531','0530','0513','0541','0350'],
 ['0234','0253','0254','0251','0231','0230','0235','0325','0321','0425','0423','0523','0524','0453','0534','0514','0134','0314']]
 .map(l=>l.map(s=>[...s].map(Number)));
const PG_LIVRE=.3; // no difícil, 3 em 10 são sorteio solto: conhecer as comuns não basta, tem que ouvir
export function pgSorteia(nv,ant){const L=PG_SEQ[nv]||PG_SEQ[0],rn=n=>Math.floor(Math.random()*n);let G;
 do{if(nv==2&&Math.random()<PG_LIVRE){G=[0];while(G.length<4){const g=rn(6);if(g!==G[G.length-1])G.push(g)}}else G=[...L[rn(L.length)]]}while(ant&&G.join()==ant.join()); // nunca a mesma duas vezes seguidas
 return G}

// Treino dos erros (20/12/2026): só o I e os dois graus que a pessoa troca, os dois sempre presentes. Se um deles já é o I,
// entra o V (ou o IV) para sobrar o que sortear. 3 acordes possíveis em vez de 6: a atenção fica na diferença entre os dois.
export const pgFocoPool=(a,b)=>{const P=[...new Set([0,a,b])];if(P.length<3)P.push(P.includes(4)?3:4);return P.sort((x,y)=>x-y)};
export function pgSorteiaFoco(a,b,ant){const P=pgFocoPool(a,b),L=[];
 for(const x of P)for(const y of P)for(const z of P){const G=[0,x,y,z];if(x!=0&&y!=x&&z!=y&&G.includes(a)&&G.includes(b)&&(!ant||G.join()!=ant.join()))L.push(G)}
 return L[Math.floor(Math.random()*L.length)]}

// Levadas. Uma casa por passo, como na bateria (X forte, x normal, o fraco). bx = baixo (a tônica); md = mão direita (o
// acorde); ar = dedilhado (1 a 3 = nota do acorde, da grave para a aguda). bat = ritmo da bateria; tp = tempos por acorde;
// sub = passos por tempo; ct = cliques da contagem por tempo. No 6/8 o tempo é a semínima pontuada.
export const PG_LEV=[
 {id:'pop',n:'Pop 4/4',bpm:96,bat:'pop',tp:4,sub:4,ct:1,bx:'X.....x.x.......',md:'X...x...x...x...'},
 {id:'rock',n:'Rock 4/4',bpm:112,bat:'rock',tp:4,sub:2,ct:1,bx:'X...x...',md:'Xoxoxoxo'},
 {id:'b68',n:'Balada 6/8',bpm:50,bat:'b68',tp:2,sub:3,ct:3,bx:'X..x..',md:'X.....',ar:'.23123'},
 {id:'valsa',n:'Valsa 3/4',bpm:104,bat:'valsa',tp:3,sub:2,ct:1,bx:'X.....',md:'o.x.x.'}];
export const pgLev=id=>PG_LEV.find(l=>l.id===id)||PG_LEV[0];
export const PG_BMIN=40,PG_BMAX=160;
export const pgBpm=(v,l)=>{v=Math.round(+v);return v>=PG_BMIN&&v<=PG_BMAX?v:l.bpm};

// Condução de vozes: acs = [{r: classe da tônica, mi}] → [{b: baixo, v: [3 notas]}]. O baixo é sempre a tônica (Sol2 a
// Fá♯3). A mão direita fica entre Lá3 e Mi5, na inversão que menos anda a partir do acorde anterior.
export function pgVozes(acs){let ant=null;return acs.map(a=>{const pcs=[0,a.mi?3:4,7].map(i=>(a.r+i)%12);let m=null,mc=1e9;
 for(let lo=57;lo<=69;lo++){if(!pcs.includes(lo%12))continue;const v=[lo];for(let n=lo+1;v.length<3;n++)if(pcs.includes(n%12))v.push(n);if(v[2]>76)continue;
  const c=(ant?v.reduce((s,x,i)=>s+Math.abs(x-ant[i]),0):0)+Math.abs(v[1]-65)*(ant?.15:1);if(c<mc){mc=c;m=v}}
 ant=m;return{b:43+((a.r-43)%12+12)%12,v:m}})}

const PG_F={X:1,x:.78,o:.5};
// Piano (ou violão) da progressão, sem a contagem: mono na taxa SR. Cada nota é sintetizada uma vez e copiada.
export function pgPiano(vozes,l,bpm,vio){const ps=60/bpm/l.sub,np=l.tp*l.sub,N=vozes.length*np,x=new Float32Array(Math.ceil((N*ps+1.2)*SR)),cache=new Map();
 const nota=(passoI,m,len,amp,atr=0)=>{const n=Math.round(len*SR),k=m+'|'+n;let y=cache.get(k);
  if(!y){y=new Float32Array(n+Math.ceil(.1*SR));vio=='guitarra'?corda(y,0,m,n,1,vio):vio?pluck(y,0,m,n,1):kb(y,0,m,n,1,'piano');cache.set(k,y)}
  const t=Math.round((passoI*ps+atr)*SR);for(let i=0;i<y.length&&t+i<x.length;i++)x[t+i]+=amp*y[i]};
 // duração: até o próximo toque da mesma linha, dentro do compasso (o acorde nunca invade o seguinte)
 const ate=(s,i)=>{let j=i+1;while(j<np&&s[j]=='.')j++;return j-i};
 vozes.forEach(({b,v},c)=>{
  for(let i=0;i<np;i++){const q=c*np+i,fb=PG_F[l.bx[i]],fm=PG_F[l.md[i]],a=l.ar&&+l.ar[i];
   if(fb)nota(q,b,ate(l.bx,i)*ps*.96,.3*fb);
   if(fm)v.forEach((m,j)=>nota(q,m,ate(l.md,i)*ps*(l.sub==2&&l.id=='rock'?.85:.95),.16*fm,vio?j*.012:0));
   if(a)nota(q,v[a-1],(np-i)*ps*.95,.17)}
 });
 let mx=0;for(const s of x)mx=Math.max(mx,Math.abs(s));if(mx>0){const g=.5/mx;for(let i=0;i<x.length;i++)x[i]*=g}return x}

// Bateria da progressão: passo() do bateria.js com ganho e sala próprios (seco 0,3 + envio 0,7 para a sala, sem o grave),
// nt tempos a partir de t0 em c. Não usa o volume do cartão Bateria.
function pgBatAgenda(c,dest,t0,l,bs,nt){const d=c.createGain(),hp=c.createBiquadFilter(),a=c.createGain();d.gain.value=.3;hp.type='highpass';hp.frequency.value=90;a.gain.value=.7; // leve, com um pouco de sala
 d.connect(dest);d.connect(hp);hp.connect(a);try{const cv=c.createConvolver();cv.buffer=sala(c);a.connect(cv);cv.connect(dest)}catch(e){}
 const r=rit(l.bat);for(let q=0;q<nt;q++)for(let k=0;k<r.sub;k++)passo(c,d,t0+q*bs+k*bs/r.sub,q,k,r.beats,r)}

// Agenda tudo em c AO VIVO a partir de t0 (só a reserva, para navegador sem OfflineAudioContext; o app usa pgPronto).
// Devolve os tempos em segundos desde t0: ini = fim da contagem, ac = começo de cada acorde, dur = fim do som; e para().
export function pgToca(c,dest,t0,vozes,{lev,bpm,bat,vio}){const l=pgLev(lev),bs=60/bpm,ini=l.tp*bs,bar=l.tp*bs,o=c.createGain();o.connect(dest);
 for(let i=0;i<l.tp*l.ct;i++)clickAt(c,t0+i*bs/l.ct,i==0,i%l.ct?.12:.3,o);
 const x=pgPiano(vozes,l,bpm,vio),b=c.createBuffer(1,x.length,SR);b.copyToChannel(x,0);const s=c.createBufferSource();s.buffer=b;s.connect(o);s.start(t0+ini);
 if(bat)pgBatAgenda(c,o,t0+ini,l,bs,vozes.length*l.tp);
 return{ini,ac:vozes.map((_,i)=>ini+i*bar),dur:ini+vozes.length*bar+.3,para:pgPara(c,o,s)}}
const pgPara=(c,o,s)=>()=>{const t=c.currentTime;o.gain.setValueAtTime(1,t);o.gain.linearRampToValueAtTime(0,t+.03);setTimeout(()=>{try{s.stop()}catch(e){}o.disconnect()},60)};

// ---- Pronto antes de tocar (19/12/2026, o autor no Android: "o som está picotando, como se não tivesse carregado").
// Agendada ao vivo, a progressão punha ~250 sons de bateria (osciladores, ruídos, filtros) e a sala (ConvolverNode) no
// gráfico de áudio de uma vez só; num celular mais fraco o processamento de áudio perde o prazo e o som sai em pedaços.
// Agora tudo (contagem, piano ou violão, bateria com a sala) é gerado num OfflineAudioContext, na taxa do aparelho, e o
// app toca UM buffer só. A bateria não depende dos acordes: um ciclo da levada (com o rabo da sala) é gerado uma vez por
// ritmo e andamento e repetido (a sala é linear, então somar os ciclos dá o mesmo som). Guardados os últimos prontos:
// "Ouvir de novo" sai na hora.
const PG_RABO=1.8; // s depois do último toque: a sala some em 1,2 s e o bumbo mais longo dura 0,4 s
const pgCache=(max)=>{const m=new Map();return(k,f)=>{let v=m.get(k);if(v){m.delete(k);m.set(k,v);return v}
 v=f();m.set(k,v);v.catch(()=>m.delete(k));while(m.size>max)m.delete(m.keys().next().value);return v}};
const pgCic=pgCache(4),pgMix=pgCache(2);
// Um ciclo da levada da bateria (r.beats tempos) + o rabo, em estéreo: AudioBuffer na taxa sr
export function pgBatCiclo(sr,lev,bpm){const l=pgLev(lev),bs=60/bpm,r=rit(l.bat);
 return pgCic([sr,l.id,bpm].join('|'),()=>{const c=new OfflineAudioContext(2,Math.ceil((r.beats*bs+PG_RABO)*sr),sr);pgBatAgenda(c,c.destination,0,l,bs,r.beats);return c.startRendering()})}
// A progressão inteira num buffer só (estéreo, taxa sr). Promessa de {buf, ini, ac, dur} (tempos como os do pgToca).
export function pgPronto(sr,vozes,{lev,bpm,bat,vio}){const l=pgLev(lev);bat=!!bat;vio=vio=='guitarra'?vio:!!vio;
 return pgMix(JSON.stringify([sr,l.id,bpm,bat,vio,vozes]),async()=>{const bs=60/bpm,ini=l.tp*bs,bar=l.tp*bs,nt=vozes.length*l.tp,r=rit(l.bat),dur=ini+vozes.length*bar+.3;
  const D=bat&&nt%r.beats==0?await pgBatCiclo(sr,l.id,bpm):null,c=new OfflineAudioContext(2,Math.ceil((ini+nt*bs+PG_RABO)*sr),sr),o=c.destination;
  for(let i=0;i<l.tp*l.ct;i++)clickAt(c,i*bs/l.ct,i==0,i%l.ct?.12:.3,o);
  const x=pgPiano(vozes,l,bpm,vio),b=c.createBuffer(1,x.length,SR);b.copyToChannel(x,0);const s=c.createBufferSource();s.buffer=b;s.connect(o);s.start(ini);
  if(D)for(let q=0;q<nt;q+=r.beats){const d=c.createBufferSource();d.buffer=D;d.connect(o);d.start(ini+q*bs)}
  else if(bat)pgBatAgenda(c,o,ini,l,bs,nt); // levada que não fecha o ciclo no fim (não acontece com as de hoje)
  return{buf:await c.startRendering(),ini,ac:vozes.map((_,i)=>ini+i*bar),dur}})}
// Toca o que o pgPronto fez: uma fonte só no contexto do app. Devolve o mesmo que o pgToca.
export function pgTocaPronto(c,dest,t0,{buf,ini,ac,dur}){const o=c.createGain(),s=c.createBufferSource();o.connect(dest);s.buffer=buf;s.connect(o);s.start(t0);
 return{ini,ac,dur,para:pgPara(c,o,s)}}
