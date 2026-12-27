// Andamento e batidas (autocorrelação, grade do metrônomo, rastreador de andamento variável).
import {FPS,PRE,ATQ,st,prof} from './estado.js';

// Notas exatas (MIDI, 27/12/2026): a hora de cada tecla é conhecida, então o ritmo sai delas, e não do som gerado. Um pico por
// nota no quadro do seu ataque (nota grave pesa mais: costuma cair no tempo); com contagem, o tempo 1 também é conhecido.
// Todo timbre é lido como o piano (wC 0): a demora do pad ou do strings é do som, não de quem toca.
export const exatas=()=>!!st.BP&&st.BP.length>0&&st.BP.every(q=>q.x);
function fluxoNotas(n){const o=new Float32Array(n),poe=(f,v)=>{f=Math.max(0,f);const i=Math.floor(f);for(let k=i-1;k<=i+2;k++)if(k>=0&&k<n)o[k]+=v*Math.max(0,1-Math.abs(k-f)/2)};
 for(const q of st.BP)poe(q.t*FPS-ATQ,q.m<60?1.6:1);for(let i=0;i<n;i++)o[i]=Math.sqrt(o[i]);
 if(st.grid)poe((PRE+(st.grid.lat||0))*FPS-ATQ,3);return o}
export function beatsOf(F){
 const X=exatas(),P=X?{...prof(),wC:0}:prof(),o=X?fluxoNotas(F.flux.length):F.flux,n=o.length,e=new Float32Array(n);
 for(let i=0;i<n;i++){let m=0,c=0;for(let j=Math.max(0,i-16);j<=Math.min(n-1,i+16);j++){m+=o[j];c++}e[i]=Math.max(0,o[i]-m/c)}
 let sd=0;for(const v of e)sd+=v*v;sd=Math.sqrt(sd/n)||1;for(let i=0;i<n;i++)e[i]/=sd;
 // Timbres sem ataque (pad, strings, órgão): soma a "novidade harmônica" (quanto o acorde mudou) ao envelope de ataques
 if(P.wC>0){const u=F.chroma.map(c=>{const h=Math.hypot(...c)||1;return c.map(v=>v/h)});let mr=0;for(const v of F.rms)mr=Math.max(mr,v);
  const nv=new Float32Array(n),W=4,a=new Float32Array(12),b=new Float32Array(12);
  for(let i=W;i+W<=n;i++){a.fill(0);b.fill(0);for(let j=0;j<W;j++)for(let k=0;k<12;k++){a[k]+=u[i+j][k];b[k]+=u[i-1-j][k]}let d=0;for(let k=0;k<12;k++)d+=a[k]*b[k];
   nv[i]=Math.max(0,1-d/((Math.hypot(...a)*Math.hypot(...b))||1))*Math.min(1,F.rms[i]/(.1*mr||1))}
  let sv=0;for(const v of nv)sv+=v*v;sv=Math.sqrt(sv/n)||1;for(let i=0;i<n;i++)e[i]+=P.wC*nv[i]/sv}
 const lo=Math.round(FPS*60/190),hi=Math.round(FPS*60/55),r=new Float32Array(hi*Math.max(2,st.bpb)+1);
 for(let l=lo;l<r.length;l++){let s=0;for(let i=0;i+l<n;i++)s+=e[i]*e[i+l];r[l]=s/Math.max(1,n-l)}
 // Pente: com wC>0 também conta a periodicidade em 2 batidas e em 1 compasso (trocas de acorde por compasso)
 let L=0,best=-1;for(let l=lo;l<=hi;l++){let s=r[l]+(P.wC>0?.5*r[2*l]+.5*r[st.bpb*l]:0);const bpm=60*FPS/l;s*=Math.exp(-.5*(Math.log2(bpm/105)/.9)**2);if(s>best){best=s;L=l}}
 // Gravou com contagem: o andamento de partida é conhecido, não precisa adivinhar
 if(st.grid)L=FPS*60/st.grid.bpm;
 L*=st.lagMul;L=Math.max(6,Math.min(L,FPS*2.4));
 const b=[];let one=-1;
 if(st.grid&&st.grid.met&&P.wC>=1){
  // Metrônomo + pad/strings/órgão: o acorde novo demora a crescer, então vale alinhar as batidas onde a troca de acorde
  // aparece (rastreador de Ellis 2007 com o período do metrônomo fixo), não no clique exato
  const cs=new Float32Array(n),bp=new Int32Array(n).fill(-1);
  for(let t=0;t<n;t++){let bv=-1e9,bi=-1;for(let p=Math.max(0,t-Math.round(2*L));p<=t-Math.round(L/2);p++){const v=cs[p]-400*Math.log((t-p)/L)**2;if(v>bv){bv=v;bi=p}}
   if(bi>=0&&bv>0){cs[t]=e[t]+bv;bp[t]=bi}else cs[t]=e[t]}
  let t=n-1,bv=-1;for(let i=Math.max(0,n-Math.round(L));i<n;i++)if(cs[i]>bv){bv=cs[i];t=i}
  while(t>=0){b.push(t);t=bp[t]}
 }else if(st.grid&&st.grid.met){
  // Metrônomo + piano/violão: as batidas SÃO os cliques, e o app sabe quando cada um tocou (o 1º depois da
  // contagem fica PRE s depois do início da gravação). Falta só o atraso do som (alto-falante + microfone, ou fone
  // Bluetooth). O navegador informa uma estimativa (grid.lat); procura ± 1/4 de tempo em volta dela e fica com o atraso
  // que mais coincide com os ataques na grade de COLCHEIAS (tempo e contratempo quase com o mesmo peso). Comparar só
  // com os tempos deixava uma melodia sincopada puxar a grade meio tempo. Em quadros, o clique de PRE s fica em
  // PRE*FPS-ATQ (ver ATQ).
  // Atraso medido nos cliques da contagem (grid.med): confia nele e só ajusta ±40 ms
  const c0=PRE*FPS-ATQ,spb=L/FPS,ctr=Math.min(st.grid.med?.7:.4,Math.max(0,st.grid.lat??.06)),w=st.grid.med?.04:Math.max(.04,Math.min(.15,spb/4-1/FPS));
  const E=f=>{f=Math.round(f);return f<0||f>=n?0:Math.max(e[f],f>0?e[f-1]:0,f+1<n?e[f+1]:0)},k0=a=>-Math.floor((c0+a*FPS)/L);
  let best=-1,off=ctr;
  for(let a=ctr-w;a<=ctr+w+1e-9;a+=1/FPS){let sc=0;for(let k=k0(a);;k++){const f=c0+a*FPS+k*L;if(f>=n)break;sc+=1.25*E(f)+E(f+L/2)}if(sc>best){best=sc;off=a}}
  // Salvaguarda para atraso mal informado (alguns fones Bluetooth): se a grade meio tempo ao lado tem ataque em quase
  // todo tempo (80%+) e a escolhida em quase nenhum (20%-), a estimativa estava muito errada. Melodia sincopada não
  // chega nisso (sempre tem nota nos dois lugares); batida de violão ou acorde fora do lugar chega.
  const fr=a=>{let c=0,t=0;for(let k=k0(a);;k++){const f=c0+a*FPS+k*L;if(f>=n)break;t++;if(E(f)>=1)c++}return c/Math.max(1,t)},f0=fr(off);
  if(f0<=.2)for(const alt of[off-spb/2,off+spb/2])if(alt>=-.05&&alt<=.5&&fr(alt)>=.8){off=alt;break}
  // Tempo um pouquinho antes do início da gravação (atraso pequeno) fica no quadro 0, para o compasso 1 não pular um tempo
  for(let k=k0(off)-1;;k++){const f=Math.round(c0+off*FPS+k*L);if(f>=n)break;if(f>=-L/2)b.push(Math.max(0,f))}
  one=Math.max(0,Math.round(c0+off*FPS)); // quadro do 1º clique depois da contagem = tempo 1 do compasso 1
  b.reverse();
 }else{
  // Sem metrônomo, quem toca acelera e desacelera. O estado é (quadro, intervalo da última batida): o intervalo pode mudar
  // aos poucos de uma batida para a outra (custo LAM por mudança) e paga pouco (MU) por se afastar do andamento inicial.
  // Pad/strings/órgão quase só têm "ataque" quando o acorde muda: aí o passo é o compasso inteiro (U tempos), dividido igual.
  const U=P.wC>=1?st.bpb:1,Lu=L*U;
  const pA=Math.max(6,Math.round(Lu*.78)),pB=Math.round(Lu*1.3),NP=pB-pA+1,LAM=60,MU=U>1?10:st.grid?4:2;
  const D=new Float32Array(n*NP),bk=new Int16Array(n*NP).fill(-1),lg=new Float32Array(NP),pr=new Float32Array(NP);
  for(let j=0;j<NP;j++){lg[j]=Math.log(pA+j);pr[j]=MU*Math.log((pA+j)/Lu)**2}
  for(let t=0;t<n;t++)for(let j=0;j<NP;j++){const tp=t-pA-j;let bv=0,bj=-1;
   if(tp>=0){const o=tp*NP;for(let q=0;q<NP;q++){const v=D[o+q]-LAM*(lg[j]-lg[q])**2;if(v>bv){bv=v;bj=q}}}
   D[t*NP+j]=e[t]-pr[j]+bv;bk[t*NP+j]=bj}
  let t=n-1,j=0,bv=-1e9;for(let i=Math.max(0,n-Math.round(Lu));i<n;i++)for(let q=0;q<NP;q++)if(D[i*NP+q]>bv){bv=D[i*NP+q];t=i;j=q}
  const u=[];while(t>=0&&j>=0){u.push(t);const q=bk[t*NP+j];t-=pA+j;j=q}
  u.reverse();
  for(let i=0;i<u.length;i++){const w=i+1<u.length?u[i+1]-u[i]:0;b.push(u[i]);for(let k=1;w&&k<U;k++)b.push(Math.round(u[i]+k*w/U))}
  b.reverse();
 }
 b.reverse();
 // Andamento mostrado = média da música (quem acelera e desacelera fica com o andamento médio)
 // (com metrônomo + piano/violão o andamento é o do metrônomo: o 1º tempo, preso no quadro 0, encurtaria a média)
 const per=st.grid&&st.grid.met&&P.wC<1||b.length<2?L:(b[b.length-1]-b[0])/(b.length-1);
 // Completa para trás com o intervalo das primeiras batidas (não o do meio da música)
 const p0=b.length>1?b[1]-b[0]:per;while(b[0]-p0>=0)b.unshift(b[0]-p0);
 return{beats:b,per,bpm:Math.round(60*FPS/per),one:one<0?-1:b.indexOf(one)}}
