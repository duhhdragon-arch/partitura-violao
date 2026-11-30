{
const SR=22050,N=4096,HOP=512,FPS=SR/HOP;
const PRE=.12; // segundos de áudio mantidos antes do fim da contagem (quem entra um pouco adiantado não perde o ataque)
// O quadro i analisa o som de i*HOP até i*HOP+N. Como o volume é comprimido (log), o ataque de uma nota já aparece no
// envelope de ataques quando ela entra na janela: o pico fica ATQ quadros (~150 ms) ANTES da hora real da nota.
// Medido com violão, piano e órgão sintetizados. Serve para converter segundos <-> quadros de batida.
const ATQ=6.5;
// Nome do acorde com as notas da IA: IA_W = quanto do chroma vem das notas (o resto vem do áudio); IA_MEL = peso das
// notas a partir do C4 (melodia) em relação às de baixo (mão esquerda / baixo do violão)
const IA_W=.6,IA_MEL=.3;
// Solo sem acompanhamento (tio, 29/11/2026: "nessa parte não tem harmonia, só que o aplicativo tenta uma harmonia").
// Com as notas da IA, um tempo só tem acompanhamento se duas notas diferentes soam juntas em pelo menos SOLO_F dele.
// Uma nota sozinha de piano tem oitava, quinta e terça nos harmônicos, e o chroma do áudio "vê" um acorde que não existe.
const SOLO_F=.35;
// Tom pelas notas (perfis de Krumhansl-Kessler), usado quando a música é quase toda solo e não há acordes para contar
const KK=[[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17]];
function tomNotas(ok){const h=new Float32Array(12);for(const q of ok)h[q.m%12]+=q.d*q.a;let best=-2,key=null;
 const cor=(a,b)=>{const ma=a.reduce((s,v)=>s+v)/12,mb=b.reduce((s,v)=>s+v)/12;let s=0,sa=0,sb=0;for(let i=0;i<12;i++){s+=(a[i]-ma)*(b[i]-mb);sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2}return s/Math.sqrt(sa*sb||1)};
 // Nota fora da escala do tom desconta (a melodia do tio em Lá maior tinha Ré natural e o perfil sozinho deu Mi maior)
 const tot=h.reduce((s,v)=>s+v)||1,ESC=[[0,2,4,5,7,9,11],[0,2,3,5,7,8,10,11]];
 for(let r=0;r<12;r++)for(let mi=0;mi<2;mi++){let fora=0;for(let i=0;i<12;i++)if(!ESC[mi].includes((i-r+12)%12))fora+=h[i];
  const c=cor(h,KK[mi].map((_,i)=>KK[mi][(i-r+12)%12]))-2*fora/tot;if(c>best){best=c;key={r,mi:!!mi}}}return key}
const $=id=>document.getElementById(id);
const SH=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],FL=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const Q=[{s:'',iv:[0,4,7],b:0},{s:'m',iv:[0,3,7],b:0},{s:'7',iv:[0,4,7,10],b:-.04},{s:'m7',iv:[0,3,7,10],b:-.04}];
const TPL=[];Q.forEach((q,qi)=>{for(let r=0;r<12;r++){const v=new Float32Array(12);q.iv.forEach((i,j)=>[0,0,7,0,4].forEach((o,hh)=>v[(r+i+o)%12]+=(j==0?1:.85)*.6**hh));let n=Math.hypot(...v);TPL.push({r,qi,v:v.map(x=>x/n),b:q.b})}});
// Perfis de instrumento. clef: 'g8' (sol com 8, soa oitava abaixo) | 'grand' (pauta dupla do teclado)
// tr: semitons somados para escrever; lo/hi: faixa MIDI do pitch; wC: peso das trocas de acorde no ritmo; pen: penalidade Viterbi
const INS={
 violao:{n:'Violão',clef:'g8',tr:12,lo:40,hi:88,wC:0,pen:.12},
 piano:{n:'Piano',clef:'grand',tr:0,lo:36,hi:96,wC:.4,pen:.12},
 orgao:{n:'Órgão',clef:'grand',tr:0,lo:36,hi:96,wC:1.2,pen:.15},
 strings:{n:'Strings',clef:'grand',tr:0,lo:36,hi:96,wC:2,pen:.18},
 pad:{n:'Pad',clef:'grand',tr:0,lo:36,hi:96,wC:2,pen:.18}};
let saved=null;try{saved=localStorage.getItem('partitura.ins')}catch(e){}
const okIns=k=>Object.prototype.hasOwnProperty.call(INS,k);
let svMode=null;try{svMode=localStorage.getItem('partitura.mode')}catch(e){}
let st={mode:svMode=='melodia'?'melodia':'cifra',tr:0,bpb:4,buf:null,F:null,A:null,lagMul:1,ctx:null,src:null,t0:0,raf:0,ins:okIns(saved)?saved:'piano',BP:null,lastKb:'piano',demo:false,pre:''};
const prof=()=>INS[st.ins];

function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a),h=len>>1;for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<h;k++){const p=i+k,q=p+h,tr=re[q]*cr-im[q]*ci,ti=re[q]*ci+im[q]*cr;re[q]=re[p]-tr;im[q]=im[p]-ti;re[p]+=tr;im[p]+=ti;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}}

function frames(x){
 const P=prof(),win=new Float32Array(N).map((_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
 const nF=Math.max(1,Math.floor((x.length-N)/HOP)+1),lo=Math.floor(55*N/SR),hi=Math.ceil(1760*N/SR);
 const pc=new Int8Array(hi+1),w=new Float32Array(hi+1);
 for(let k=lo;k<=hi;k++){const m=69+12*Math.log2(k*SR/N/440),r=Math.round(m);pc[k]=((r%12)+12)%12;w[k]=Math.cos((m-r)*Math.PI)**2}
 const chroma=[],rms=new Float32Array(nF),band=new Float32Array(nF),flux=new Float32Array(nF),pitch=new Int16Array(nF).fill(-1);
 const re=new Float32Array(N),im=new Float32Array(N),mag=new Float32Array(N/2),prev=new Float32Array(hi+1);
 for(let f=0;f<nF;f++){const o=f*HOP;let s=0;for(let i=0;i<N;i++){const v=x[o+i]||0;s+=v*v;re[i]=v*win[i];im[i]=0}rms[f]=Math.sqrt(s/N);fft(re,im);
  for(let k=0;k<N/2;k++)mag[k]=Math.hypot(re[k],im[k]);
  const c=new Float32Array(12);let fl=0,tot=0;
  for(let k=lo;k<=hi;k++){const lm=Math.log1p(mag[k]*10),d=lm-prev[k];if(d>0)fl+=d;prev[k]=lm;c[pc[k]]+=mag[k]*w[k];tot+=mag[k]}
  flux[f]=fl;band[f]=tot;chroma.push(c);
  const sal=m=>{const f0=440*2**((m-69)/12);let sa=0;for(let h=1;h<=6;h++){const k=Math.round(h*f0*N/SR);if(k+1>=N/2)break;sa+=Math.max(mag[k-1],mag[k],mag[k+1])/Math.sqrt(h)}return sa};
  let best=0,bm=-1;for(let m=P.lo;m<=P.hi;m++){const sa=sal(m);if(sa>best){best=sa;bm=m}}
  if(bm>0)for(const d of[24,19,12])if(bm-d>=P.lo&&sal(bm-d)>=.75*best){bm-=d;break}
  if(tot>0&&best/tot>.06)pitch[f]=bm}
 return{chroma,rms,band,flux,pitch,nF}}

function beatsOf(F){
 const P=prof(),o=F.flux,n=o.length,e=new Float32Array(n);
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

function analyse(){
 const F=st.F,{beats,per,bpm,one}=beatsOf(F),n=F.nF;
 let mx=0,mb=0;for(const v of F.rms)mx=Math.max(mx,v);for(const v of F.band)mb=Math.max(mb,v);const thr=mx*.06,thrB=mb*.04;
 const em=[],sil=[];
 // Timbres lentos (wC ≥ 1): o acorde novo demora a crescer, então ignora os primeiros 40% de cada batida
 const skip=prof().wC>=1?.4:0,ia=st.BP?st.BP.filter(n=>n.a>=.3&&n.d>=.1):null,ok=st.BP?limpaIA():null;
 // Tempo com acompanhamento: em pelo menos SOLO_F dele (amostra a cada 20 ms) soam duas notas diferentes que foram tocadas
 // juntas (ataques a menos de 60 ms), ou um baixo (abaixo de C4; no violão, de E3) com outra nota uma quinta ou mais acima.
 // Só "soar junto" não basta: na melodia com pedal (ou corda soando) a nota anterior ainda soa quando a próxima entra.
 const BX=prof().clef=='g8'?52:60,par=(p,q)=>p.m%12!=q.m%12&&(Math.abs(p.t-q.t)<.06||Math.min(p.m,q.m)<BX&&Math.abs(p.m-q.m)>=7);
 const acc=beats.map((b,i)=>{if(!ok)return true;const t0=(b+ATQ)/FPS,t1=((i+1<beats.length?beats[i+1]:b+per)+ATQ)/FPS;let k=0,c=0;
  // Tempo em que a IA quase não ouviu nota (pad abrindo devagar, por exemplo) não é julgado: fica o acorde do áudio
  let sn=0;for(let t=t0;t<t1;t+=.02){c++;const S=ok.filter(q=>q.t<=t&&t<q.t+q.d);if(S.length)sn++;if(S.some((p,j)=>S.some((q,l)=>l>j&&par(p,q))))k++}return sn<SOLO_F*c||k>=SOLO_F*c});
 beats.forEach((b,i)=>{const e=Math.min(n,i+1<beats.length?beats[i+1]:b+per);const c=new Float32Array(12);let r=0;const f0=b+Math.floor((e-b)*skip);let rb=0;for(let f=f0;f<e;f++){for(let k=0;k<12;k++)c[k]+=F.chroma[f][k];r+=F.rms[f];rb+=F.band[f]}r/=Math.max(1,e-f0);rb/=Math.max(1,e-f0);
  // Silêncio: pouca energia no total ou na faixa dos acordes (o clique agudo do metrônomo sozinho conta como silêncio)
  const q=r<thr||rb<thrB;sil.push(q);let m=Math.max(...c)||1;let cn=c.map(v=>v/m);
  // Com as notas da IA (Melodia já aberta): mistura um chroma feito das notas tocadas, com a mão esquerda (abaixo do C4)
  // pesando mais que a melodia. No áudio, a nota da melodia pesa igual ao acompanhamento (tio, 28/11/2026: F com Ré
  // na melodia virava Dm7, Bb com Mi na melodia virava "Am Gm").
  // Só quando há nota grave no tempo: com só a melodia (sem acompanhamento) as notas da IA não dizem qual é o acorde.
  if(ia){const t0=(f0+ATQ)/FPS,t1=(e+ATQ)/FPS,ci=new Float32Array(12);let lo=0;for(const n of ia){const o=Math.min(t1,n.t+n.d)-Math.max(t0,n.t);if(o>0){ci[n.m%12]+=o/(t1-t0)*n.a*(n.m<60?1:IA_MEL);if(n.m<60)lo=1}}
   const mi=Math.max(...ci);if(lo&&mi>0)cn=cn.map((v,k)=>(1-IA_W)*v+IA_W*ci[k]/mi)}
  const nn=Math.hypot(...cn)||1;em.push(TPL.map(t=>{let s=0;for(let k=0;k<12;k++)s+=t.v[k]*cn[k];return s/nn+t.b}).concat([q?1.2:0]))});
 const S=TPL.length+1,P=prof().pen;let sc=em[0]?em[0].slice():[],bk=[];
 for(let i=1;i<em.length;i++){let bi=0;for(let s=1;s<S;s++)if(sc[s]>sc[bi])bi=s;const ns=[],nb=[];for(let s=0;s<S;s++){const sw=sc[bi]-P;if(sc[s]>=sw){ns.push(sc[s]+em[i][s]);nb.push(s)}else{ns.push(sw+em[i][s]);nb.push(bi)}}sc=ns;bk.push(nb)}
 const path=new Array(em.length);if(em.length){let s=0;for(let k=1;k<S;k++)if(sc[k]>sc[s])s=k;for(let i=em.length-1;i>=0;i--){path[i]=s;if(i>0)s=bk[i-1][s]}}
 const cnt=new Float32Array(TPL.length);path.forEach(s=>{if(s<TPL.length)cnt[s]++});
 const ci=(r,mi)=>{let s=0;for(let q=0;q<4;q++)s+=cnt[q*12+((r%12)+12)%12]*((q%2==1)==mi?1:0);return s};
 let key={r:0,mi:false},kb=-1;for(let r=0;r<12;r++){const dia=ci(r,false)+ci(r+2,true)+ci(r+4,true)+ci(r+5,false)+ci(r+7,false)+ci(r+9,true);
  const mj=dia+.6*ci(r,false)+.2*ci(r+7,false),mn=dia+.6*ci(r+9,true)+ci(r+4,false);
  if(mj>kb){kb=mj;key={r,mi:false}}if(mn>kb){kb=mn;key={r:(r+9)%12,mi:true}}}
 let b0=path.findIndex(s=>s<TPL.length);if(b0<0)b0=0;
 // Com contagem, o tempo 1 é a batida mais perto do fim da contagem (o áudio começa PRE s antes dela), mesmo que ele espere para entrar
 // Com metrônomo o tempo 1 é conhecido (o 1º clique depois da contagem); só com contagem, é a batida mais perto dele
 if(st.grid){if(st.grid.met&&one>=0)b0=one;else{const f0=PRE*FPS-ATQ+(st.grid.lat||0)*FPS;b0=0;for(let i=1;i<beats.length&&i<st.bpb;i++)if(Math.abs(beats[i]-f0)<Math.abs(beats[b0]-f0))b0=i}}
 let last=path.length-1;while(last>b0&&path[last]==TPL.length)last--;
 // Cauda: um compasso final com até meia barra só repetindo o acorde anterior é o som morrendo, não um compasso novo
 // ...a não ser que o leitor de notas da Melodia tenha achado um ataque forte ali (o acorde foi tocado de novo)
 const tocou=(i,j)=>!!st.BP&&st.BP.some(q=>{const f=q.t*FPS-ATQ;return q.a>=.55&&f>=beats[i]-2&&f<(j+1<beats.length?beats[j+1]:beats[beats.length-1]+per)});
 const rem=(last-b0+1)%st.bpb;if(rem>0&&rem<=st.bpb/2&&last-rem>=b0&&path.slice(last-rem+1,last+1).every(s=>s==path[last-rem])&&!tocou(last-rem+1,last))last-=rem;
 const bt=i=>((i<beats.length?beats[i]:beats[beats.length-1]+(i-beats.length+1)*per)+ATQ)/FPS;
 // Tempo de solo não ganha acorde novo: antes do acompanhamento entrar no compasso fica sem nome; depois, o acorde só continua.
 // Compasso inteiro de solo: marca solo (sem nome na pauta; em branco no Repertório, e não "%", que repetiria o anterior).
 let nSom=0,nSolo=0;
 const bars=[];for(let i=b0;i<=last;i+=st.bpb){const ch=[];let pv=-1,so=0;for(let k=0;k<st.bpb;k++){const s=path[i+k];if(s===undefined)break;
  if(s<TPL.length){nSom++;if(!acc[i+k]){nSolo++;so++;continue}if(s!==pv)ch.push({pos:k,t:TPL[s]})}else if(k==0)ch.push({pos:0,t:null});pv=s}
  if(so&&ch.every(c=>!c.t))ch.splice(0,9,{pos:0,t:null,solo:true});bars.push({t0:bt(i),t1:bt(i+st.bpb),ch,notes:[]})}
 if(ok&&ok.length>=4&&nSolo>nSom/2)key=tomNotas(ok)||key;
 const beatPos=f=>{let lo=0,hi=beats.length-1;if(f<=beats[0])return(f-beats[0])/per;if(f>=beats[hi])return hi+(f-beats[hi])/per;while(hi-lo>1){const m=(lo+hi)>>1;if(beats[m]<=f)lo=m;else hi=m}return lo+(f-beats[lo])/(beats[hi]-beats[lo])};
 if(st.BP)notasIA(bars,beatPos,b0,ok);else if(BPS.fail){
 const fx=F.flux,on=[];for(let i=1;i<n-1;i++){let m=0,c=0;for(let j=Math.max(0,i-20);j<=Math.min(n-1,i+20);j++){m+=fx[j];c++}if(fx[i]>1.6*m/c&&fx[i]>=fx[i-1]&&fx[i]>=fx[i+1]&&F.rms[i+1]>thr&&(!on.length||i-on[on.length-1]>4))on.push(i)}
 on.push(n);for(let k=0;k+1<on.length;k++){const a=on[k];let e=on[k+1];const h={};let v=0;for(let f=a+2;f<e;f++){if(F.rms[f]<thr){e=f;break}if(F.pitch[f]>0){h[F.pitch[f]]=(h[F.pitch[f]]||0)+1;v++}}
  if(v<3)continue;let m=-1,bc=0;for(const q in h)if(h[q]>bc){bc=h[q];m=+q}if(bc<v*.4)continue;
  const s=Math.round(beatPos(a)*2)/2-b0,d=Math.max(.5,Math.round((beatPos(e)-beatPos(a))*2)/2),bi=Math.floor(s/st.bpb);
  if(bars[bi]){const pos=s-bi*st.bpb,nt=bars[bi].notes;if(!nt.length||nt[nt.length-1].pos!=pos)nt.push({pos,dur:Math.min(d,st.bpb-pos),m})}}}
 st.A={bars,bpm,key};st.edits=0;render()}

// ---- Melodia com IA: Basic Pitch (Spotify, Apache-2.0) lê várias notas ao mesmo tempo (as duas mãos do piano, o acorde no fim da frase).
// Os ~2 MB (TensorFlow.js + modelo, em bp/) só são baixados quando a Melodia é aberta, e o áudio não sai do aparelho.
// Sem WebGL (aparelho muito antigo) a IA ficaria lenta demais: aí volta para o método simples, de uma nota por vez.
const BPS={busy:false,fail:false};
const carregaJS=src=>new Promise((ok,err)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=()=>err(new Error(src));document.head.appendChild(e)});
async function melodiaIA(){
 if(st.mode!='melodia'||!st.buf||st.BP||BPS.busy||BPS.fail)return;const buf=st.buf;BPS.busy=true;
 try{$('msg').textContent='Preparando o leitor de notas (na primeira vez demora um pouco)…';
  if(!window.BasicPitch){await carregaJS('bp/tf.min.js');await carregaJS('bp/basic-pitch.js')}
  await tf.ready();if(tf.getBackend()!='webgl')throw new Error('sem WebGL');
  const ns=await BasicPitch.transcrever(buf,'bp/model.json',p=>{if(st.buf===buf)$('msg').textContent=`Lendo as notas… ${Math.round(p*100)}%`});
  // Refazer a análise com as notas da IA não pode apagar os acordes corrigidos à mão (nem os que voltaram de "Gravações")
  if(st.buf===buf){const ed=st.edits&&st.A?{ch:st.A.bars.map(b=>b.ch),n:st.edits}:null;st.BP=ns;analyse();
   if(ed&&ed.ch.length==st.A.bars.length){st.A.bars.forEach((b,i)=>{b.ch=ed.ch[i]});st.edits=ed.n;render()}
   $('msg').textContent=st.A.bars.some(b=>b.notes.length)?'Pronto. Notas lidas com IA: confira ouvindo.':'Não encontrei notas nesta gravação.'}
 }catch(e){
  // Sem WebGL: o aparelho não dá conta, usa o método simples de vez. Outro erro (em geral sem internet na 1ª vez):
  // usa o método simples agora e tenta a IA de novo na próxima vez que a Melodia for aberta.
  BPS.fail=/WebGL/.test(e.message)?'webgl':'rede';if(st.F)analyse();
  $('msg').textContent=BPS.fail=='webgl'?'Este aparelho não roda o leitor de notas com IA. A melodia saiu pelo método simples (uma nota por vez).':'Não consegui baixar o leitor de notas (precisa de internet na primeira vez, uns 2 MB). Por enquanto a melodia saiu pelo método simples; abra a Melodia de novo com internet.'}
 finally{BPS.busy=false;if(st.buf!==buf)melodiaIA()}}
// Duração escrita: a maior figura que cabe (semibreve, mínima pontuada, mínima, semínima pontuada, semínima, colcheia)
const FIG=[4,3,2,1.5,1,.5],fig=d=>FIG.find(f=>f<=d+1e-6)||.5;
function limpaIA(){
 const I=prof();
 // Limpeza. Faixa: violão E2–E6; teclado, o piano inteiro (A0–C8). Notas com menos de 0,1 s saem.
 // A IA dá "a" (confiança): o que foi tocado fica acima de ~0,55. Abaixo disso aparecem os harmônicos de uma nota
 // grave (oitava, 12ª, duas oitavas… acima dela, mais curtos que ela) e repetições da nota que ainda soa.
 // Nota fraca só fica se não for harmônico e se for forte o bastante (0,5) ou começar junto com uma nota forte
 // durando quase tanto quanto ela (nota de acorde tocada mais baixinho).
 const lo=I.clef=='g8'?I.lo:21,hi=I.clef=='g8'?I.hi:108;
 // As batidas estão em quadros do envelope de ataques, que fica ATQ quadros adiantado: t segundos = quadro t*FPS-ATQ
 // (sem isso as notas caíam ~150 ms atrasadas e às vezes meio tempo depois).
 const fq=t=>t*FPS-ATQ,fx=st.F.flux;
 // Houve um ataque de verdade no áudio perto de t? (pico de fluxo 1,6× acima da média local, como no método simples)
 const ataque=t=>{const c=Math.round(fq(t));let mx=0,m=0,k=0;for(let i=Math.max(0,c-20);i<=Math.min(fx.length-1,c+20);i++){m+=fx[i];k++;if(Math.abs(i-c)<=2)mx=Math.max(mx,fx[i])}return mx>1.6*m/Math.max(1,k)};
 // Nota que emenda numa nota igual sem ataque novo (no modelo ou no áudio) é a mesma nota continuando:
 // a IA às vezes quebra em duas uma nota longa enquanto o som decai
 // O ataque no áudio pode ser de OUTRA nota começando ali (tio, 27/11/2026: A4 seguia soando e o ataque do E5 fez o A4
 // parecer tocado de novo). Se a continuação é bem mais fraca que o começo e outra nota começa junto, é a mesma nota.
 const junto=(q,p)=>q.a<.5&&q.a<=p.a-.15&&st.BP.some(o=>o.m!=q.m&&Math.abs(o.t-q.t)<.03);
 const lig=[];st.BP.slice().sort((p,q)=>p.t-q.t).forEach(q=>{const p=lig.find(p=>p.m==q.m&&Math.abs(p.t+p.d-q.t)<.06);if(p&&(q.o===0||!ataque(q.t)||junto(q,p)))p.d=Math.max(p.d,q.t+q.d-p.t);else lig.push({...q,d0:q.d})});
 const ns=lig.filter(q=>q.d>=.1&&q.m>=lo&&q.m<=hi);
 // (harmônico compara as durações de antes da emenda: é o primeiro trecho de cada nota que decai junto)
 // Ou: uma oitava acima, fraca (< 0,4), começando logo depois de uma nota bem mais forte (gravação real do tio:
 // A4 0,79 → A5 0,33). Começar depois evita pegar nota de acorde, que começa junto.
 const harm=q=>ns.some(h=>h!==q&&[12,19,24,28,31].includes(q.m-h.m)&&h.t<=q.t+.05&&h.t+h.d>=q.t+.05&&h.a>q.a&&(q.d0<.6*h.d0||q.m-h.m==12&&q.a<.4&&h.a>=q.a+.3&&h.t<q.t-.02));
 // Fantasma abaixo (gravação real do tio, 27/11/2026): a IA às vezes "ouve" uma nota uma ou duas oitavas abaixo da que
 // foi tocada, começando junto e bem mais fraca (D5 0,74 → D4 0,40; A4 → A3 0,25–0,44). No teclado ela caía na clave de fá.
 const sub=q=>ns.some(h=>h!==q&&[12,24].includes(h.m-q.m)&&Math.abs(h.t-q.t)<.08&&h.a>=q.a+.15);
 // Fantasma acima (gravação real do tio, 28/11/2026, piano pela caixa de som no microfone do celular): o 2º/3º harmônico
 // do baixo da mão esquerda vira nota na clave de sol, DURANDO O MESMO TANTO que o baixo (C3 0,64–0,74 → C4 0,37–0,48 em
 // quase todo compasso). Fraca (< 0,5), 0,12 abaixo de uma nota que já soa uma oitava abaixo. Só a oitava: com 12ª e
 // duas oitavas, no mesmo áudio, saía o C5 da melodia (0,44), que entrou junto com C3 (0,59) e F3 (0,69).
 const sup=q=>q.a<.5&&ns.some(h=>h!==q&&q.m-h.m==12&&h.t<=q.t+.08&&h.t+h.d>=q.t+.05&&h.a>=q.a+.12);
 // Órgão (tio, 29/11/2026: "o órgão tem mesmo um som dobrado"): as drawbars somam tubos de 4' (oitava), 2⅔' (12ª) e 2'
 // (duas oitavas) a cada tecla, e a IA lê esses tubos como notas, quase tão fortes quanto a tecla. Teste com órgão
 // sintetizado: ~1 nota inventada por nota tocada, quase todas +12/+19. Assinatura: começa junto (60 ms), dura 60–120% da
 // nota de baixo e não é mais forte que ela (12ª e duas oitavas: 0,15 mais fraca; o G4 de um acorde em cima do baixo C3
 // ficava só ~0,1 abaixo e saía junto). Só no timbre Órgão (no piano, oitava tocada junto é comum e fica).
 const tubo=q=>st.ins=='orgao'&&ns.some(h=>h!==q&&[12,19,24].includes(q.m-h.m)&&Math.abs(h.t-q.t)<.06&&q.d0>=.6*h.d0&&q.d0<=1.2*h.d0&&q.a<=h.a+(q.m-h.m==12?.05:-.15));
 return ns.filter(q=>!tubo(q)).filter(q=>q.a>=.55||!harm(q)&&!sub(q)&&!sup(q)&&(q.a>=.5||ns.some(g=>g!==q&&g.a>=.6&&Math.abs(g.t-q.t)<.08&&q.d>=.5*g.d)))}
function notasIA(bars,beatPos,b0,ok){
 const I=prof(),grand=I.clef=='grand',fq=t=>t*FPS-ATQ;
 // Cada pauta (mão direita/esquerda no teclado) tem o próprio ritmo; notas que começam juntas viram acorde.
 const P=[[],[]];ok.forEach(q=>{const s=Math.round(beatPos(fq(q.t))*2)/2-b0;if(s<0)return;P[grand&&q.m+I.tr<60?1:0].push({s,e:beatPos(fq(q.t+q.d))-b0,m:q.m})});
 P.forEach((arr,sf)=>{const G=new Map();arr.forEach(q=>{if(!G.has(q.s))G.set(q.s,[]);G.get(q.s).push(q)});
  const ks=[...G.keys()].sort((a,b)=>a-b);
  ks.forEach((s,i)=>{const bi=Math.floor(s/st.bpb);if(!bars[bi])return;const g=G.get(s),pos=s-bi*st.bpb,nx=i+1<ks.length?ks[i+1]:Infinity;
   const d=fig(Math.min(Math.round(Math.max(...g.map(q=>q.e))*2)/2-s,nx-s,st.bpb-pos));
   const ms=[...new Set(g.map(q=>q.m))].sort((a,b)=>a-b);bars[bi].notes.push({pos,dur:d,m:ms[ms.length-1],ms,sf})})});
 bars.forEach(b=>b.notes.sort((a,c)=>a.pos-c.pos))}

const flatKey=k=>{const r=(k.r+st.tr+120)%12;return k.mi?[2,7,0,5,10,3].includes(r):[5,10,3,8,1,6].includes(r)};
const nm=(r,fl)=>(fl?FL:SH)[(r+st.tr+120)%12];
const chName=(t,fl)=>t?nm(t.r,fl)+Q[t.qi].s:'—';

function render(){
 const A=st.A;if(!A)return;const fl=flatKey(A.key);
 $('kKey').textContent=nm(A.key.r,fl)+(A.key.mi?' menor':' maior');$('kBpm').textContent=A.bpm+' bpm';$('kBars').textContent=A.bars.length;$('kTr').textContent=(st.tr>0?'+':'')+st.tr;
 $('nowT').textContent=$('ttl').textContent;$('nowS').textContent=`Tom ${nm(A.key.r,fl)}${A.key.mi?' menor':' maior'} · ${A.bpm} bpm · ${A.bars.length} compassos`;
 $('pinfo').textContent=`Tom ${nm(A.key.r,fl)}${A.key.mi?' menor':' maior'} · ${A.bpm} bpm · ${st.bpb}/4 · ${prof().n}${st.tr?` · transposto ${st.tr>0?'+':''}${st.tr}`:''}`;
 const I=prof(),box=$('score'),W=st.printW||Math.max(300,box.clientWidth),per=W<560?2:4,G=8,top=64;
 // Pautas do sistema: violão = sol com 8; teclado = sol (cifra) ou sol + fá (melodia). b = passo diatônico da linha de baixo
 const grand=I.clef=='grand'&&st.mode=='melodia';
 const SV=grand?[{y:top,c:'g',b:30},{y:top+4*G+48,c:'f',b:18}]:[{y:top,c:I.clef=='g8'?'g8':'g',b:30}];
 const last=SV[SV.length-1].y+4*G,H=last+54;
 const sys=[];for(let i=0;i<A.bars.length;i+=per)sys.push(A.bars.slice(i,i+per));
 const midY=top+2*G,out=[];
 sys.forEach((bs,si)=>{const lm=si==0?70:44,bw=(W-lm)/per;let g='<g>';
  bs.forEach((b,k)=>{const bi=si*per+k;g+=`<rect class="hl" data-b="${bi}" x="${lm+k*bw}" y="${top-46}" width="${bw}" height="${last-top+86}" rx="6"/>`});
  SV.forEach(s=>{const bot=s.y+4*G;
   for(let l=0;l<5;l++)g+=`<line x1="0" x2="${lm+bs.length*bw}" y1="${s.y+l*G}" y2="${s.y+l*G}" stroke="currentColor" stroke-width="1"/>`;
   if(s.c=='f')g+=`<text x="4" y="${s.y+G}" font-family="'Noto Music'" font-size="${4*G}">𝄢</text>`;
   else g+=`<text x="4" y="${bot-G}" font-family="'Noto Music'" font-size="${4*G}">𝄞</text>`+(s.c=='g8'?`<text x="12" y="${bot+22}" font-size="10" font-weight="600">8</text>`:'');
   if(si==0)g+=`<text x="40" y="${s.y+2*G-2}" font-family="Archivo" font-weight="800" font-size="19">${st.bpb}</text><text x="40" y="${bot-2}" font-family="Archivo" font-weight="800" font-size="19">4</text>`});
  if(grand)g+=`<line x1="0" x2="0" y1="${top}" y2="${last}" stroke="currentColor" stroke-width="2"/>`;
  g+=`<text x="${lm}" y="${top-34}" font-size="11" fill="var(--mute)">${si*per+1}</text>`;
  bs.forEach((b,k)=>{const bi=si*per+k,x0=lm+k*bw,pad=16,step=(bw-pad*1.5)/st.bpb,X=pos=>x0+pad+pos*step;
   g+=`<line x1="${x0+bw}" x2="${x0+bw}" y1="${top}" y2="${last}" stroke="currentColor" stroke-width="${si==sys.length-1&&k==bs.length-1?3:1.2}"/>`;
   // Áreas de toque, uma por tempo, para corrigir o acorde (desenhadas antes do texto; o texto não recebe clique)
   for(let p=0;p<st.bpb;p++){const c=b.ch.find(c=>c.pos==p);g+=`<rect class="hit" data-b="${bi}" data-p="${p}" x="${X(p)-9}" y="${top-34}" width="${step}" height="28" rx="7" tabindex="0" role="button" aria-label="Compasso ${bi+1}, tempo ${p+1}${c?': '+chName(c.t,fl):''}. Corrigir acorde"/>`}
   // Nome do acorde: fonte menor quando o tempo é estreito (celular com acorde mudando a cada tempo), para não encavalar
   const cf=Math.round(Math.max(10,Math.min(17,step*.55)));
   b.ch.forEach(c=>{if(!c.solo)g+=`<text x="${X(c.pos)-4}" y="${top-14}" font-family="Archivo" font-weight="800" font-size="${cf}"${c.ed?' style="fill:var(--acc)"':''}>${chName(c.t,fl)}</text>`});
   if(st.mode=='cifra'){for(let p=0;p<st.bpb;p++){const x=X(p)+2;g+=`<line x1="${x-5}" y1="${midY+6}" x2="${x+5}" y2="${midY-6}" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>`}}
   else b.notes.forEach(nt=>{const s=nt.sf!==undefined?SV[grand?nt.sf:0]:grand&&nt.m+st.tr+I.tr<60?SV[1]:SV[0];g+=note(X(nt.pos)+4,nt,fl,s.y,G,s.b,I.tr)})});
  out.push(`<svg viewBox="0 0 ${W} ${H}" height="${H}" style="color:var(--ink);--i:${si}" role="group" aria-label="Compassos ${si*per+1} a ${si*per+bs.length}">${g}</g></svg>`)});
 box.innerHTML=out.length?out.join(''):'<p>Nada reconhecido.</p>';renderChords(fl);
 if(st.mode=='melodia'&&!A.bars.some(b=>b.notes.length)&&!BPS.busy&&(st.BP||BPS.fail))$('msg').textContent='Nenhuma nota encontrada.'}

// base = passo diatônico da linha de baixo da pauta (sol: E4 = 30; fá: G2 = 18); tr = semitons para escrever
function note(x,nt,fl,top,G,base=30,tr=12){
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

function cifraTxt(){const A=st.A;if(!A)return'';const fl=flatKey(A.key);const lines=[];for(let i=0;i<A.bars.length;i+=4)lines.push('| '+A.bars.slice(i,i+4).map(b=>(b.ch.some(c=>c.solo)?'':b.ch.map(c=>chName(c.t,fl)).join(' ')||'%').padEnd(9)).join('| ')+'|');
 return`Tom: ${nm(A.key.r,fl)}${A.key.mi?'m':''} · ${A.bpm} bpm · ${st.bpb}/4\n`+lines.join('\n')}

// ---- Entrada de som (28/11/2026): o tio ligou o teclado no celular pelo cabo USB (OTG) e "parece que não grava".
// O app usava sempre a entrada que o sistema escolhe, sem dizer qual. Agora dá para escolher, a gravação mostra por onde
// o som está entrando e avisa se não chega som nenhum.
// Privacidade: o navegador só mostra os nomes das entradas depois que a pessoa libera o microfone. O id da entrada
// escolhida fica só neste aparelho (localStorage), como as outras preferências.
let IN_ID='';try{const v=localStorage.getItem('partitura.in');if(typeof v=='string'&&v.length<=256)IN_ID=v}catch(e){}
const inSalva=()=>{try{localStorage.setItem('partitura.in',IN_ID)}catch(e){}};
const audioCfg=()=>({echoCancellation:false,noiseSuppression:false,autoGainControl:false,...(IN_ID?{deviceId:{exact:IN_ID}}:{})});
// Pede o microfone na entrada escolhida. Se ela sumiu (cabo desligado), volta para a padrão e avisa.
async function pedeMic(){let ms;try{ms=await navigator.mediaDevices.getUserMedia({audio:audioCfg()})}
 catch(e){if(!IN_ID||!['OverconstrainedError','NotFoundError','NotReadableError'].includes(e.name))throw e;IN_ID='';inSalva();
  ms=await navigator.mediaDevices.getUserMedia({audio:audioCfg()});$('msg').textContent='A entrada escolhida não está ligada agora. Usando a padrão do aparelho.'}
 inLista();return ms}
async function inLista(){const s=$('inSel');if(typeof navigator=='undefined'||!navigator.mediaDevices||!navigator.mediaDevices.enumerateDevices){const g=s.closest&&s.closest('.g');if(g)g.hidden=true;return}
 let L=[];try{L=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind=='audioinput'&&d.deviceId&&!['default','communications'].includes(d.deviceId))}catch(e){}
 s.textContent='';const op=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;s.append(o)};
 op('','Padrão do aparelho');L.forEach((d,i)=>op(d.deviceId,d.label||`Entrada ${i+1} (libere o microfone para ver o nome)`));
 if(IN_ID&&!L.some(d=>d.deviceId===IN_ID))op(IN_ID,'Entrada escolhida (desligada agora)');s.value=IN_ID}
$('inSel').addEventListener('change',e=>{IN_ID=e.target.value;inSalva();$('msg').textContent=IN_ID?'Entrada escolhida: '+e.target.selectedOptions[0].textContent+'. Grave um trecho para conferir.':'Usando a entrada padrão do aparelho.'});
if(typeof navigator!='undefined'&&navigator.mediaDevices&&navigator.mediaDevices.addEventListener)navigator.mediaDevices.addEventListener('devicechange',inLista);
inLista();

let R={on:false};
// Atraso do som medido na própria contagem (30/11/2026). Gravação do tio de 29/11: som do celular saindo pelas caixas do
// teclado (Bluetooth), o clique chegava ~0,39 s depois, o navegador informou bem menos, e a grade do metrônomo jogou a
// melodia inteira meio tempo para o lado. Na contagem só tocam os cliques, em horas que o app conhece, e ninguém está
// tocando ainda. x: áudio (taxa sr) desde o início do trecho guardado; cl: [{i (amostra em que o clique foi tocado), f (Hz)}].
// Demodula (I/Q, janela de 3 ms) e procura de 0 a 0,7 s o atraso em que os cliques aparecem juntos; o 1º (2637 Hz, os
// outros 2093) é único e tira a dúvida de um tempo inteiro. Precisa de 2 cliques 8× acima do ruído; com fone de ouvido o
// microfone não ouve o clique e volta null (fica a estimativa do navegador).
function latConta(x,sr,cl){const W=Math.max(8,Math.round(.003*sr)),n=x.length,E={};
 for(const f of new Set(cl.map(c=>c.f))){const w=2*Math.PI*f/sr,e=new Float32Array(n);let si=0,sq=0;
  for(let i=0;i<n;i++){si+=x[i]*Math.cos(w*i);sq+=x[i]*Math.sin(w*i);if(i>=W){si-=x[i-W]*Math.cos(w*(i-W));sq-=x[i-W]*Math.sin(w*(i-W))}e[i]=Math.hypot(si,sq)/W}
  E[f]={e,fl:Float32Array.from(e).sort()[n>>1]||1e-9}}
 const at=(c,d)=>{const{e,fl}=E[c.f],a=c.i+d;if(a<0||a+W>=n)return 0;let m=0;for(let k=a;k<a+2*W;k++)m=Math.max(m,e[k]);return m/fl};
 let bd=-1,bs=-1;for(let d=0;d<=.7*sr;d+=Math.round(sr/1000)){let s=0;for(const c of cl)s+=Math.min(30,at(c,d));if(s>bs){bs=s;bd=d}}
 const ds=[];for(const c of cl){if(at(c,bd)<8)continue;const{e}=E[c.f];let p=c.i+bd,pk=0;for(let k=p;k<p+2*W&&k<n;k++)if(e[k]>pk){pk=e[k];p=k}
  while(p>0&&e[p-1]>=pk/2)p--;ds.push((p-c.i)/sr-.0015)}
 if(ds.length<2)return null;ds.sort((a,b)=>a-b);const md=ds[ds.length>>1];return ds.filter(v=>Math.abs(v-md)<.02).length>=2?Math.max(0,md):null}
async function recStart(){
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('msg').textContent='Este navegador não deixa usar o microfone. Abra pelo site (https) no Chrome ou Safari.';return}
 let ms;try{ms=await pedeMic()}catch(e){$('msg').textContent='Microfone bloqueado. Libere o acesso nas permissões do navegador (dentro do Claude ele não funciona: use o site).';return}
 stop();const ctx=new AudioContext();await ctx.resume();const src=ctx.createMediaStreamSource(ms),sp=ctx.createScriptProcessor(4096,1,1),mute=ctx.createGain();mute.gain.value=0;
 // Contagem: agenda os cliques no relógio do áudio (preciso) e só guarda o som a partir de PRE s antes do fim da contagem
 const met=st.cnt.on&&st.cnt.met,bpm=st.cnt.on?st.cnt.bpm:0,spb=bpm?60/bpm:0,t1=ctx.currentTime+.2,cEnd=bpm?t1+st.bpb*spb:0;
 if(bpm)for(let i=0;i<st.bpb;i++){clickAt(ctx,t1+i*spb,i==0);setTimeout(()=>{if(R.on&&R.cut){$('lvC').textContent=i+1;pop($('lvC'))}},Math.max(0,(t1+i*spb-ctx.currentTime)*1000))}
 const lat=(ctx.outputLatency||0)+(ctx.baseLatency||0)+((ms.getAudioTracks()[0]?.getSettings?.().latency)||0);
 R={on:true,lat,ctx,ms,sp,src,chunks:[],len:0,rate:ctx.sampleRate,hist:[],last:'',t0:performance.now()+Math.max(0,cEnd-ctx.currentTime)*1000,cut:bpm?cEnd-PRE:0,grid:bpm,met,
  pc:[],pcl:0,cl:bpm?{t1,spb,cut:cEnd-PRE}:null};
 // Metrônomo: agendador com folga (o setInterval só acorda; quem marca a hora exata é o relógio do áudio)
 if(met){let k=st.bpb;R.mt=setInterval(()=>{while(t1+k*spb<ctx.currentTime+.15){clickAt(ctx,t1+k*spb,k%st.bpb==0,.7);k++}},40)}
 // Bolinhas dos tempos: acompanham a contagem e, com metrônomo, a gravação inteira
 const bx=$('lvB');bx.innerHTML='<i></i>'.repeat(st.bpb);bx.hidden=!bpm;
 if(bpm){const dots=[...bx.children];const pulse=()=>{if(!R.on)return;const i=Math.floor((ctx.currentTime-t1)/spb);
  if(!met&&i>=st.bpb){bx.hidden=true;return}dots.forEach((d,j)=>d.classList.toggle('on',i>=0&&j==i%st.bpb));R.raf=requestAnimationFrame(pulse)};pulse()}
 sp.onaudioprocess=e=>{if(!R.on)return;let d=new Float32Array(e.inputBuffer.getChannelData(0));
  // O som da contagem não entra na gravação, mas fica guardado à parte (R.pc) para medir o atraso (latConta)
  if(R.cut){const tE=ctx.currentTime,tS=tE-d.length/R.rate;if(tE<=R.cut){R.pc.push(d);R.pcl+=d.length;return}
   if(tS<R.cut){const k=Math.floor((R.cut-tS)*R.rate);R.pc.push(d.slice(0,k));R.pcl+=k;d=d.slice(k)}R.cut=0;$('lvH').textContent='';$('lvC').textContent='…'}
  R.chunks.push(d);R.len+=d.length;if(R.len>R.rate*240)recStop()};
 src.connect(sp);sp.connect(mute);mute.connect(ctx.destination);
 $('recL').textContent='Parar';$('rec').classList.add('on');$('recX').hidden=false;$('live').hidden=false;$('lvC').textContent=bpm?'':'…';$('lvH').textContent=bpm?'contagem: comece a tocar no próximo 1':'';
 $('msg').textContent=bpm?`Contando ${st.bpb} tempos a ${bpm} bpm. Comece a tocar logo depois.${met?' O metrônomo continua até você parar.':''}`:'Ouvindo. Toque a música e aperte Parar no fim.';
 R.lb=(ms.getAudioTracks()[0]?.label||'').trim();if(R.lb)$('msg').textContent+=` Som entrando por: ${R.lb}.`;
 R.an=ctx.createAnalyser();R.an.fftSize=1024;src.connect(R.an);vu();$('tbG').classList.add('rec');
 R.iv=setInterval(liveTick,350)}
// Medidor ao vivo (29/11/2026): uma barrinha por quadro com o pico do som que está chegando (escala em dB, de −54 a 0).
// Mostra na hora se o microfone ou o cabo está mandando som (28/11: com o cabo OTG "parece que não grava").
// Cinza durante a contagem (ainda não guarda), vermelho perto de saturar.
function vu(){const cv=$('lvW');if(!cv.getContext)return;const g=cv.getContext('2d'),an=R.an,buf=new Float32Array(an.fftSize),dpr=devicePixelRatio||1,cor=getComputedStyle($('lvC')).color;
 const W=cv.width=Math.round(cv.clientWidth*dpr),H=cv.height=Math.round(cv.clientHeight*dpr),bw=3*dpr,n=Math.ceil(W/bw),h=new Float32Array(n);let k=0;
 const draw=()=>{if(!R.on)return;an.getFloatTimeDomainData(buf);let p=0;for(const v of buf)p=Math.max(p,Math.abs(v));h[k++%n]=p;g.clearRect(0,0,W,H);
  for(let i=0;i<n;i++){const v=h[(k+i)%n],db=v>0?20*Math.log10(v):-99,a=Math.max(dpr,Math.max(0,db+54)/54*H);g.fillStyle=v>.89?'#ff5146':R.cut?'rgba(255,255,255,.3)':cor;g.fillRect(i*bw,(H-a)/2,bw-dpr,a)}
  R.vr=requestAnimationFrame(draw)};draw()}
// Reinicia uma animação curta de CSS (o reflow no meio faz o navegador "esquecer" a anterior)
function pop(e){e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}
// O clique é agudo (2–2,6 kHz), acima da faixa que a análise escuta (55–1760 Hz): se vazar no microfone, não vira acorde
function clickAt(ctx,t,acc,v=1,dest){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=acc?2637:2093;o.type='sine';
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime((acc?.6:.4)*v,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+.06);o.connect(g);g.connect(dest||ctx.destination);o.start(t);o.stop(t+.08)}
function tail(sec){const need=Math.round(sec*R.rate),out=new Float32Array(Math.min(need,R.len));let k=out.length;for(let i=R.chunks.length-1;i>=0&&k>0;i--){const c=R.chunks[i],n=Math.min(k,c.length);out.set(c.subarray(c.length-n),k-n);k-=n}return out}
function rs(x,from){if(from==SR)return x;const r=from/SR,n=Math.floor(x.length/r),y=new Float32Array(n);for(let i=0;i<n;i++){const p=i*r,a=Math.floor(p),f=p-a;y[i]=(x[a]||0)*(1-f)+(x[a+1]||0)*f}return y}
function liveTick(){if(R.cut)return;const s=Math.max(0,Math.floor((performance.now()-R.t0)/1000));$('lvT').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 const x=rs(tail(.6),R.rate);if(x.length<N+HOP)return;let e=0;for(const v of x)e+=v*v;
 // Não chega som nenhum (cabo ligado mas a entrada errada, ou o teclado não manda áudio pelo USB): avisa uma vez
 R.pk=Math.max(R.pk||0,Math.sqrt(e/x.length));if(s>=4&&R.pk<.002&&!R.mudo){R.mudo=1;$('msg').textContent=`Não está chegando som${R.lb?' por "'+R.lb+'"':''}. Confira o cabo ou troque a "Entrada de som" e grave de novo.`}
 if(Math.sqrt(e/x.length)<.004){$('lvC').textContent='…';return}
 const F=frames(x),c=new Float32Array(12);F.chroma.forEach(q=>{for(let k=0;k<12;k++)c[k]+=q[k]});const m=Math.max(...c)||1,cn=c.map(v=>v/m),nn=Math.hypot(...cn)||1;
 let bi=0,bv=-9;TPL.forEach((t,i)=>{let s2=0;for(let k=0;k<12;k++)s2+=t.v[k]*cn[k];s2=s2/nn+t.b;if(s2>bv){bv=s2;bi=i}});
 const t=TPL[bi],name=SH[t.r]+Q[t.qi].s;if(name===R.cand)R.cnt++;else{R.cand=name;R.cnt=1}
 if(R.cnt>=2&&name!==R.last){R.last=name;R.hist.push(name);$('lvC').textContent=name;pop($('lvC'));$('lvH').textContent=R.hist.slice(-12).join('  ')}}
// Desliga microfone, metrônomo e painel ao vivo (vale para Parar e para Cancelar)
function recEnd(){R.on=false;clearInterval(R.iv);clearInterval(R.mt);cancelAnimationFrame(R.raf);cancelAnimationFrame(R.vr);$('tbG').classList.remove('rec');$('lvB').hidden=true;R.ms.getTracks().forEach(t=>t.stop());try{R.sp.disconnect();R.src.disconnect()}catch(e){}
 $('recL').textContent='Gravar';$('rec').classList.remove('on');$('recX').hidden=true;$('live').hidden=true}
// Cancelar (pedido do tio, 28/11/2026): começou a gravar e se arrependeu. Nada é guardado e a folha da tela fica como estava.
function recCancel(){if(!R.on)return;recEnd();R.ctx.close();$('msg').textContent='Gravação cancelada. A folha continua como estava.'}
async function recStop(){if(!R.on)return;recEnd();
 if(R.len<R.rate*2){R.ctx.close();$('msg').textContent='Gravação curta demais. Toque pelo menos alguns compassos.';return}
 aba('folha');const all=new Float32Array(R.len);let o=0;for(const c of R.chunks){all.set(c,o);o+=c.length}
 // Atraso medido nos cliques da contagem (mais o começo da gravação, se o atraso passar do fim da contagem)
 let med=null;if(R.cl&&R.pcl>0)try{const r=R.rate,P=R.pcl,x=new Float32Array(P+Math.min(all.length,Math.round(.9*r)));let k=0;for(const c of R.pc){x.set(c,k);k+=c.length}x.set(all.subarray(0,x.length-P),P);
  const cl=[];for(let i=0;i<st.bpb;i++){const s=Math.round(P+(R.cl.t1+i*R.cl.spb-R.cl.cut)*r);if(s>=0)cl.push({i:s,f:i==0?2637:2093})}med=latConta(x,r,cl)}catch(e){}
 $('ttl').textContent='Gravação de '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});st.demo=false;st.gravado=true;st.grid=R.grid?{bpm:R.grid,met:R.met,lat:med??R.lat,med:med!==null}:null;setSub(R.grid?`gravado com ${R.met?'metrônomo':'contagem'} a ${R.grid} bpm · ${med!==null?`atraso do som ${Math.round(med*1000)} ms · `:''}`:'gravado pelo microfone · ');
 let x;try{const b=new AudioBuffer({length:all.length,sampleRate:R.rate,numberOfChannels:1});b.copyToChannel(all,0);const oc=new OfflineAudioContext(1,Math.ceil(b.duration*SR),SR),s=oc.createBufferSource();s.buffer=b;s.connect(oc.destination);s.start();x=(await oc.startRendering()).getChannelData(0)}catch(e){x=rs(all,R.rate)}
 gvNovo(x,true);run(x);R.ctx.close()}
async function load(file){
 stop();$('msg').textContent='Lendo o áudio…';
 try{const ab=await file.arrayBuffer();const dec=await new OfflineAudioContext(1,1,SR).decodeAudioData(ab);
  const dur=Math.min(dec.duration,240);const oc=new OfflineAudioContext(1,Math.ceil(dur*SR),SR);const s=oc.createBufferSource();s.buffer=dec;s.connect(oc.destination);s.start();const r=await oc.startRendering();
  $('ttl').textContent=file.name.replace(/\.[^.]+$/,'');st.demo=false;st.gravado=false;st.grid=null;setSub(dec.duration>240?'primeiros 4 minutos · ':'');
  const x=r.getChannelData(0);aba('folha');gvNovo(x,false);run(x)}catch(e){$('msg').textContent='Não consegui ler esse arquivo. Tente MP3, M4A, WAV ou um vídeo MP4.'}}

// o (opcional, ao reabrir uma gravação guardada): {lagMul, ch (acordes por compasso, com as correções), ed, msg}
function run(x,o){st.buf=x;$("shr").disabled=!!st.demo;st.BP=null;st.tr=0;st.lagMul=1;$('msg').textContent='Analisando…';$('play').disabled=false;
 setTimeout(()=>{let m=0;for(const v of x)m=Math.max(m,Math.abs(v));if(m>0&&m<.5){const g=.5/m;for(let i=0;i<x.length;i++)x[i]*=g}
  if(o&&o.lagMul>=.1&&o.lagMul<=10)st.lagMul=o.lagMul;
  st.F=frames(x);analyse();
  if(o&&Array.isArray(o.ch)&&o.ch.length==st.A.bars.length&&o.ch.every(Array.isArray)){st.A.bars.forEach((b,i)=>{b.ch=o.ch[i]});st.edits=Math.max(1,o.ed|0);render()}
  $('msg').textContent=o&&o.msg||'Pronto. Confira ouvindo: o compasso que está tocando fica destacado.';escreve();melodiaIA()},30)}
// Folha "se escrevendo" (sistema por sistema, ~0,5 s cada, em cascata). Só quando chega áudio novo, não ao transpor.
// Se a Folha não está aberta, espera ela abrir.
function escreve(){if(st.aba&&st.aba!='folha'){st.wrP=true;return}st.wrP=false;const b=$('score');b.classList.remove('wr');void b.offsetWidth;b.classList.add('wr');clearTimeout(st.wrT);st.wrT=setTimeout(()=>b.classList.remove('wr'),2000)}

const subNote=()=>prof().clef=='g8'?'violão soa uma oitava abaixo do escrito':prof().n.toLowerCase()+' · teclado soa como está escrito';
function setSub(pre){st.pre=pre;$('sub').textContent=pre+subNote()}

// Aleatório com semente fixa: a demo sai sempre igual (e já conferida), em vez de variar a cada abertura
let seed=1;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
// Demo: C – Am – F – G, 96 bpm, no timbre escolhido
function demo(){seed=20261125;const I=st.ins,bpm=96,b=60/bpm,bars=8;
 const x=new Float32Array(Math.ceil((bars*4*b+1.5)*SR)),st0=Math.round(.15*SR);
 if(I=='violao'){const prog=[[48,52,55,60,64],[45,52,57,60,64],[41,48,53,57,60,65],[43,47,50,55,59,67]];
  for(let i=0;i<bars;i++){const v=prog[i%4];for(let k=0;k<4;k++){const t0=st0+Math.round((i*4+k)*b*SR),dn=k%2==0,ns=dn?v:[...v].reverse().slice(0,4);ns.forEach((m,j)=>pluck(x,t0+j*Math.round(.012*SR),m,Math.round(b*SR*1.05),dn?.25:.14))}}}
 else{const prog=[[36,48,60,64,67],[33,45,60,64,69],[29,41,60,65,69],[31,43,59,62,67]],B=Math.round(b*SR);
  for(let i=0;i<bars;i++){const v=prog[i%4],t=k=>st0+Math.round((i*4+k)*b*SR);
   if(I=='piano'){v.slice(0,2).forEach(m=>{kb(x,t(0),m,2*B,.2,I);kb(x,t(2),m,2*B,.16,I)});for(let k=0;k<4;k++)v.slice(2).forEach(m=>kb(x,t(k),m,B,k%2?.1:.14,I))}
   else if(I=='orgao'){for(const k of[0,2])v.forEach(m=>kb(x,t(k),m,2*B-Math.round(.06*SR),.08,I))}
   else v.forEach(m=>kb(x,t(0),m,4*B,.08,I))}}
 let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));if(mx>0){const g=.5/mx;for(let i=0;i<x.length;i++)x[i]*=g}
 return x}
// Síntese aditiva simples dos timbres de teclado. H: amplitude por harmônico; a/r: ataque/soltura (s); dec: decaimento (piano); v: vozes desafinadas (chorus)
const TB={piano:{H:[1,.5,.3,.2,.12,.08,.05,.03],a:.004,r:.08,dec:1,v:[0]},
 orgao:{H:[1,.7,.5,.4,0,.2,0,.2],a:.015,r:.04,dec:0,v:[0]},
 strings:{H:[1,.5,.33,.25,.2,.17,.14,.12],a:.25,r:.3,dec:0,v:[-.004,.005],vib:.003},
 pad:{H:[1,.33,.17,.1,.06,.04],a:.6,r:.8,dec:0,v:[-.006,.006]}};
// Wavetable: um ciclo da onda pré-calculado e lido em loop (muito mais rápido que somar senos por amostra).
// Piano: harmônicos 1–2 e 3+ em tabelas separadas, com decaimentos diferentes (agudos somem antes).
function kb(x,t0,m,dur,amp,tim){const T=TB[tim],f=440*2**((m-69)/12),Z=2048,A=T.a*SR,Rl=T.r*SR,end=Math.min(x.length,t0+dur+Rl);
 const mk=(h0,h1)=>{const w=new Float32Array(Z);for(let h=h0;h<=Math.min(h1,T.H.length);h++){if(!T.H[h-1]||f*h>9000)continue;for(let i=0;i<Z;i++)w[i]+=T.H[h-1]*Math.sin(2*Math.PI*h*i/Z)}return w};
 const wa=mk(1,T.dec?2:99),wb=T.dec?mk(3,99):null,da=T.dec?Math.exp(-1.55/SR):1,db=Math.exp(-2.8/SR);let ga=1,gb=1;
 const ph=T.v.map(()=>rnd()),inc=T.v.map(d=>f*(1+d)/SR),nv=T.v.length;
 for(let i=0;t0+i<end;i++){let env=Math.min(1,i/A);if(i>dur)env*=Math.max(0,1-(i-dur)/Rl);
  const vb=T.vib?1+T.vib*Math.sin(2*Math.PI*5.5*i/SR)*Math.min(1,i/(.4*SR)):1;let s=0;
  for(let vi=0;vi<nv;vi++){let p=ph[vi]+inc[vi]*vb;p-=Math.floor(p);ph[vi]=p;const k=(p*Z)|0;s+=wa[k]*ga+(wb?wb[k]*gb:0)}
  ga*=da;gb*=db;x[t0+i]+=amp*env*s/nv}}
function showDemo(){$('ttl').textContent='Exemplo: C – Am – F – G'+(st.ins=='violao'?'':' · '+prof().n);st.demo=true;st.gravado=false;st.grid=null;st.gidP=null;setSub('gravação de demonstração gerada aqui mesmo · ');run(demo())}
function pluck(x,t0,m,dur,amp){const L=Math.round(SR/(440*2**((m-69)/12))),d=new Float32Array(L);for(let i=0;i<L;i++)d[i]=rnd()*2-1;let p=0;for(let i=0;i<dur&&t0+i<x.length;i++){const q=(p+1)%L,v=d[p];d[p]=.4985*(d[p]+d[q]);x[t0+i]+=v*amp*(i>dur-220?(dur-i)/220:1);p=q}}

function stop(){if(st.src){try{st.src.stop()}catch(e){}st.src=null}cancelAnimationFrame(st.raf);$('play').textContent='▶ Ouvir';document.querySelectorAll('.hl.on').forEach(r=>r.classList.remove('on'));cursor(-1)}
function play(){if(st.src){stop();return}try{st.ctx=st.ctx||new AudioContext();st.ctx.resume();const b=st.ctx.createBuffer(1,st.buf.length,SR);b.copyToChannel(st.buf,0);const s=st.ctx.createBufferSource();s.buffer=b;s.connect(st.ctx.destination);s.start();st.src=s;st.t0=st.ctx.currentTime;s.onended=()=>{if(st.src===s)stop()};$('play').textContent='❚❚ Parar';tick()}catch(e){$('msg').textContent='O navegador não deixou tocar o áudio aqui.'}}
function tick(){const t=st.ctx.currentTime-st.t0,bi=st.A?st.A.bars.findIndex(b=>t>=b.t0&&t<b.t1):-1;document.querySelectorAll('.hl').forEach(r=>r.classList.toggle('on',+r.dataset.b===bi));cursor(bi,t);st.raf=requestAnimationFrame(tick)}
// Cursor do Ouvir (29/11/2026): uma linha que anda dentro do compasso que está tocando, na mesma escala dos tempos do
// render (pad 16, tempos em bw−24). Ao passar para outra linha da pauta, rola a página até ela (a folha acompanha).
function cursor(bi,t){const r=bi>=0?document.querySelector('.hl[data-b="'+bi+'"]'):null;
 document.querySelectorAll('.ph').forEach(p=>{if(!r||p.ownerSVGElement!==r.ownerSVGElement)p.remove()});if(!r)return;
 const b=st.A.bars[bi],f=Math.min(1,Math.max(0,(t-b.t0)/((b.t1-b.t0)||1))),x=+r.getAttribute('x')+16+f*(+r.getAttribute('width')-24),sv=r.ownerSVGElement;let p=sv.querySelector('.ph');
 if(!p){p=document.createElementNS('http://www.w3.org/2000/svg','line');p.setAttribute('class','ph');const y=+r.getAttribute('y')+30;p.setAttribute('y1',y);p.setAttribute('y2',y+ +r.getAttribute('height')-50);r.parentNode.appendChild(p);
  if(st.aba=='folha')sv.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
 p.setAttribute('x1',x);p.setAttribute('x2',x)}

$('rec').addEventListener('click',()=>R.on?recStop():recStart());$('recX').addEventListener('click',recCancel);
$('f').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)load(f)});
// Abrir um arquivo troca a gravação atual. Feedback do tio (27/11/2026): ele tocou em "Enviar" achando que mandava a gravação,
// o Android abriu o gravador do celular e o arquivo novo apagou o que ele tinha gravado. Agora pergunta antes.
$('f').addEventListener('click',e=>{if(st.gravado&&!confirm('Abrir um arquivo troca a gravação que está na tela. Para mandar esta gravação para alguém, use "Compartilhar áudio". Abrir mesmo assim?'))e.preventDefault()});
// Compartilhar o áudio analisado como WAV (mono, 22050 Hz, 16 bits: ~2,6 MB por minuto). O arquivo só sai do aparelho
// se a pessoa escolher para onde mandar (Web Share API). Sem ela (computador), baixa o arquivo.
function wav(x,sr){const n=x.length,b=new DataView(new ArrayBuffer(44+2*n)),w=(o,t)=>{for(let i=0;i<t.length;i++)b.setUint8(o+i,t.charCodeAt(i))};
 w(0,'RIFF');b.setUint32(4,36+2*n,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,sr,true);b.setUint32(28,2*sr,true);b.setUint16(32,2,true);b.setUint16(34,16,true);
 w(36,'data');b.setUint32(40,2*n,true);for(let i=0;i<n;i++)b.setInt16(44+2*i,Math.max(-1,Math.min(1,x[i]))*32767,true);return new Blob([b],{type:'audio/wav'})}
// Nome do arquivo só com letras sem acento, números, ponto, _ e - (alguns apps recusam nome com acento ou ":")
const nomeArq=t=>(t.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w .-]+/g,'').trim().replace(/\s+/g,'-').slice(0,60)||'gravacao')+'.wav';
// Feedback do tio (28/11/2026): "tentei compartilhar, não compartilhou". Se o compartilhar falhar, baixa o arquivo e diz o porquê.
// Manda um arquivo pelo compartilhar do celular; se não der, baixa. msg: onde escrever o resultado (página ou looper).
async function enviaArq(arq,msg){const nome=arq.name;
 const baixar=m=>{const a=document.createElement('a'),u=URL.createObjectURL(arq);a.href=u;a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);msg(m)};
 if(navigator.canShare&&navigator.canShare({files:[arq]})){try{await navigator.share({files:[arq]});msg('Áudio enviado para o app escolhido.')}
  catch(e){if(e.name!='AbortError')baixar(`O celular não deixou compartilhar (${e.name}). Baixei o arquivo ${nome} (fica em Downloads): no WhatsApp, mande como Documento.`)}return}
 baixar(`Áudio baixado: ${nome} (fica em Downloads). No WhatsApp, mande como Documento.`)}
$('shr').addEventListener('click',()=>{if(!st.buf||st.demo)return;
 const nome=nomeArq($('ttl').textContent);enviaArq(new File([wav(st.buf,SR)],nome,{type:'audio/wav'}),m=>{$('msg').textContent=m})});

// ---- Gravações guardadas no aparelho (IndexedDB). Feedback do tio (28/11/2026): voltando do WhatsApp, a página recarregou
// e a gravação sumiu; e apertar Gravar → Parar sem querer trocava a anterior. Agora as últimas GV_MAX ficam guardadas aqui.
// Nada sai do aparelho. Duas "tabelas": meta (lista leve) e som (Int16 escalado pelo pico, para voltar igual e a análise sair igual).
const GV_MAX=8;let gvDB=null;
function gvOpen(){if(!gvDB){gvDB=new Promise((ok,no)=>{if(!window.indexedDB)return no(new Error('sem IndexedDB'));const q=indexedDB.open('partitura',1);
 q.onupgradeneeded=()=>{const d=q.result;d.createObjectStore('meta',{keyPath:'id',autoIncrement:true});d.createObjectStore('som')};
 q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});gvDB.catch(()=>{gvDB=null})}return gvDB}
const gvReq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const gvFim=t=>new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)});
async function gvList(){const d=await gvOpen();return(await gvReq(d.transaction('meta').objectStore('meta').getAll())).sort((a,b)=>b.quando-a.quando)}
async function gvDel(id){const d=await gvOpen(),t=d.transaction(['meta','som'],'readwrite');t.objectStore('meta').delete(id);t.objectStore('som').delete(id);await gvFim(t)}
// Guarda o áudio novo (a conversão para Int16 é feita já, antes de run() normalizar o x) e apaga os mais antigos
function gvNovo(x,mic){let pk=0;for(const v of x)pk=Math.max(pk,Math.abs(v));pk=pk||1;const a=new Int16Array(x.length);for(let i=0;i<x.length;i++)a[i]=Math.round(x[i]/pk*32767);
 const m={ttl:$('ttl').textContent,pre:st.pre,grid:st.grid,ins:st.ins,bpb:st.bpb,lagMul:1,ch:null,ed:0,mic,pk,n:x.length,quando:Date.now()};
 st.gidP=(async()=>{try{const d=await gvOpen(),t=d.transaction(['meta','som'],'readwrite'),q=t.objectStore('meta').add(m);q.onsuccess=()=>t.objectStore('som').put(a.buffer,q.result);
  await gvFim(t);const L=await gvList();for(const o of L.slice(GV_MAX))await gvDel(o.id);return q.result}catch(e){console.warn('Gravações:',e);return 0}})();return st.gidP}
// Atualiza instrumento, compasso, ½×/2× e correções da gravação que está na tela
async function gvMeta(){const id=await st.gidP;if(!id||!st.A)return;try{const d=await gvOpen(),t=d.transaction('meta','readwrite'),s=t.objectStore('meta'),g=s.get(id);
 g.onsuccess=()=>{const m=g.result;if(!m)return;Object.assign(m,{ins:st.ins,bpb:st.bpb,lagMul:st.lagMul,ch:st.edits?st.A.bars.map(b=>b.ch):null,ed:st.edits||0});s.put(m)};await gvFim(t)}catch(e){}}
async function gvAbrir(id,auto){try{const d=await gvOpen(),t=d.transaction(['meta','som']),qm=t.objectStore('meta').get(id),qs=t.objectStore('som').get(id),m=await gvReq(qm),ab=await gvReq(qs);
 if(!m||!(ab instanceof ArrayBuffer))throw new Error('não achei');const a=new Int16Array(ab),k=(+m.pk||1)/32767,x=new Float32Array(a.length);for(let i=0;i<a.length;i++)x[i]=a[i]*k;
 stop();st.buf=null;if(okIns(m.ins))setIns(m.ins);st.bpb=m.bpb==3?3:4;$('m4').setAttribute('aria-pressed',st.bpb==4);$('m3').setAttribute('aria-pressed',st.bpb==3);
 $('ttl').textContent=String(m.ttl||'Gravação');st.demo=false;st.gravado=!!m.mic;st.grid=m.grid&&+m.grid.bpm?{bpm:clampB(m.grid.bpm),met:!!m.grid.met,lat:Math.min(.7,Math.max(0,+m.grid.lat||0)),med:!!m.grid.med}:null;setSub(String(m.pre||''));st.gidP=Promise.resolve(id);
 run(x,{lagMul:+m.lagMul,ch:m.ch,ed:m.ed,msg:auto?`Abri a sua última gravação (${gvData(m.quando)}). As anteriores e o exemplo ficam em "🗂 Gravações".`:'Gravação aberta.'});return true}
 catch(e){if(!auto)$('msg').textContent='Não consegui abrir essa gravação.';return false}}
const gvData=q=>new Date(q).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(',',' às');
async function gvMostra(){const el=$('gvL');let L=[];try{L=await gvList()}catch(e){el.innerHTML='<p class="gvE">Este navegador não deixou guardar gravações (modo anônimo?).</p>';return}
 const cur=await st.gidP;el.textContent='';if(!L.length){el.innerHTML='<p class="gvE">Nenhuma gravação guardada ainda. Grave ou abra um arquivo: ele aparece aqui.</p>';return}
 for(const m of L){const s=Math.round(m.n/SR),row=document.createElement('div'),o=document.createElement('button'),x=document.createElement('button'),b=document.createElement('b'),sm=document.createElement('small');
  row.className='gvI';o.type='button';o.className='gvO';o.setAttribute('aria-current',m.id===cur);b.textContent=m.ttl;sm.textContent=`${gvData(m.quando)} · ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}${m.mic?'':' · arquivo'}${m.ed?' · corrigida':''}`;o.append(b,sm);
  o.addEventListener('click',()=>{$('gv').close();aba('folha');gvAbrir(m.id)});
  x.type='button';x.textContent='✕';x.title='Apagar esta gravação';x.setAttribute('aria-label','Apagar '+m.ttl);
  x.addEventListener('click',async()=>{if(!confirm(`Apagar "${m.ttl}" (${gvData(m.quando)}) deste aparelho?`))return;await gvDel(m.id).catch(()=>{});if(m.id===cur)st.gidP=null;gvMostra()});
  row.append(o,x);el.append(row)}}
$('gvBtn').addEventListener('click',()=>{if(R.on)return;gvMostra();$('gv').showModal()});
$('gvDemo').addEventListener('click',()=>{$('gv').close();stop();aba('folha');showDemo()});
$('play').addEventListener('click',play);
// Cifra/Melodia aparece na Folha e também na aba Gravar (tio, 29/11/2026: precisa escolher antes de gravar). A escolha fica no aparelho.
const modoUI=()=>{for(const[c,m]of[['mC','mM'],['gC','gM']]){$(c).setAttribute('aria-pressed',st.mode=='cifra');$(m).setAttribute('aria-pressed',st.mode=='melodia')}};
const setMode=m=>{st.mode=m;if(m=='melodia'&&BPS.fail=='rede')BPS.fail=false;modoUI();try{localStorage.setItem('partitura.mode',m)}catch(e){}$('msg').textContent='';render();melodiaIA()};
for(const[c,m]of[['mC','mM'],['gC','gM']]){$(c).addEventListener('click',()=>setMode('cifra'));$(m).addEventListener('click',()=>setMode('melodia'))}
modoUI();
$('tD').addEventListener('click',()=>{st.tr--;render()});$('tU').addEventListener('click',()=>{st.tr++;render()});
// Refazer a análise apaga as correções manuais: pergunta antes
const keepEdits=()=>!st.edits||confirm('Refazer a análise apaga os acordes que você corrigiu. Continuar?');
const re=f=>{if(!st.F||!keepEdits())return;f();stop();analyse();gvMeta()};
$('bH').addEventListener('click',()=>re(()=>{st.lagMul*=2}));$('bD').addEventListener('click',()=>re(()=>{st.lagMul/=2}));
const setM=n=>{if(st.bpb==n)return;const ap=()=>{st.bpb=n;$('m4').setAttribute('aria-pressed',n==4);$('m3').setAttribute('aria-pressed',n==3)};if(!st.F)ap();else re(ap)};
$('m4').addEventListener('click',()=>setM(4));$('m3').addEventListener('click',()=>setM(3));
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(cifraTxt());$('msg').textContent='Cifra copiada.'}catch(e){$('msg').textContent=cifraTxt()}});
const ro=new ResizeObserver(()=>render());ro.observe($('score'));
document.fonts&&document.fonts.ready.then(render);
// Troca de instrumento: refaz a demo, ou reanalisa a gravação atual com o novo perfil. A escolha fica salva no aparelho.
function setIns(k){if(!okIns(k)||(st.buf&&!st.demo&&k!=st.ins&&!keepEdits()))return;st.ins=k;if(k!='violao')st.lastKb=k;try{localStorage.setItem('partitura.ins',k)}catch(e){}
 const kbd=k!='violao';document.documentElement.dataset.ins=kbd?'kbd':'vio';$('iV').setAttribute('aria-pressed',!kbd);$('iT').setAttribute('aria-pressed',kbd);$('tim').hidden=!kbd;
 document.querySelectorAll('#tim button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t==k));
 if(!st.buf)return;if(st.demo){showDemo();return}
 stop();setSub(st.pre);$('msg').textContent='Analisando…';setTimeout(()=>{st.F=frames(st.buf);analyse();gvMeta();$('msg').textContent='Pronto. Reanalisado como '+prof().n+'.'},30)}
$('iV').addEventListener('click',()=>setIns('violao'));$('iT').addEventListener('click',()=>setIns(st.lastKb));
document.querySelectorAll('#tim button').forEach(b=>b.addEventListener('click',()=>setIns(b.dataset.t)));
if(st.ins!='violao')st.lastKb=st.ins;

// ---- Contagem: liga/desliga, bpm (40–200) e "bater ritmo". Fica salva no aparelho; o valor salvo é validado antes de usar.
const clampB=v=>{v=Math.round(+v);return Number.isFinite(v)?Math.min(200,Math.max(40,v)):80};
st.cnt={on:true,bpm:80,met:false};try{const o=JSON.parse(localStorage.getItem('partitura.cnt')||'null');if(o&&typeof o=='object')st.cnt={on:o.on!==false,bpm:clampB(o.bpm),met:o.met===true}}catch(e){}
function cntSync(){$('cOn').setAttribute('aria-pressed',st.cnt.on);$('cMet').setAttribute('aria-pressed',st.cnt.on&&st.cnt.met);$('cBpm').value=st.cnt.bpm;try{localStorage.setItem('partitura.cnt',JSON.stringify(st.cnt))}catch(e){}}
$('cOn').addEventListener('click',()=>{st.cnt.on=!st.cnt.on;cntSync()});
// Metrônomo usa o bpm da contagem; ligar o metrônomo liga a contagem junto
$('cMet').addEventListener('click',()=>{const v=!(st.cnt.on&&st.cnt.met);st.cnt.met=v;if(v)st.cnt.on=true;cntSync()});
$('cDn').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm-1);cntSync()});$('cUp').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm+1);cntSync()});
$('cBpm').addEventListener('change',e=>{st.cnt.bpm=clampB(e.target.value);cntSync()});
// Bater ritmo (feedback do tio, 26/11/2026: "sem função"). pointerdown em vez de click: sem o atraso do click e sem o zoom
// de toque duplo do celular, que engolia toques rápidos. Cada toque faz um clique e pisca; o resultado aparece no próprio botão.
let taps=[],tapT=0;const tapB=$('cTap');
function tap(){const t=performance.now();if(taps.length&&t-taps[taps.length-1]>2000)taps=[];taps.push(t);taps=taps.slice(-8);
 try{st.ctx=st.ctx||new AudioContext();st.ctx.resume();clickAt(st.ctx,st.ctx.currentTime,taps.length==1,.7)}catch(e){}
 tapB.classList.remove('flash');void tapB.offsetWidth;tapB.classList.add('flash');
 if(taps.length>1){const iv=taps.slice(1).map((v,i)=>v-taps[i]).sort((a,b)=>a-b),d=iv[iv.length>>1]; // mediana: um toque torto não estraga a conta
  st.cnt.bpm=clampB(60000/d);st.cnt.on=true;cntSync();tapB.textContent=`${st.cnt.bpm} bpm`;$('msg').textContent=`Andamento da contagem: ${st.cnt.bpm} bpm (${taps.length} toques).`}
 else tapB.textContent='Continue…';
 clearTimeout(tapT);tapT=setTimeout(()=>{tapB.textContent='Bater ritmo';taps=[]},2000)}
tapB.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();tap()});
tapB.addEventListener('click',e=>{if(e.detail===0)tap()}); // teclado (Enter/Espaço) gera click com detail 0
cntSync();

// ---- Correção de acorde: toque num tempo da folha, escolha nota e tipo, ouça e aplique.
// PK.r é a nota como aparece na tela (já transposta); ao salvar, desconta a transposição.
let PK={b:0,p:0,r:0,q:0,src:null};
function openPick(b,p){const A=st.A;if(!A||!A.bars[b])return;const fl=flatKey(A.key);
 let cur=null;for(let i=b;i>=0&&!cur;i--){const cs=A.bars[i].ch.filter(c=>i<b||c.pos<=p);if(cs.length)cur=cs[cs.length-1]}
 const t=cur&&cur.t;PK.b=b;PK.p=p;PK.r=t?(t.r+st.tr+120)%12:0;PK.q=t?t.qi:0;
 $('pkT').textContent=`Compasso ${b+1} · tempo ${p+1}`;
 $('pkR').innerHTML=(fl?FL:SH).map((n,i)=>`<button type="button" data-r="${i}">${n}</button>`).join(''); // só nomes fixos da lista, nada vindo do usuário
 pkSync();$('pk').returnValue='';$('pk').showModal()}
function pkSync(){const fl=flatKey(st.A.key);document.querySelectorAll('#pkR button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.r==PK.r));
 document.querySelectorAll('#pkQ button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.q==PK.q));$('pkN').textContent=(fl?FL:SH)[PK.r]+Q[PK.q].s}
// ---- Formas de acorde no violão (casas da 6ª à 1ª corda; -1 = não tocar, 0 = solta)
// Abertas para os acordes comuns; o resto vira pestana na forma de Mi (tônica na 6ª) ou de Lá (tônica na 5ª), a que ficar mais perto da cabeça.
const ABERTOS={'0:0':[-1,3,2,0,1,0],'0:2':[-1,3,2,3,1,0],'2:0':[-1,-1,0,2,3,2],'2:1':[-1,-1,0,2,3,1],'2:2':[-1,-1,0,2,1,2],'2:3':[-1,-1,0,2,1,1],
 '4:0':[0,2,2,1,0,0],'4:1':[0,2,2,0,0,0],'4:2':[0,2,0,1,0,0],'4:3':[0,2,0,0,0,0],'7:0':[3,2,0,0,0,3],'7:2':[3,2,0,0,0,1],
 '9:0':[-1,0,2,2,2,0],'9:1':[-1,0,2,2,1,0],'9:2':[-1,0,2,0,2,0],'9:3':[-1,0,2,0,1,0],'11:2':[-1,2,1,2,0,2]};
const FORMA_MI=[[0,2,2,1,0,0],[0,2,2,0,0,0],[0,2,0,1,0,0],[0,2,0,0,0,0]],FORMA_LA=[[-1,0,2,2,2,0],[-1,0,2,2,1,0],[-1,0,2,0,2,0],[-1,0,2,0,1,0]];
const CORDAS=[40,45,50,55,59,64];
function forma(r,q){const k=r+':'+q;if(ABERTOS[k])return{f:ABERTOS[k],pest:0};
 const fe=((r-4)%12+12)%12||12,fa=((r-9)%12+12)%12||12,e=fe<=fa;const f=e?fe:fa;
 return{f:(e?FORMA_MI:FORMA_LA)[q].map(v=>v<0?-1:v+f),pest:f}}
// Notas de um acorde para tocar: violão = as cordas da forma (rasgueado); teclado = baixo + acorde na região média
const notasAcorde=(r,q)=>prof().clef=='g8'?forma(r,q).f.map((v,i)=>v<0?null:CORDAS[i]+v).filter(v=>v!==null):[48+r-12,...Q[q].iv.map(i=>60+r+i)];
let somAcorde=null;
function playChord(r,q){try{st.ctx=st.ctx||new AudioContext();st.ctx.resume();if(somAcorde)try{somAcorde.stop()}catch(e){}
 const ns=notasAcorde(r,q),vio=prof().clef=='g8',tim=vio?'':(TB[st.ins]?st.ins:'piano'),x=new Float32Array(Math.round((vio?1.8:1.6)*SR));
 ns.forEach((m,i)=>vio?pluck(x,i*Math.round(.022*SR),m,Math.round(1.6*SR),.25):kb(x,0,m,Math.round(1*SR),.2,tim));
 let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));if(mx>0)for(let i=0;i<x.length;i++)x[i]*=.45/mx;
 const b=st.ctx.createBuffer(1,x.length,SR);b.copyToChannel(x,0);const s=st.ctx.createBufferSource();s.buffer=b;s.connect(st.ctx.destination);s.start();somAcorde=s}catch(e){}}
function hearChord(){playChord(PK.r,PK.q)}

// ---- Desenhos (SVG gerado só com números e nomes fixos)
function svgViolao(r,q){const {f,pest}=forma(r,q),on=f.filter(v=>v>0),base=Math.max(...on)>4?Math.min(...on):1,X=i=>14+i*15,Y=j=>24+j*17;
 let g=`<svg viewBox="0 0 106 116" role="img" aria-label="Posição no violão">`;
 for(let i=0;i<6;i++)g+=`<line x1="${X(i)}" x2="${X(i)}" y1="${Y(0)}" y2="${Y(5)}" stroke="currentColor" stroke-width="1"/>`;
 for(let j=0;j<=5;j++)g+=`<line x1="${X(0)}" x2="${X(5)}" y1="${Y(j)}" y2="${Y(j)}" stroke="currentColor" stroke-width="${j==0&&base==1?4:1}"/>`;
 if(base>1)g+=`<text x="${X(5)+6}" y="${Y(0)+12}" font-size="11" font-weight="700" fill="currentColor">${base}ª</text>`;
 if(pest&&pest>=base){const cs=f.map((v,i)=>v==pest?i:-1).filter(i=>i>=0),y=Y(pest-base)+8.5;g+=`<rect x="${X(cs[0])-5}" y="${y-5}" width="${X(cs[cs.length-1])-X(cs[0])+10}" height="10" rx="5" fill="currentColor"/>`}
 f.forEach((v,i)=>{if(v<0)g+=`<text x="${X(i)}" y="${Y(0)-6}" font-size="11" text-anchor="middle" fill="currentColor">×</text>`;
  else if(v==0)g+=`<circle cx="${X(i)}" cy="${Y(0)-9}" r="3.6" fill="none" stroke="currentColor" stroke-width="1.3"/>`;
  else if(v!=pest)g+=`<circle cx="${X(i)}" cy="${Y(v-base)+8.5}" r="5.4" fill="currentColor"/>`});
 return g+'</svg>'}
function svgTeclado(r,q){const WW=8,BW=5.4,on=new Set(Q[q].iv.map(i=>r+i)),WI=[0,0,1,1,2,3,3,4,4,5,5,6],BL={1:0,3:1,6:3,8:4,10:5};
 let w='',b='';for(let s=0;s<24;s++){const o=Math.floor(s/12),pc=s%12;
  if(!(pc in BL)){const x=(o*7+WI[pc])*WW;w+=`<rect class="kw" x="${x}" y="0" width="${WW}" height="44"/>`;if(on.has(s))w+=`<circle class="kon${s==r?' krt':''}" cx="${x+WW/2}" cy="36" r="3.6"/>`}
  else{const x=(o*7+BL[pc]+1)*WW-BW/2;b+=`<rect class="kbk" x="${x}" y="0" width="${BW}" height="27"/>`;if(on.has(s))b+=`<circle class="kon${s==r?' krt':''}" cx="${x+BW/2}" cy="21" r="2.6"/>`}}
 return`<svg viewBox="-1 -1 114 47" role="img" aria-label="Teclas do acorde">${w}${b}</svg>`}
// Quadro "Acordes desta música": um cartão por acorde diferente, na ordem em que aparecem (já transpostos)
function renderChords(fl){const A=st.A,box=$('chd');if(!A)return;const vist=new Set(),L=[];
 A.bars.forEach(b=>b.ch.forEach(c=>{if(!c.t)return;const r=(c.t.r+st.tr+120)%12,k=r+':'+c.t.qi;if(!vist.has(k)){vist.add(k);L.push([r,c.t.qi])}}));
 if(!L.length){box.innerHTML='';return}const vio=prof().clef=='g8',N=fl?FL:SH;
 box.innerHTML=`<h4>Acordes desta música <small>${vio?'posição no violão':'teclas no teclado (laranja = tônica)'} · toque para ouvir</small></h4><div class="chg">`+
  L.map(([r,q])=>`<button type="button" class="cc" data-r="${r}" data-q="${q}" aria-label="Ouvir ${N[r]+Q[q].s}"><b>${N[r]+Q[q].s}</b>${vio?svgViolao(r,q):svgTeclado(r,q)}<small>${Q[q].iv.map(i=>N[(r+i)%12]).join(' · ')}</small></button>`).join('')+'</div>'}
$('chd').addEventListener('click',e=>{const c=e.target.closest('.cc');if(c)playChord(+c.dataset.r,+c.dataset.q)});

// ---- Afinador: YIN (de Cheveigné & Kawahara, 2002). Acha o período pela "função diferença" do sinal com ele
// mesmo atrasado, normalizada; interpola entre amostras para ter precisão de cents. Faixa: 38–1200 Hz.
function yin(x,sr){const W=x.length>>1,lo=Math.floor(sr/1200),hi=Math.min(W-2,Math.ceil(sr/38));let e=0;for(let i=0;i<x.length;i++)e+=x[i]*x[i];if(Math.sqrt(e/x.length)<.008)return null;
 const d=new Float32Array(hi+2);for(let l=1;l<=hi+1;l++){let s=0;for(let i=0;i<W;i++){const v=x[i]-x[i+l];s+=v*v}d[l]=s}
 const c=new Float32Array(hi+2);c[0]=1;let run=0;for(let l=1;l<=hi+1;l++){run+=d[l];c[l]=run?d[l]*l/run:1}
 let L=-1;for(let l=lo;l<=hi;l++)if(c[l]<.12){while(l+1<=hi&&c[l+1]<c[l])l++;L=l;break}
 if(L<0){let m=1;for(let l=lo;l<=hi;l++)if(c[l]<m){m=c[l];L=l}if(m>.3)return null}
 const a=c[L-1],b=c[L],g=c[L+1],den=a-2*b+g,p=den?L+(a-g)/(2*den):L;return{f:sr/p,conf:1-b}}
const TUN={on:false,hist:[]};
const NOMES_CORDA=['E2','A2','D3','G3','B3','E4'];
$('tnStr').innerHTML=CORDAS.map((m,i)=>`<span data-m="${m}">${NOMES_CORDA[i]}</span>`).join('');
async function tunOpen(){if(R.on){$('msg').textContent='Pare a gravação antes de abrir o afinador.';return}
 $('tnN').textContent='–';$('tnO').textContent='';$('tnS').textContent='Pedindo o microfone…';$('tnS').className='tst';$('tnNd').style.opacity=0;$('tun').showModal();
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('tnS').textContent='Este navegador não deixa usar o microfone aqui.';return}
 try{TUN.ms=await pedeMic()}catch(e){$('tnS').textContent='Microfone bloqueado. Libere nas permissões do navegador.';return}
 if(!$('tun').open){tunStop();return}
 TUN.ctx=new AudioContext();await TUN.ctx.resume();TUN.an=TUN.ctx.createAnalyser();TUN.an.fftSize=4096;TUN.ctx.createMediaStreamSource(TUN.ms).connect(TUN.an);
 TUN.buf=new Float32Array(TUN.an.fftSize);TUN.on=true;TUN.hist=[];TUN.quiet=0;$('tnS').textContent='Esperando som…';TUN.iv=setInterval(tunTick,90)}
function tunStop(){TUN.on=false;clearInterval(TUN.iv);if(TUN.ms)TUN.ms.getTracks().forEach(t=>t.stop());TUN.ms=null;if(TUN.ctx)TUN.ctx.close().catch(()=>{});TUN.ctx=null} // desliga o microfone de verdade
function tunTick(){if(!TUN.on)return;TUN.an.getFloatTimeDomainData(TUN.buf);const r=yin(TUN.buf,TUN.ctx.sampleRate);
 if(!r||r.conf<.85){if(++TUN.quiet>12){TUN.hist=[];$('tnNd').style.opacity=.25;$('tnS').textContent='Esperando som…';$('tnS').className='tst'}return}
 TUN.quiet=0;const n=69+12*Math.log2(r.f/440);TUN.hist.push(n);if(TUN.hist.length>5)TUN.hist.shift();
 const s=[...TUN.hist].sort((a,b)=>a-b),med=s[s.length>>1];if(Math.abs(n-med)>.5)return; // ignora leitura solta (ataque da corda, harmônico)
 const m=Math.round(med),ct=Math.round((med-m)*100),ok=Math.abs(ct)<=5;
 $('tnN').textContent=SH[(m%12+12)%12];$('tnO').textContent=Math.floor(m/12)-1;
 const nd=$('tnNd');nd.style.opacity=1;nd.style.left=(50+Math.max(-50,Math.min(50,ct)))+'%';nd.classList.toggle('ok',ok);
 $('tnS').textContent=ok?'Afinado ✓':ct<0?`${-ct} cents abaixo: aperte (suba)`:`${ct} cents acima: afrouxe (desça)`;$('tnS').className='tst'+(ok?' ok':'');
 document.querySelectorAll('#tnStr span').forEach(x=>{const d=Math.abs(+x.dataset.m-med);x.className=d<.5?(ok?'ok':'on'):''})}
$('tunBtn').addEventListener('click',tunOpen);$('tun').addEventListener('close',tunStop);
function applyPick(v){const bar=st.A.bars[PK.b];if(!bar)return;const i=bar.ch.findIndex(c=>c.pos==PK.p);
 if(v=='ok'){const c={pos:PK.p,t:{r:((PK.r-st.tr)%12+12)%12,qi:PK.q},ed:true};if(i>=0)bar.ch[i]=c;else{bar.ch.push(c);bar.ch.sort((a,b)=>a.pos-b.pos)}}
 else{if(i>=0)bar.ch.splice(i,1);if(PK.p==0)bar.ch.unshift({pos:0,t:null,ed:true})}
 st.edits++;render();gvMeta();$('msg').textContent='Acorde corrigido. Os corrigidos ficam coloridos; "Copiar cifra" já leva a correção.'}
$('pkR').addEventListener('click',e=>{const x=e.target.closest('button[data-r]');if(x){PK.r=+x.dataset.r;pkSync();hearChord()}});
$('pkQ').addEventListener('click',e=>{const x=e.target.closest('button[data-q]');if(x){PK.q=+x.dataset.q;pkSync();hearChord()}});
$('pkHear').addEventListener('click',hearChord);
$('pk').addEventListener('close',()=>{const v=$('pk').returnValue;if(v=='ok'||v=='del')applyPick(v)});
const hitOf=e=>e.target.closest&&e.target.closest('.hit');
$('score').addEventListener('click',e=>{const h=hitOf(e);if(h)openPick(+h.dataset.b,+h.dataset.p)});
$('score').addEventListener('keydown',e=>{const h=hitOf(e);if(h&&(e.key=='Enter'||e.key==' ')){e.preventDefault();openPick(+h.dataset.b,+h.dataset.p)}});

// ---- Imprimir / PDF: a folha é redesenhada na largura do papel A4 e volta ao normal depois
$('print').addEventListener('click',()=>window.print());
addEventListener('beforeprint',()=>{st.printW=700;render()});addEventListener('afterprint',()=>{st.printW=0;render()});

// ---- Salvar no Repertório Palco: a música vai no próprio link (#importar=...), em base64url.
// O fragmento (#) não é enviado a servidor nenhum. O Repertório valida tudo e pergunta antes de salvar.
const REP=location.pathname.includes('/partitura-violao/')?new URL('../repertorio-palco/',location.href).href:'https://duhhdragon-arch.github.io/repertorio-palco/';
const b64u=s=>{const by=new TextEncoder().encode(s);let bin='';for(let i=0;i<by.length;i+=8192)bin+=String.fromCharCode.apply(null,by.subarray(i,i+8192));return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
// Cifra no formato do Repertório: 4 compassos por linha, marca de tempo [m:ss] a cada 8; "%" = repete o compasso anterior
function cifraRep(){const A=st.A,fl=flatKey(A.key),L=[],mmss=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 for(let i=0;i<A.bars.length;i+=4){if(i%8==0){if(i)L.push('');L.push(`[${mmss(Math.max(0,A.bars[i].t0))}]`)}
  L.push('| '+A.bars.slice(i,i+4).map(b=>b.ch.length?(b.ch.filter(c=>c.t).map(c=>chName(c.t,fl)).join(' ')||' '):'%').join(' | ')+' |')}
 return L.join('\n')}
function pacote(titulo,artista){const A=st.A,fl=flatKey(A.key),d=new Date().toLocaleDateString('pt-BR'),I=prof();
 return{v:1,app:'partitura',titulo,artista,tom:nm(A.key.r,fl)+(A.key.mi?'m':''),bpm:String(A.bpm),cifra:cifraRep(),
  notas:`Cifra tirada no Partitura (${I.clef=='g8'?'violão':'teclado, '+I.n.toLowerCase()}) em ${d}. Compasso ${st.bpb}/4.${st.edits?' Com acordes corrigidos à mão.':''} Conferir de ouvido.`}}
$('save').addEventListener('click',()=>{if(!st.A)return;const t=$('ttl').textContent;
 $('svNome').value=/^(Exemplo|Gravação de)/.test(t)?'':t.slice(0,200);$('svArt').value='';
 const A=st.A,fl=flatKey(A.key);$('svI').textContent=`Tom ${nm(A.key.r,fl)}${A.key.mi?'m':''} · ${A.bpm} bpm · ${A.bars.length} compassos. O Repertório abre numa aba nova e pergunta antes de salvar.`;
 $('sv').returnValue='';$('sv').showModal();$('svNome').focus()});
$('sv').addEventListener('close',()=>{if($('sv').returnValue!='ok')return;const nome=$('svNome').value.trim();if(!nome)return;
 const url=REP+'#importar='+b64u(JSON.stringify(pacote(nome,$('svArt').value.trim())));
 if(url.length>60000){$('msg').textContent='Música longa demais para mandar pelo link. Use "Copiar cifra" e cole no Repertório.';return}
 window.open(url,'_blank','noopener');$('msg').textContent='Abri o Repertório numa aba nova. Confirme lá para salvar.'});

// ---- Looper (pedido do tio, 26/11/2026): para treino, sem partitura. Grava N compassos, repete sem tranco e aceita camadas por cima.
// Tudo no relógio do áudio. O AudioWorklet carimba cada bloco do microfone com currentFrame (o quadro exato do contexto).
// O som que sai no quadro f volta pelo microfone no quadro f+L (L = atraso de ida e volta: alto-falante + microfone).
// Quem toca junto com o loop toca no que OUVE, então a camada de uma volta que começou no quadro T é o trecho [T+L, T+L+volta).
const LPW=`class R extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(4096);this.n=0;this.f=0}
process(i){const c=i[0]&&i[0][0];if(!c)return true;if(this.n+c.length>this.b.length){this.port.postMessage({f:this.f,d:this.b.slice(0,this.n)});this.n=0}
if(!this.n)this.f=currentFrame;this.b.set(c,this.n);this.n+=c.length;if(this.n>=2048){this.port.postMessage({f:this.f,d:this.b.slice(0,this.n)});this.n=0}return true}}
registerProcessor('lp-rec',R)`;
const LP={n:4,layers:[],click:true,T0:null,take:null,cal:false,ch:[],lat:null,src:''};
try{const o=JSON.parse(localStorage.getItem('partitura.lat')||'null');if(o&&typeof o=='object'&&Number.isFinite(o.ms)&&o.ms>=0&&o.ms<=600)LP.saved={ms:Math.round(o.ms),src:['medido','calibrado'].includes(o.src)?o.src:'ajustado'}}catch(e){}
const lpL=()=>LP.lat/1000,lpLoopS=()=>LP.len/LP.sr,lpBeatS=()=>LP.len/LP.sr/LP.nb,lpMsg=t=>{$('lpM').textContent=t};
// Filtro "notch" (RBJ): tira o clique do metrônomo (2093/2637 Hz) que vazar no microfone, senão ele fica gravado no loop
function notch(x,f,sr,Q){const w=2*Math.PI*f/sr,al=Math.sin(w)/(2*Q),c=Math.cos(w),a0=1+al,b0=1/a0,b1=-2*c/a0,a2=(1-al)/a0;
 let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=x[i],y=b0*v+b1*x1+b0*x2-b1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;x[i]=y}}
// Início de um clique de 2637 Hz: demodula (I/Q), janela de 2 ms e volta do pico até metade dele. -1 se não achou com folga sobre o ruído.
function lpOnset(x,sr){const w=2*Math.PI*2637/sr,W=Math.max(8,Math.round(.002*sr)),n=x.length,I=new Float32Array(n),Qd=new Float32Array(n),e=new Float32Array(n);
 for(let i=0;i<n;i++){I[i]=x[i]*Math.cos(w*i);Qd[i]=x[i]*Math.sin(w*i)}let si=0,sq=0,pk=0,pi=0;
 for(let i=0;i<n;i++){si+=I[i];sq+=Qd[i];if(i>=W){si-=I[i-W];sq-=Qd[i-W]}e[i]=Math.hypot(si,sq);if(e[i]>pk){pk=e[i];pi=i}}
 const fl=Float32Array.from(e).sort()[n>>1];if(pk<1e-5||pk<fl*8)return -1;let i=pi;while(i>0&&e[i-1]>=pk/2)i--;return i}
// Clique que vazou no microfone: um notch estreito tira só ~7 dB (o clique é curto, o som dele se espalha). Então usa um notch
// largo e forte (~-35 dB), mas SÓ em volta da hora de cada clique (o app sabe quando cada um tocou), e o resto fica intacto.
function lpTiraClique(raw,f0){const sr=LP.sr,fx=raw.slice();for(let p=0;p<2;p++){notch(fx,2093,sr,3);notch(fx,2637,sr,3)}
 const bs=lpBeatS(),L=lpL(),a=Math.round(.03*sr),b=Math.round(.11*sr),cf=Math.round(.005*sr),
  k0=Math.floor((f0/sr-L-LP.T0)/bs)-1,k1=Math.ceil(((f0+raw.length)/sr-L-LP.T0)/bs)+1;
 for(let k=k0;k<=k1;k++){const c=Math.round((LP.T0+k*bs+L)*sr)-f0;
  for(let i=Math.max(0,c-a);i<Math.min(raw.length,c+b);i++){const w=Math.min(1,Math.min(i-(c-a),c+b-i)/cf);raw[i]=raw[i]*(1-w)+fx[i]*w}}}
function lpGrab(f0,n){const y=new Float32Array(n);for(const c of LP.ch){const a=c.f-f0;if(a>=n||a+c.d.length<=0)continue;const s=Math.max(0,-a),e=Math.min(c.d.length,n-a);y.set(c.d.subarray(s,e),a+s)}return y}
async function lpMic(){if(LP.ctx)return true;
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.AudioWorkletNode){lpMsg('Este navegador não tem o que o looper precisa. Use o Chrome ou o Safari atualizados, pelo site.');return false}
 lpMsg('Pedindo o microfone…');let ms;
 try{ms=await pedeMic()}catch(e){lpMsg('Microfone bloqueado. Libere nas permissões do navegador.');return false}
 if(!$('lp').open){ms.getTracks().forEach(t=>t.stop());return false}
 const ctx=new AudioContext({latencyHint:'interactive'});await ctx.resume();
 const url=URL.createObjectURL(new Blob([LPW],{type:'text/javascript'}));try{await ctx.audioWorklet.addModule(url)}catch(e){ms.getTracks().forEach(t=>t.stop());ctx.close();lpMsg('Não consegui ligar a gravação do looper neste navegador.');return false}finally{URL.revokeObjectURL(url)}
 if(LP.layers.length&&ctx.sampleRate!==LP.lsr){LP.layers=[];lpMsg('O aparelho de som mudou; as camadas antigas foram apagadas.')}else lpMsg('');
 const out=ctx.createGain();out.connect(ctx.destination);const mix=ctx.createGain();mix.connect(out);
 const wk=new AudioWorkletNode(ctx,'lp-rec',{numberOfInputs:1,numberOfOutputs:1,channelCount:1,channelCountMode:'explicit'}),z=ctx.createGain();z.gain.value=0;
 Object.assign(LP,{ctx,ms,wk,out,mix,sr:ctx.sampleRate,ch:[]});
 (LP.fakeIn?LP.fakeIn(ctx):ctx.createMediaStreamSource(ms)).connect(wk);wk.connect(z);z.connect(ctx.destination); // fakeIn: só no teste (127.0.0.1)
 wk.port.onmessage=e=>{const m=e.data;if(!m||!(m.d instanceof Float32Array)||!Number.isFinite(m.f))return;LP.ch.push(m);while(LP.ch.length&&m.f-LP.ch[0].f>ctx.sampleRate*90)LP.ch.shift()};
 if(LP.saved){LP.lat=LP.saved.ms;LP.src=LP.saved.src}
 else{LP.lat=Math.min(600,Math.round(1000*((ctx.outputLatency||0)+(ctx.baseLatency||0)+((ms.getAudioTracks()[0]?.getSettings?.().latency)||0))));LP.src='estimado'}
 LP.layers.forEach(l=>{l.buf=lpBuf(l);l.src=null});lpMix();LP.iv=setInterval(lpTick,25);requestAnimationFrame(lpRaf);return true}
// Monta o som de uma camada a partir do trecho bruto: corta no atraso atual, emenda sem tranco e iguala o volume
function lpBuf(ly){const sr=LP.sr,n=LP.len,tl=Math.round(.3*sr),o=Math.max(0,Math.min(ly.raw.length-n-tl,ly.off0+Math.round((lpL()+(ly.adj||0)/1000)*sr))),y=ly.raw.slice(o,o+n);
 const fi=Math.round(.005*sr);for(let i=0;i<fi;i++)y[i]*=i/fi;
 for(let i=0;i<tl;i++)y[i]+=ly.raw[o+n+i]*(1-i/tl); // o som que passa do fim (nota ainda soando) volta no começo, como num pedal de loop
 let p=0;for(const v of y)p=Math.max(p,Math.abs(v));const g=p>1e-4?Math.min(6,.7/p):1;for(let i=0;i<n;i++)y[i]*=g;
 const b=LP.ctx.createBuffer(1,n,sr);b.copyToChannel(y,0);return b}
const lpPhase=t=>((((t-LP.T0)*LP.sr)%LP.len+LP.len)%LP.len)/LP.sr;
function lpStart(ly,at){if(ly.src)try{ly.src.stop()}catch(e){}const s=LP.ctx.createBufferSource(),g=LP.ctx.createGain();s.buffer=ly.buf;s.loop=true;g.gain.value=ly.on?1:0;
 s.connect(g);g.connect(LP.mix);s.start(at,lpPhase(at));ly.src=s;ly.gn=g}
function lpHalt(){LP.layers.forEach(l=>{if(l.src)try{l.src.stop()}catch(e){}l.src=null});LP.T0=null;LP.take=null}
// Exportar (pedido do tio, 29/11/2026: "falta a opção de exportação das camadas"): mistura as camadas ligadas como se
// ouve (mesmo ganho 0,9/√camadas, sem o clique), repete o loop até dar pelo menos LP_EXP_S segundos (2 a 8 voltas,
// no máximo 4 min) e termina com fade de 0,3 s. Sai em WAV mono 16 bits na taxa do microfone, pelo compartilhar.
const LP_EXP_S=20;
function lpExporta(){const on=LP.layers.filter(l=>l.on&&l.buf);if(!on.length){lpMsg('Ligue pelo menos uma camada para exportar.');return null}
 const n=LP.len,sr=LP.sr,v=Math.max(2,Math.min(8,Math.ceil(LP_EXP_S*sr/n),Math.floor(240*sr/n)||1)),g=.9/Math.sqrt(on.length),y=new Float32Array(n*v);
 for(const l of on){const d=l.buf.getChannelData(0);for(let k=0;k<v;k++)for(let i=0;i<n;i++)y[k*n+i]+=d[i]*g}
 let p=0;for(const s of y)p=Math.max(p,Math.abs(s));if(p>.98){const q=.98/p;for(let i=0;i<y.length;i++)y[i]*=q}
 const fo=Math.min(y.length,Math.round(.3*sr));for(let i=0;i<fo;i++)y[y.length-1-i]*=i/fo;
 return{y,sr,v}}
$('lpExp').addEventListener('click',()=>{const r=lpExporta();if(!r)return;
 const nome=`Loop-${LP.bpm}bpm-${LP.n}compassos-${LP.layers.filter(l=>l.on).length}camadas.wav`;
 enviaArq(new File([wav(r.y,r.sr)],nome,{type:'audio/wav'}),m=>lpMsg(`${r.v} voltas (${Math.round(r.y.length/r.sr)} s). `+m))});
function lpMix(){if(!LP.ctx)return;const a=LP.layers.filter(l=>l.on).length;LP.mix.gain.setTargetAtTime(.9/Math.sqrt(Math.max(1,a)),LP.ctx.currentTime,.02)}
// Contagem de 1 compasso antes de começar parado; o loop (e o clique) partem de T0
function lpCount(){const ctx=LP.ctx,bs=lpBeatS(),t1=ctx.currentTime+.3;for(let i=0;i<LP.bpb;i++)clickAt(ctx,t1+i*bs,i==0,.9,LP.out);LP.T0=t1+LP.bpb*bs;LP.k=0}
function lpTick(){const ctx=LP.ctx;if(!ctx)return;const now=ctx.currentTime;
 if(LP.T0!=null){const bs=lpBeatS();while(LP.T0+LP.k*bs<now+.15){const t=LP.T0+LP.k*bs;if(t>=now-.01&&(LP.click||(LP.take&&LP.take.first)))clickAt(ctx,t,LP.k%LP.bpb==0,.6,LP.out);LP.k++}}
 if(LP.take&&now>LP.take.end)lpFinish()}
async function lpRec(){if(LP.take||LP.cal)return;if(!await lpMic())return;const ctx=LP.ctx;
 if(!LP.layers.length){LP.bpm=st.cnt.bpm;LP.bpb=st.bpb;LP.nb=LP.n*LP.bpb;LP.len=Math.round(LP.nb*60/LP.bpm*LP.sr);LP.lsr=LP.sr;lpCount();LP.take={Tb:LP.T0,first:true}}
 else if(LP.T0==null){lpCount();LP.layers.forEach(l=>lpStart(l,LP.T0));LP.take={Tb:LP.T0}}
 else{const L=lpLoopS();LP.take={Tb:LP.T0+Math.ceil((ctx.currentTime+.12-LP.T0)/L)*L}} // grava a partir do próximo começo de volta
 LP.take.end=LP.take.Tb+lpLoopS()+lpL()+.3+.3;lpUI()}
function lpFinish(){const tk=LP.take;LP.take=null;const sr=LP.sr,M=Math.round(.25*sr),tl=Math.round(.3*sr),b0=Math.round(tk.Tb*sr),f0=b0+Math.round(lpL()*sr)-M;
 const raw=lpGrab(f0,LP.len+tl+2*M);lpTiraClique(raw,f0);
 let p=0;for(let i=M;i<raw.length-M;i++)p=Math.max(p,Math.abs(raw[i]));
 if(p<.003){lpMsg('Não ouvi nada nessa volta. Chegue o aparelho mais perto do instrumento.');if(!LP.layers.length)lpHalt();lpUI();return}
 const ly={raw,off0:b0-f0,on:true};ly.buf=lpBuf(ly);LP.layers.push(ly);lpMix();if(LP.T0!=null)lpStart(ly,LP.ctx.currentTime+.03);
 lpMsg(LP.layers.length==1?'Loop gravado. Toque por cima à vontade, ou grave uma camada.':`Camada ${LP.layers.length} gravada.`);lpUI()}
function lpPlay(){if(!LP.ctx)return;if(LP.T0!=null){lpHalt();lpUI();return}if(!LP.layers.length)return;LP.T0=LP.ctx.currentTime+.1;LP.k=0;LP.layers.forEach(l=>lpStart(l,LP.T0));lpUI()}
function lpSetLat(ms,src){LP.lat=Math.max(0,Math.min(600,Math.round(ms)));LP.src=src;LP.saved={ms:LP.lat,src};try{localStorage.setItem('partitura.lat',JSON.stringify(LP.saved))}catch(e){}
 if(LP.ctx){const at=LP.ctx.currentTime+.05;LP.layers.forEach(l=>{l.buf=lpBuf(l);if(LP.T0!=null)lpStart(l,at)})}lpUI()}
async function lpCal(){if(LP.take||LP.cal)return;if(!await lpMic())return;if(LP.T0!=null)lpHalt();LP.cal=true;lpUI();lpMsg('Medindo: fique em silêncio uns 4 segundos…');
 const ctx=LP.ctx,sr=LP.sr,ts=[],t1=ctx.currentTime+.3;for(let i=0;i<8;i++){ts.push(t1+i*.4);clickAt(ctx,t1+i*.4,true,1,LP.out)}
 await new Promise(r=>setTimeout(r,(t1+8*.4+.8-ctx.currentTime)*1000));if(!LP.ctx){LP.cal=false;return}
 // o mesmo detector no clique "perfeito" dá o viés do próprio detector, que é descontado
 const pad=Math.round(.1*sr),tp=new Float32Array(pad*2+Math.round(.06*sr));for(let i=0;i<tp.length-2*pad;i++){const t=i/sr,a=t<.005?t/.005:Math.pow(.001/.6,(t-.005)/.055);tp[pad+i]=a*Math.sin(2*Math.PI*2637*t)}
 const bias=lpOnset(tp,sr)-pad,ds=[];for(const t of ts){const f=Math.round(t*sr),o=lpOnset(lpGrab(f,Math.round(.6*sr)),sr);if(o>=0)ds.push((o-bias)/sr*1000)}
 ds.sort((a,b)=>a-b);const med=ds[ds.length>>1],ok=ds.filter(d=>Math.abs(d-med)<4).length;LP.cal=false;
 if(ok<5){lpMsg('Não consegui ouvir os cliques. Com fone isso é normal (o microfone não ouve): use "Calibrar tocando". Sem fone, aumente o volume e tente num lugar quieto.');lpUI();return}
 lpSetLat(med,'medido');lpMsg(`Atraso medido: ${LP.lat} ms. Fica guardado neste aparelho.`)}
// Calibrar tocando (27/11/2026): com fone o microfone não ouve os cliques, e a estimativa do navegador erra (o tio, com fone com fio
// no celular, ouvia a 2ª camada atrasada). Aqui quem toca dá uma nota curta junto com cada clique. A distância entre o clique
// e a nota no microfone é exatamente o que a camada precisa: saída do som + reação de quem toca + entrada do microfone.
const CT={n:8,cnt:2,gap:.8};
// Ataque de uma nota: envelope de 5 ms (clique tirado por notch largo) e a maior subida em 10 ms, em escala log; volta até meia subida
function lpAtaque(x,sr){const y=x.slice();for(let p=0;p<2;p++){notch(y,2093,sr,3);notch(y,2637,sr,3)}const W=Math.round(.005*sr),K=Math.round(.01*sr),n=y.length,e=new Float32Array(n);
 let s=0;for(let i=0;i<n;i++){s+=Math.abs(y[i]);if(i>=W)s-=Math.abs(y[i-W]);e[i]=s/W}const fl=Float32Array.from(e).sort()[n>>2]+1e-6;
 let best=0,bi=-1,pk=0;for(let i=K;i<n;i++){const d=Math.log((e[i]+fl)/(e[i-K]+fl));if(d>best){best=d;bi=i}pk=Math.max(pk,e[i])}
 if(bi<0||best<Math.log(3)||pk<fl*6)return -1;const lo=e[bi-K],mid=lo+.5*(e[bi]-lo);let i=bi;while(i>bi-K&&e[i-1]>mid)i--;return i-(W>>1)}
async function lpCalT(){if(LP.take||LP.cal)return;if(!await lpMic())return;if(LP.T0!=null)lpHalt();LP.cal='t';lpUI();lpMsg('Escute 2 cliques de contagem e toque uma nota curta junto com cada um dos 8 seguintes.');
 const ctx=LP.ctx,sr=LP.sr,t1=ctx.currentTime+.4,ts=[];LP.calT0=t1;
 for(let i=0;i<CT.cnt+CT.n;i++){const t=t1+i*CT.gap;clickAt(ctx,t,i<CT.cnt,1,LP.out);if(i>=CT.cnt)ts.push(t)}
 await new Promise(r=>setTimeout(r,(t1+(CT.cnt+CT.n)*CT.gap+.7-ctx.currentTime)*1000));if(!LP.ctx||LP.cal!=='t'){LP.cal=false;return}
 const ds=[];for(const t of ts){const a=Math.round((t-.2)*sr),o=lpAtaque(lpGrab(a,Math.round(.75*sr)),sr);if(o>=0)ds.push((a+o)/sr-t)}
 ds.sort((a,b)=>a-b);const med=ds[ds.length>>1],ok=ds.filter(d=>Math.abs(d-med)<.035).length;LP.cal=false;LP.calD=ds;
 if(ok<5){lpMsg('Só entendi '+ok+' de '+CT.n+' notas no tempo. Tente de novo tocando notas curtas e firmes, uma em cada clique.');lpUI();return}
 lpSetLat(Math.max(0,med*1000),'calibrado');lpMsg('Pronto: '+LP.lat+' ms. Fica guardado neste aparelho. Ao trocar de fone ou caixa, calibre de novo.')}
function lpUI(){const has=LP.layers.length>0,busy=!!LP.take||LP.cal,lock=has||busy||LP.T0!=null;
 const r=$('lpRec');r.textContent=has?'● Gravar camada':'● Gravar loop';r.disabled=busy||!LP.ctx;r.classList.toggle('on',!!LP.take);
 $('lpPlay').textContent=LP.T0!=null?'■ Parar':'▶ Tocar';$('lpPlay').disabled=(!has&&LP.T0==null)||LP.cal;
 $('lpUndo').disabled=!has||busy;$('lpClr').disabled=$('lpExp').disabled=!has||busy;$('lpCal').disabled=$('lpCalT').disabled=busy||!LP.ctx;
 document.querySelectorAll('#lpN button').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.n===LP.n);b.disabled=lock});$('lpDn').disabled=$('lpUp').disabled=lock;
 $('lpBpm').textContent=has?LP.bpm:st.cnt.bpm;$('lpClk').setAttribute('aria-pressed',LP.click);
 $('lpLat').textContent=LP.lat==null?'–':`${LP.lat} ms (${LP.src})`;
 $('lpL').innerHTML=has?LP.layers.map((l,i)=>`<button type="button" data-i="${i}" aria-pressed="${l.on}">${i+1} ${l.on?'🔊':'🔇'}</button>`).join(''):'<small>nenhuma ainda</small>';
 const as=$('lpAs');$('lpA').hidden=!has;if(has){if(as.options.length!=LP.layers.length){as.innerHTML=LP.layers.map((_,i)=>`<option value="${i}">${i+1}</option>`).join('');as.value=LP.layers.length-1}
  const a=LP.layers[+as.value]?.adj||0;$('lpAv').textContent=a?`${a>0?'adiantada':'atrasada'} ${Math.abs(a)} ms`:'no lugar';$('lpAd').disabled=a>=240||busy;$('lpAt').disabled=a<=-240||busy}}
function lpRaf(){if(!LP.ctx)return;const now=LP.ctx.currentTime,bpb=LP.bpb||st.bpb;let txt,beat=-1,prog=0,rec=false;
 if(LP.cal=='t'){const i=Math.floor((now-LP.calT0)/CT.gap+.5);txt=i<0?'Prepare-se…':i<CT.cnt?'Contagem: '+(i+1):i<CT.cnt+CT.n?'Toque junto: '+(i-CT.cnt+1)+' de '+CT.n:'Calculando…';beat=i>=0&&i<CT.cnt+CT.n?i%bpb:-1}
 else if(LP.cal)txt='Medindo o atraso…';
 else if(LP.T0==null)txt=LP.layers.length?'Parado':'Pronto para gravar';
 else{const bs=lpBeatS(),d=now-LP.T0,tk=LP.take;
  if(d<0){const i=bpb+Math.floor(d/bs);beat=Math.max(0,i);txt=`Contagem: ${Math.max(1,i+1)}`;rec=!!tk}
  else{const ph=lpPhase(now),bt=Math.floor(ph/bs),bar=Math.floor(bt/bpb)+1;beat=bt%bpb;prog=ph/lpLoopS();
   if(tk&&now>=tk.Tb&&now<tk.Tb+lpLoopS()){rec=true;txt=tk.first?`Gravando · compasso ${bar} de ${LP.n}`:`Gravando camada ${LP.layers.length+1} · compasso ${bar}`}
   else if(tk&&now<tk.Tb){txt='Grava na próxima volta: prepare-se';rec=true}
   else if(tk)txt='Guardando…';else txt=`Tocando · compasso ${bar} de ${LP.n}`}}
 if($('lpS').textContent!==txt)$('lpS').textContent=txt;$('lpV').classList.toggle('rec',rec);$('lpP').style.width=(prog*100).toFixed(1)+'%';
 const bx=$('lpB');if(bx.children.length!==bpb)bx.innerHTML='<i></i>'.repeat(bpb);[...bx.children].forEach((d,j)=>d.classList.toggle('on',j===beat));
 requestAnimationFrame(lpRaf)}
function lpClose(){clearInterval(LP.iv);lpHalt();LP.cal=false;if(LP.ms)LP.ms.getTracks().forEach(t=>t.stop());if(LP.ctx)LP.ctx.close().catch(()=>{});LP.ctx=LP.ms=null;LP.ch=[]} // desliga o microfone de verdade
$('lpBtn').addEventListener('click',async()=>{if(R.on){$('msg').textContent='Pare a gravação antes de abrir o looper.';return}stop();lpMsg('');$('lpD').open=!(LP.saved&&LP.saved.src=='calibrado');$('lp').showModal();lpUI();await lpMic();lpUI()});
$('lp').addEventListener('close',lpClose);
$('lpRec').addEventListener('click',lpRec);$('lpPlay').addEventListener('click',lpPlay);$('lpCal').addEventListener('click',lpCal);$('lpCalT').addEventListener('click',lpCalT);
$('lpUndo').addEventListener('click',()=>{const l=LP.layers.pop();if(l&&l.src)try{l.src.stop()}catch(e){}if(!LP.layers.length)lpHalt();lpMix();lpMsg('Última camada apagada.');lpUI()});
$('lpClr').addEventListener('click',()=>{if(!confirm('Apagar o loop e todas as camadas?'))return;lpHalt();LP.layers=[];lpMsg('');lpUI()});
$('lpClk').addEventListener('click',()=>{LP.click=!LP.click;lpUI()});
$('lpN').addEventListener('click',e=>{const b=e.target.closest('button[data-n]');if(b&&!b.disabled){LP.n=+b.dataset.n;lpUI()}});
$('lpDn').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm-1);cntSync();lpUI()});$('lpUp').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm+1);cntSync();lpUI()});
$('lpLd').addEventListener('click',()=>lpSetLat((LP.lat||0)-5,'ajustado'));$('lpLu').addEventListener('click',()=>lpSetLat((LP.lat||0)+5,'ajustado'));
// Acertar uma camada de ouvido (tio, 29/11/2026: a camada de pad parecia atrasadinha). O pad e as strings demoram a abrir o
// som: mesmo com o atraso do aparelho certo, soam depois do piano. Desloca só aquela camada, de 20 em 20 ms (até 240 ms
// para cada lado), usando a folga de 0,25 s gravada antes e depois de cada volta (raw). Não precisa gravar de novo.
function lpAjusta(d){const l=LP.layers[+$('lpAs').value];if(!l||!LP.ctx||LP.take||LP.cal)return;l.adj=Math.max(-240,Math.min(240,(l.adj||0)+d));l.buf=lpBuf(l);
 if(LP.T0!=null)lpStart(l,LP.ctx.currentTime+.03);lpUI()}
$('lpAd').addEventListener('click',()=>lpAjusta(20));$('lpAt').addEventListener('click',()=>lpAjusta(-20));$('lpAs').addEventListener('change',lpUI);
$('lpL').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b)return;const l=LP.layers[+b.dataset.i];if(!l)return;l.on=!l.on;
 if(l.gn&&LP.ctx)l.gn.gain.setTargetAtTime(l.on?1:0,LP.ctx.currentTime,.01);lpMix();lpUI()});

// ---- Modo offline: o service worker guarda o app no aparelho (só funciona em HTTPS ou localhost)
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});

if(location.hostname=='127.0.0.1')window.__P={st,run,analyse,setMode,setIns,kb,pluck,forma,BPS,setSeed:v=>{seed=v},LP,lpOnset,notch,lpCalT,CT,gvNovo,gvList,lpExporta,latConta,clickAt};
// ---- Abas (29/11/2026). Gravar · Folha · Treino · Sobre. A aba atual fica no sessionStorage: sobrevive quando o Android
// recarrega a aba do navegador, mas não vaza para outras abas nem fica guardada depois de fechar.
const ABAS=['gravar','folha','treino','sobre'];
const ssGet=k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},ssSet=(k,v)=>{try{sessionStorage.setItem(k,v)}catch(e){}};
function aba(n,foco){if(!ABAS.includes(n))n='gravar';let mudou=false;
 document.querySelectorAll('[role=tab]').forEach(t=>{const on=t.dataset.aba==n,p=$(t.getAttribute('aria-controls'));t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;
  if(p.hidden==on){p.hidden=!on;mudou=true}if(on&&foco)t.focus()});
 st.aba=n;ssSet('partitura.aba',n);if(mudou&&typeof scrollTo=='function'&&scrollY>0)scrollTo({top:0});if(n=='folha'&&st.wrP)escreve()}
// Teclado: setas trocam de aba (padrão de abas do WAI-ARIA)
document.querySelectorAll('[role=tab]').forEach((t,i,L)=>{t.addEventListener('click',()=>aba(t.dataset.aba));
 t.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key],j=e.key=='Home'?0:e.key=='End'?L.length-1:d?(i+d+L.length)%L.length:-1;if(j<0)return;e.preventDefault();aba(L[j].dataset.aba,true)})});
$('now').addEventListener('click',()=>aba('folha'));
aba(ssGet('partitura.aba')||'gravar');
setIns(st.ins);
// Ao abrir: volta a última gravação guardada (o Android costuma recarregar a aba quando se vai a outro app). Sem nenhuma, a demo.
if(window.indexedDB)gvList().then(L=>L.length?gvAbrir(L[0].id,true):false).catch(()=>false).then(ok=>{if(!ok&&!st.buf)showDemo()});else showDemo();
}
