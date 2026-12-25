// Sons gerados aqui mesmo: violão (Karplus-Strong), teclado (wavetable), clique do metrônomo e a demo C–Am–F–G.
import {SR,st} from './estado.js';

// O clique é agudo (2–2,6 kHz), acima da faixa que a análise escuta (55–1760 Hz): se vazar no microfone, não vira acorde
export function clickAt(ctx,t,acc,v=1,dest){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=acc?2637:2093;o.type='sine';
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime((acc?.6:.4)*v,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+.06);o.connect(g);g.connect(dest||ctx.destination);o.start(t);o.stop(t+.08)}
// Aleatório com semente fixa: a demo sai sempre igual (e já conferida), em vez de variar a cada abertura
export let seed=1;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
export const setSeed=v=>{seed=v}; // só para o gancho de teste (__P): import não pode ser reatribuído de fora
// Demo: C – Am – F – G, 96 bpm, no timbre escolhido
export function demo(){seed=20261125;if(st.ins=='voz')return demoVoz();if(st.ins=='baixo')return demoBaixo();const gt=st.ins=='guitarra',I=gt?'violao':TB[st.ins]||st.ins=='violao'?st.ins:'piano',bpm=96,b=60/bpm,bars=8;
 const x=new Float32Array(Math.ceil((bars*4*b+1.5)*SR)),st0=Math.round(.15*SR);
 if(I=='violao'){const prog=[[48,52,55,60,64],[45,52,57,60,64],[41,48,53,57,60,65],[43,47,50,55,59,67]];
  for(let i=0;i<bars;i++){const v=prog[i%4];for(let k=0;k<4;k++){const t0=st0+Math.round((i*4+k)*b*SR),dn=k%2==0,ns=dn?v:[...v].reverse().slice(0,4);ns.forEach((m,j)=>{const a=[x,t0+j*Math.round(.012*SR),m,Math.round(b*SR*1.05),dn?.25:.14];gt?corda(...a,'guitarra'):pluck(...a)})}}}
 else{const prog=[[36,48,60,64,67],[33,45,60,64,69],[29,41,60,65,69],[31,43,59,62,67]],B=Math.round(b*SR);
  for(let i=0;i<bars;i++){const v=prog[i%4],t=k=>st0+Math.round((i*4+k)*b*SR);
   if(I=='piano'){v.slice(0,2).forEach(m=>{kb(x,t(0),m,2*B,.2,I);kb(x,t(2),m,2*B,.16,I)});for(let k=0;k<4;k++)v.slice(2).forEach(m=>kb(x,t(k),m,B,k%2?.1:.14,I))}
   else if(I=='orgao'){for(const k of[0,2])v.forEach(m=>kb(x,t(k),m,2*B-Math.round(.06*SR),.08,I))}
   else v.forEach(m=>kb(x,t(0),m,4*B,.08,I))}}
 let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));if(mx>0){const g=.5/mx;for(let i=0;i<x.length;i++)x[i]*=g}
 return x}
// Demo da voz: uma melodia simples (composta aqui), cantada por uma "voz" sintética: harmônicos que caem, vibrato de 5,5 Hz
// e ataque de 60 ms. Notas e durações em tempos, a 96 bpm.
export function demoVoz(){seed=20261125;const b=60/96,M=[[60,1],[62,1],[64,1],[65,1],[67,2],[67,2],[69,1],[67,1],[65,1],[64,1],[62,4],[64,1],[65,1],[67,1],[69,1],[67,2],[64,2],[62,1],[64,1],[62,1],[59,1],[60,4]];
 const tot=M.reduce((s,n)=>s+n[1],0),x=new Float32Array(Math.ceil((tot*b+1.5)*SR));let t=.15;
 for(const[m,d]of M){const f0=440*2**((m-69)/12),a=Math.round(t*SR),n=Math.round((d*b-.04)*SR);let ph=0;
  for(let i=0;i<n&&a+i<x.length;i++){const s=i/SR,f=f0*(1+.006*Math.sin(2*Math.PI*5.5*s)*Math.min(1,s/.3)),env=Math.min(1,s/.06)*Math.min(1,(n-i)/(.08*SR));ph+=2*Math.PI*f/SR;
   let v=0;for(let h=1;h<=8;h++)v+=Math.sin(h*ph)/(h*h*.6+.4);x[a+i]+=.25*env*v}t+=d*b}
 let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));if(mx>0){const g=.5/mx;for(let i=0;i<x.length;i++)x[i]*=g}return x}
// Demo do baixo: linha de baixo (composta aqui) em C – Am – F – G, duas vezes, a 96 bpm: fundamental, quinta, oitava, quinta.
// Corda pinçada: harmônicos que somem mais rápido que a fundamental; a fundamental vem mais fraca que o 2º harmônico, como
// chega num microfone pequeno.
export function demoBaixo(){seed=20261125;const b=60/96,R=[36,33,29,31,36,33,29,31],M=R.flatMap(r=>[r,r+7,r+12,r+7]);
 const x=new Float32Array(Math.ceil((M.length*b+1.5)*SR));let t=.15;
 for(const m of M){const f0=440*2**((m-69)/12),a=Math.round(t*SR),n=Math.round((b-.03)*SR);
  for(let i=0;i<n&&a+i<x.length;i++){const s=i/SR,env=Math.min(1,s/.005)*Math.min(1,(n-i)/(.02*SR));let v=0;
   for(let h=1;h<=10;h++)v+=(h==1?.6:1/h)*Math.exp(-s*(1.2+.9*h))*Math.sin(2*Math.PI*h*f0*s);x[a+i]+=.3*env*v}t+=b}
 let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));if(mx>0){const g=.5/mx;for(let i=0;i<x.length;i++)x[i]*=g}return x}

// Síntese aditiva simples dos timbres de teclado. H: amplitude por harmônico; a/r: ataque/soltura (s); dec: decaimento (piano); v: vozes desafinadas (chorus)
export const TB={piano:{H:[1,.5,.3,.2,.12,.08,.05,.03],a:.004,r:.08,dec:1,v:[0]},
 orgao:{H:[1,.7,.5,.4,0,.2,0,.2],a:.015,r:.04,dec:0,v:[0]},
 strings:{H:[1,.5,.33,.25,.2,.17,.14,.12],a:.25,r:.3,dec:0,v:[-.004,.005],vib:.003},
 pad:{H:[1,.33,.17,.1,.06,.04],a:.6,r:.8,dec:0,v:[-.006,.006]}};
// Wavetable: um ciclo da onda pré-calculado e lido em loop (muito mais rápido que somar senos por amostra).
// Piano: harmônicos 1–2 e 3+ em tabelas separadas, com decaimentos diferentes (agudos somem antes).
export function kb(x,t0,m,dur,amp,tim){const T=TB[tim],f=440*2**((m-69)/12),Z=2048,A=T.a*SR,Rl=T.r*SR,end=Math.min(x.length,t0+dur+Rl);
 const mk=(h0,h1)=>{const w=new Float32Array(Z);for(let h=h0;h<=Math.min(h1,T.H.length);h++){if(!T.H[h-1]||f*h>9000)continue;for(let i=0;i<Z;i++)w[i]+=T.H[h-1]*Math.sin(2*Math.PI*h*i/Z)}return w};
 const wa=mk(1,T.dec?2:99),wb=T.dec?mk(3,99):null,da=T.dec?Math.exp(-1.55/SR):1,db=Math.exp(-2.8/SR);let ga=1,gb=1;
 const ph=T.v.map(()=>rnd()),inc=T.v.map(d=>f*(1+d)/SR),nv=T.v.length;
 for(let i=0;t0+i<end;i++){let env=Math.min(1,i/A);if(i>dur)env*=Math.max(0,1-(i-dur)/Rl);
  const vb=T.vib?1+T.vib*Math.sin(2*Math.PI*5.5*i/SR)*Math.min(1,i/(.4*SR)):1;let s=0;
  for(let vi=0;vi<nv;vi++){let p=ph[vi]+inc[vi]*vb;p-=Math.floor(p);ph[vi]=p;const k=(p*Z)|0;s+=wa[k]*ga+(wb?wb[k]*gb:0)}
  ga*=da;gb*=db;x[t0+i]+=amp*env*s/nv}}
export function pluck(x,t0,m,dur,amp){const L=Math.round(SR/(440*2**((m-69)/12))),d=new Float32Array(L);for(let i=0;i<L;i++)d[i]=rnd()*2-1;let p=0;for(let i=0;i<dur&&t0+i<x.length;i++){const q=(p+1)%L,v=d[p];d[p]=.4985*(d[p]+d[q]);x[t0+i]+=v*amp*(i>dur-220?(dur-i)/220:1);p=q}}
// Corda afinada do treino de ouvido e da guitarra (25/12/2026). O pluck() acima arredonda o ciclo para amostras inteiras: serve
// para as demos e a análise (já conferidas com ele), mas no agudo desafina até ~25 cents, e quem treina o ouvido merece
// intervalo certo. Aqui a fração do ciclo entra num filtro passa-tudo. tipo: 'violao' | 'guitarra' (captador perto da
// ponte, som que segura mais e uma saturação leve, como um amplificador limpo).
export function corda(x,t0,m,dur,amp,tipo){const gt=tipo=='guitarra',f=440*2**((m-69)/12),T=SR/f,S=Math.min(gt?.22:.35,(gt?50:80)/f),N=Math.floor(T-S-.5),D=T-S-N,C=(1-D)/(1+D);
 const t60=Math.max(.7,(gt?9:6)*(110/f)**.35),rho=10**(-3/(f*t60)),e=new Float32Array(N),d=new Float32Array(N);let lp=0,me=0;
 for(let i=0;i<N;i++){lp+=(gt?.55:.75)*(rnd()*2-1-lp);e[i]=lp;me+=lp/N}
 const pk=Math.max(1,Math.round(N*(gt?.12:.2)));for(let i=0;i<N;i++)d[i]=e[i]-me-(e[(i-pk+N)%N]-me)*.9;
 const n=Math.max(0,Math.min(dur,x.length-t0)),y=new Float32Array(n);let p=0,a1=0,ap=0,ax=0,mx=0;
 for(let i=0;i<n;i++){const v=d[p];y[i]=v;const s=rho*((1-S)*v+S*a1);a1=v;const o=C*s+ax-C*ap;ax=s;ap=o;d[p]=o;p=p+1==N?0:p+1;const w=Math.abs(v);if(w>mx)mx=w}
 if(!mx)return;let l=0;const fim=Math.min(n,Math.round(.02*SR));
 for(let i=0;i<n;i++){let v=y[i]/mx;if(gt){v=Math.tanh(2.4*v)/.984;l+=.5*(v-l);v=l}if(i<22)v*=i/22;if(i>=n-fim)v*=(n-i)/fim;x[t0+i]+=amp*v}}
