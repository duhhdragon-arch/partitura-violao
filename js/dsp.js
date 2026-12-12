// Processamento de sinal puro (sem tela): FFT, quadros (chroma, volume, fluxo, altura), reamostragem, WAV, YIN e
// o atraso medido nos cliques da contagem.
import {SR,N,HOP,prof} from './estado.js';

export function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a),h=len>>1;for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<h;k++){const p=i+k,q=p+h,tr=re[q]*cr-im[q]*ci,ti=re[q]*ci+im[q]*cr;re[q]=re[p]-tr;im[q]=im[p]-ti;re[p]+=tr;im[p]+=ti;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}}

export function frames(x){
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

// Atraso do som medido na própria contagem (30/11/2026). Gravação do tio de 29/11: som do celular saindo pelas caixas do
// teclado (Bluetooth), o clique chegava ~0,39 s depois, o navegador informou bem menos, e a grade do metrônomo jogou a
// melodia inteira meio tempo para o lado. Na contagem só tocam os cliques, em horas que o app conhece, e ninguém está
// tocando ainda. x: áudio (taxa sr) desde o início do trecho guardado; cl: [{i (amostra em que o clique foi tocado), f (Hz)}].
// Demodula (I/Q, janela de 3 ms) e procura de 0 a 0,7 s o atraso em que os cliques aparecem juntos; o 1º (2637 Hz, os
// outros 2093) é único e tira a dúvida de um tempo inteiro. Com fone de ouvido o microfone não ouve o clique e volta
// null (fica a estimativa do navegador). Regra de ouro: nunca um atraso errado; na dúvida, null (testes/teste10.mjs).
// Só conta como clique (30/11/2026, a 1ª versão "mediu" 486–617 ms no bipe de onda quadrada do microfone falso do Chrome):
// - forte: 8× acima do ruído (mediana) naquela frequência;
// - ESTREITO: numa janela de 20 ms (separa ±50 Hz) a frequência do clique tem 3× mais que as vizinhas (±150 e ±300 Hz).
//   Clique é seno puro; pulso, batida, ruído e onda quadrada espalham energia (até o harmônico de um bipe de 440 Hz em
//   2200 Hz, perto dos 2093, cai numa vizinha);
// - com SUBIDA: de 25 a 8 ms antes estava quieto (< 1/4 do pico). Nota segurada já estava soando;
// - e pelo menos 3 cliques (no 3/4, os 3) concordando a menos de 20 ms. A validação entra na própria busca, para um bipe
//   que coincide com o tempo não roubar o lugar dos cliques de verdade.
export const LAT_ESTREITO=3,LAT_MIN=3;
export function latConta(x,sr,cl){const W=Math.max(8,Math.round(.003*sr)),n=x.length,E={};
 for(const f of new Set(cl.map(c=>c.f))){const w=2*Math.PI*f/sr,e=new Float32Array(n);let si=0,sq=0;
  for(let i=0;i<n;i++){si+=x[i]*Math.cos(w*i);sq+=x[i]*Math.sin(w*i);if(i>=W){si-=x[i-W]*Math.cos(w*(i-W));sq-=x[i-W]*Math.sin(w*(i-W))}e[i]=Math.hypot(si,sq)/W}
  E[f]={e,fl:Float32Array.from(e).sort()[n>>1]||1e-9}}
 const L=Math.round(.02*sr),han=new Float32Array(L).map((_,k)=>.5-.5*Math.cos(2*Math.PI*k/L));
 const mag=(p,f)=>{const w=2*Math.PI*f/sr;let si=0,sq=0;for(let k=0;k<L;k++){const v=x[p+k]*han[k];si+=v*Math.cos(w*k);sq+=v*Math.sin(w*k)}return Math.hypot(si,sq)};
 // onda do clique que começa perto de a: pico em [a,a+2W], volta até meia altura; null se não parece clique
 const cache=new Map();
 const onset=(c,a)=>{const{e}=E[c.f];let p=a,pk=0;for(let k=a;k<a+2*W&&k<n;k++)if(e[k]>pk){pk=e[k];p=k}
  while(p>0&&e[p-1]>=pk/2)p--;const key=c.f+':'+p;if(cache.has(key))return cache.get(key);let ok=p+L<n;
  if(ok){const b0=p-Math.round(.025*sr),b1=p-Math.round(.008*sr);let m=0,k0=Math.max(0,b0);for(let k=k0;k<b1;k++)m=Math.max(m,e[k]);if(b1<=k0||m>=pk/4)ok=false}
  if(ok){const m0=mag(p,c.f);for(const o of[-300,-150,150,300])if(m0<LAT_ESTREITO*mag(p,c.f+o)){ok=false;break}}
  const r=ok?p:null;cache.set(key,r);return r};
 const at=(c,d)=>{const{e,fl}=E[c.f],a=c.i+d;if(a<0||a+W>=n)return 0;let m=0;for(let k=a;k<a+2*W;k++)m=Math.max(m,e[k]);m/=fl;return m>=8&&onset(c,a)!==null?m:0};
 let bd=-1,bs=0;for(let d=0;d<=.7*sr;d+=Math.round(sr/1000)){let s=0;for(const c of cl)s+=Math.min(30,at(c,d));if(s>bs){bs=s;bd=d}}
 if(bd<0)return null;
 const ds=[];for(const c of cl){if(!at(c,bd))continue;const p=onset(c,c.i+bd);if(p!==null)ds.push((p-c.i)/sr-.0015)}
 const need=Math.min(LAT_MIN,cl.length);if(ds.length<need)return null;
 ds.sort((a,b)=>a-b);const md=ds[ds.length>>1];return ds.filter(v=>Math.abs(v-md)<.02).length>=need?Math.max(0,md):null}

export function rs(x,from){if(from==SR)return x;const r=from/SR,n=Math.floor(x.length/r),y=new Float32Array(n);for(let i=0;i<n;i++){const p=i*r,a=Math.floor(p),f=p-a;y[i]=(x[a]||0)*(1-f)+(x[a+1]||0)*f}return y}

// Compartilhar o áudio analisado como WAV (mono, 22050 Hz, 16 bits: ~2,6 MB por minuto). O arquivo só sai do aparelho
// se a pessoa escolher para onde mandar (Web Share API). Sem ela (computador), baixa o arquivo.
export function wav(x,sr){const n=x.length,b=new DataView(new ArrayBuffer(44+2*n)),w=(o,t)=>{for(let i=0;i<t.length;i++)b.setUint8(o+i,t.charCodeAt(i))};
 w(0,'RIFF');b.setUint32(4,36+2*n,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,sr,true);b.setUint32(28,2*sr,true);b.setUint16(32,2,true);b.setUint16(34,16,true);
 w(36,'data');b.setUint32(40,2*n,true);for(let i=0;i<n;i++)b.setInt16(44+2*i,Math.max(-1,Math.min(1,x[i]))*32767,true);return new Blob([b],{type:'audio/wav'})}

// ---- Afinador: YIN (de Cheveigné & Kawahara, 2002). Acha o período pela "função diferença" do sinal com ele
// mesmo atrasado, normalizada; interpola entre amostras para ter precisão de cents. Faixa: 38–1200 Hz.
export function yin(x,sr){const W=x.length>>1,lo=Math.floor(sr/1200),hi=Math.min(W-2,Math.ceil(sr/38));let e=0;for(let i=0;i<x.length;i++)e+=x[i]*x[i];if(Math.sqrt(e/x.length)<.008)return null;
 const d=new Float32Array(hi+2);for(let l=1;l<=hi+1;l++){let s=0;for(let i=0;i<W;i++){const v=x[i]-x[i+l];s+=v*v}d[l]=s}
 const c=new Float32Array(hi+2);c[0]=1;let run=0;for(let l=1;l<=hi+1;l++){run+=d[l];c[l]=run?d[l]*l/run:1}
 let L=-1;for(let l=lo;l<=hi;l++)if(c[l]<.12){while(l+1<=hi&&c[l+1]<c[l])l++;L=l;break}
 if(L<0){let m=1;for(let l=lo;l<=hi;l++)if(c[l]<m){m=c[l];L=l}if(m>.3)return null}
 const a=c[L-1],b=c[L],g=c[L+1],den=a-2*b+g,p=den?L+(a-g)/(2*den):L;return{f:sr/p,conf:1-b}}
// ---- Tocar mais devagar sem mudar o tom (12/12/2026, ideia 16: tirar música de ouvido). WSOLA (Waveform Similarity
// Overlap-Add): janelas de Hann de N amostras (~46 ms a 22050 Hz) coladas a cada HS na saída; na entrada, a janela k
// "deveria" começar em k·HS·a, mas pode andar até ±TOL para a onda continuar igual à que a janela anterior traria
// (correlação normalizada), e é isso que evita o som "picotado" ou com eco metálico. a < 1 = mais devagar (a 0,7 o
// áudio fica 1/0,7 = 1,43× mais longo); a altura das notas não muda porque cada janela é tocada na velocidade original.
// Busca em duas etapas (passo 4 em atraso e amostra, depois ±3 fino) para 4 min de música levarem ~1 s.
// prog(f) opcional: chamado de tempos em tempos com a fração pronta; aí a função também cede a vez ao navegador.
export const WS_N=1024,WS_HS=512,WS_TOL=256;
export async function estica(x,a,prog){const n=x.length;if(!(a>0)||a===1||n<WS_N*2)return Float32Array.from(x);
 const N=WS_N,HS=WS_HS,O=N-HS,TOL=WS_TOL,L=Math.floor(n/a),K=Math.ceil(L/HS)+1,y=new Float32Array(K*HS+N),w=new Float32Array(N);
 for(let i=0;i<N;i++)w[i]=.5-.5*Math.cos(2*Math.PI*i/N); // Hann periódica: com passo N/2 soma exatamente 1
 const cor=(p,t,st)=>{let c=0,e=0;for(let i=0;i<O;i+=st){const v=x[p+i];c+=v*x[t+i];e+=v*v}return e>1e-12?c/Math.sqrt(e):-1};
 let prev=0,t0=performance.now();
 for(let k=0;k<K;k++){let pos=Math.round(k*HS*a);
  if(k>0){const t=prev+HS,lo=Math.max(0,pos-TOL),hi=Math.min(n-N,pos+TOL);
   if(t+O<=n&&lo<=hi){let et=0;for(let i=0;i<O;i+=4)et+=x[t+i]*x[t+i];
    if(et>1e-9){let b=pos<lo?lo:pos>hi?hi:pos,bc=-Infinity;for(let p=lo;p<=hi;p+=4){const c=cor(p,t,4);if(c>bc){bc=c;b=p}}
     const f0=Math.max(lo,b-3),f1=Math.min(hi,b+3);bc=-Infinity;let bf=b;for(let p=f0;p<=f1;p++){const c=cor(p,t,1);if(c>bc){bc=c;bf=p}}pos=bf}
    else pos=Math.min(Math.max(pos,lo),hi)}}
  if(pos+N>n)pos=Math.max(0,n-N);const o=k*HS;for(let i=0;i<N&&pos+i<n;i++)y[o+i]+=x[pos+i]*w[i];prev=pos;
  if(prog&&performance.now()-t0>40){prog(k/K);await new Promise(r=>setTimeout(r));t0=performance.now()}}
 // A 1ª janela só tem a metade de subida da Hann: o começo ganha um fade de entrada de 23 ms (imperceptível)
 return y.subarray(0,L)}
