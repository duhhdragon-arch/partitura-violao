// Looper (treino): camadas em fase pelo relógio do áudio, calibração do atraso, exportar.
import {st} from './estado.js';
import {wav} from './dsp.js';
import {$} from './dom.js';
import {clickAt} from './sintese.js';
import {pedeMic,R,clampB,cntSync,pvStop,tap} from './gravar.js';
import {enviaArq,enviaVarios,crc32} from './guardar.js';
import {stop} from './app.js';
import {lpAuto,lpRestaura,lpNome,lpBase} from './lpsalva.js';
import {BAT,batLp,batLooper,batUI,batCompasso} from './bateria.js';

// ---- Looper (pedido do tio, 26/11/2026): para treino, sem partitura. Grava N compassos, repete sem tranco e aceita camadas por cima.
// Tudo no relógio do áudio. O AudioWorklet carimba cada bloco do microfone com currentFrame (o quadro exato do contexto).
// O som que sai no quadro f volta pelo microfone no quadro f+L (L = atraso de ida e volta: alto-falante + microfone).
// Quem toca junto com o loop toca no que OUVE, então a camada de uma volta que começou no quadro T é o trecho [T+L, T+L+volta).
// O processador do AudioWorklet fica em js/lp-worklet.js
// modo: 'loop' (N compassos que repetem) ou 'cont' (gravação contínua, multipista: a 1ª vai até Parar, as camadas tocam do
// começo uma vez e gravam por cima). Pedido do tio, 05/12/2026: "gravação com tempo indeterminado e camadas em cima".
export const LP={n:4,layers:[],click:true,T0:null,take:null,cal:false,ch:[],lat:null,src:'',modo:'loop',livre:false};
export const LP_CONT_MAX=300; // contínua: até 5 min por gravação (o bruto fica na memória: ~58 MB a 48 kHz)
try{const o=JSON.parse(localStorage.getItem('partitura.lat')||'null');if(o&&typeof o=='object'&&Number.isFinite(o.ms)&&o.ms>=0&&o.ms<=600)LP.saved={ms:Math.round(o.ms),src:['medido','calibrado'].includes(o.src)?o.src:'ajustado'}}catch(e){}
export const lpL=()=>LP.lat/1000,lpLoopS=()=>LP.len/LP.sr,lpBeatS=()=>LP.modo=='cont'?60/LP.bpm:LP.len/LP.sr/LP.nb,lpCont=()=>LP.modo=='cont',lpLivre=()=>LP.modo=='cont'&&!!LP.livre,lpMsg=t=>{$('lpM').textContent=t};
// Filtro "notch" (RBJ): tira o clique do metrônomo (2093/2637 Hz) que vazar no microfone, senão ele fica gravado no loop
export function notch(x,f,sr,Q){const w=2*Math.PI*f/sr,al=Math.sin(w)/(2*Q),c=Math.cos(w),a0=1+al,b0=1/a0,b1=-2*c/a0,a2=(1-al)/a0;
 let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=x[i],y=b0*v+b1*x1+b0*x2-b1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;x[i]=y}}
// Início de um clique de 2637 Hz: demodula (I/Q), janela de 2 ms e volta do pico até metade dele. -1 se não achou com folga sobre o ruído.
export function lpOnset(x,sr,f=2637,jan=.002){const w=2*Math.PI*f/sr,W=Math.max(8,Math.round(jan*sr)),n=x.length,I=new Float32Array(n),Qd=new Float32Array(n),e=new Float32Array(n);
 for(let i=0;i<n;i++){I[i]=x[i]*Math.cos(w*i);Qd[i]=x[i]*Math.sin(w*i)}let si=0,sq=0,pk=0,pi=0;
 for(let i=0;i<n;i++){si+=I[i];sq+=Qd[i];if(i>=W){si-=I[i-W];sq-=Qd[i-W]}e[i]=Math.hypot(si,sq);if(e[i]>pk){pk=e[i];pi=i}}
 const fl=Float32Array.from(e).sort()[n>>1];if(pk<1e-5||pk<fl*8)return -1;let i=pi;while(i>0&&e[i-1]>=pk/2)i--;return i}
// Clique que vazou no microfone (alto-falante). Até 01/12/2026 era um notch largo (~1,7 a 2,9 kHz, -35 dB) em volta da hora
// de CADA clique, vazado ou não: no pad (som contínuo) isso abria um buraco no agudo a cada tempo e soava como o acorde
// batido de novo (exportação do tio, 01/12/2026). Agora: (1) só mexe onde o clique aparece mesmo na gravação (com fone,
// nada); (2) o clique é um seno de frequência e envelope conhecidos, então acha a hora exata e SUBTRAI a parte do som que
// tem aquele formato (mínimos quadrados: ganho e fase, que é o que o alto-falante muda num seno); (3) o que sobra (eco da
// sala) sai com um notch estreito (Q 30, ~90 Hz) só por 0,15 s. O resto do som fica intacto.
export const CK_Q=30;
// kMax: último tempo onde pode ter clique (com a bateria no lugar do clique, só a contagem, k < 0: o resto não é mexido)
export function lpTiraClique(raw,f0,kMax=Infinity){const sr=LP.sr,bs=lpBeatS(),L=lpL(),bb=LP.bpb||4,n=Math.round(.08*sr),fx={},
  k0=Math.floor((f0/sr-L-LP.T0)/bs)-LP.bpb-1,k1=Math.min(kMax,Math.ceil(((f0+raw.length)/sr-L-LP.T0)/bs)+1),achou=[];
 for(let k=k0;k<=k1;k++){const acc=((k%bb)+bb)%bb==0,f=acc?2637:2093,A=(acc?.6:.4)*(k<0?.9:.6),w=2*Math.PI*f/sr,
   c=Math.round((LP.T0+k*bs+L)*sr)-f0,a=Math.max(0,c-Math.round(.15*sr)),z=Math.min(raw.length,c+Math.round(.25*sr));
  if(z-a<Math.round(.2*sr))continue;const o=lpOnset(raw.subarray(a,z),sr,f,.01);if(o<0)continue;
  // molde do clique (o mesmo de clickAt): sobe em 5 ms e cai até 0,001 em 60 ms
  const ec=new Float32Array(n),es=new Float32Array(n);
  for(let i=0;i<n;i++){const t=i/sr,e=t<.005?t/.005:Math.pow(.001/A,(t-.005)/.055);ec[i]=e*Math.cos(w*i);es[i]=e*Math.sin(w*i)}
  let best=-1,bp=0,ba=0,bq=0,bm=0;
  for(let p=Math.max(0,a+o-Math.round(.012*sr));p<=Math.min(raw.length-Math.round(.01*sr),a+o+Math.round(.008*sr));p++){
   const m=Math.min(n,raw.length-p);let x=0,y=0,cc=0,ss=0,cs=0; // no fim do trecho o clique pode estar cortado: usa só o pedaço que cabe
   for(let i=0;i<m;i++){const v=raw[p+i],c1=ec[i],s1=es[i];x+=v*c1;y+=v*s1;cc+=c1*c1;ss+=s1*s1;cs+=c1*s1}
   const det=cc*ss-cs*cs;if(det<=0)continue;const ga=(x*ss-y*cs)/det,gb=(y*cc-x*cs)/det,ex=ga*x+gb*y;if(ex>best){best=ex;bp=p;ba=ga;bq=gb;bm=m}}
  if(best<=0)continue;for(let i=0;i<bm;i++)raw[bp+i]-=ba*ec[i]+bq*es[i];achou.push([bp,f])}
 // o notch vem depois de TODAS as subtrações (senão a cópia filtrada ainda teria os cliques seguintes)
 const cf=Math.round(.005*sr);for(const[bp,f]of achou){if(!fx[f]){fx[f]=raw.slice();notch(fx[f],f,sr,CK_Q)}
  const u=Math.max(0,bp-Math.round(.002*sr)),v=Math.min(raw.length,bp+Math.round(.15*sr));
  for(let i=u;i<v;i++){const m=Math.min(1,Math.min(i-u,v-i)/cf);raw[i]=raw[i]*(1-m)+fx[f][i]*m}}
 return achou.length}
export function lpGrab(f0,n){const y=new Float32Array(n);for(const c of LP.ch){const a=c.f-f0;if(a>=n||a+c.d.length<=0)continue;const s=Math.max(0,-a),e=Math.min(c.d.length,n-a);y.set(c.d.subarray(s,e),a+s)}return y}
export async function lpMic(){if(LP.ctx)return true;
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.AudioWorkletNode){lpMsg('Este navegador não tem o que o looper precisa. Use o Chrome ou o Safari atualizados, pelo site.');return false}
 lpMsg('Pedindo o microfone…');let ms;
 try{ms=await pedeMic()}catch(e){lpMsg('Microfone bloqueado. Libere nas permissões do navegador.');return false}
 if(!$('lp').open){ms.getTracks().forEach(t=>t.stop());return false}
 const ctx=new AudioContext({latencyHint:'interactive'});await ctx.resume();
 try{await ctx.audioWorklet.addModule('js/lp-worklet.js')}catch(e){ms.getTracks().forEach(t=>t.stop());ctx.close();lpMsg('Não consegui ligar a gravação do looper neste navegador.');return false}
 if(LP.layers.length&&ctx.sampleRate!==LP.lsr)lpTaxa(ctx.sampleRate);lpMsg('');
 const out=ctx.createGain();out.connect(ctx.destination);const mix=ctx.createGain();mix.connect(out);
 const wk=new AudioWorkletNode(ctx,'lp-rec',{numberOfInputs:1,numberOfOutputs:1,channelCount:1,channelCountMode:'explicit'}),z=ctx.createGain();z.gain.value=0;
 Object.assign(LP,{ctx,ms,wk,out,mix,sr:ctx.sampleRate,ch:[]});
 (LP.fakeIn?LP.fakeIn(ctx):ctx.createMediaStreamSource(ms)).connect(wk);wk.connect(z);z.connect(ctx.destination); // fakeIn: só no teste (127.0.0.1)
 wk.port.onmessage=e=>{const m=e.data;if(!m||!(m.d instanceof Float32Array)||!Number.isFinite(m.f))return;LP.ch.push(m);const ret=lpCont()?LP_CONT_MAX+20:90;while(LP.ch.length&&m.f-LP.ch[0].f>ctx.sampleRate*ret)LP.ch.shift()};
 if(LP.saved){LP.lat=LP.saved.ms;LP.src=LP.saved.src}
 else{LP.lat=Math.min(600,Math.round(1000*((ctx.outputLatency||0)+(ctx.baseLatency||0)+((ms.getAudioTracks()[0]?.getSettings?.().latency)||0))));LP.src='estimado'}
 LP.layers.forEach(l=>{l.buf=lpBuf(l);l.src=null});lpMix();LP.iv=setInterval(lpTick,25);requestAnimationFrame(lpRaf);
 if(!LP.layers.length&&!LP.voltou){LP.voltou=true;await lpRestaura('atual',true)}return true}
// O aparelho de som mudou de taxa (ex.: 44,1 → 48 kHz) ou o loop guardado veio de outra: reamostra o bruto de cada camada
// (linear, basta para treino) e refaz o comprimento do loop pela conta de sempre, para todas continuarem do mesmo tamanho.
export function lpReamostra(x,r){const n=Math.max(2,Math.round(x.length*r)),y=new Float32Array(n);for(let i=0;i<n;i++){const p=i/r,j=Math.min(x.length-2,Math.floor(p)),f=p-j;y[i]=x[j]*(1-f)+x[j+1]*f}return y}
export function lpTaxa(sr){const r=sr/LP.lsr;LP.ofBpm=null;LP.layers.forEach(l=>{l.raw=lpReamostra(l.raw,r);l.off0=Math.round(l.off0*r);l.i16=null;delete l.orig});LP.len=Math.round(LP.nb*60/LP.bpm*sr);LP.lsr=sr}
// Monta o som de uma camada a partir do trecho bruto: corta no atraso atual, emenda sem tranco e iguala o volume
export function lpBuf(ly){if(ly.imp)return lpBufImp(ly);const sr=LP.sr,n=LP.len,tl=Math.round(.3*sr),o=Math.max(0,Math.min(ly.raw.length-n-tl,ly.off0+Math.round((lpL()+(ly.adj||0)/1000)*sr))),y=ly.raw.slice(o,o+n);
 const fi=Math.round(.005*sr);for(let i=0;i<fi;i++)y[i]*=i/fi;
 if(lpCont()){const fo=Math.min(n,Math.round(.02*sr));for(let i=0;i<fo;i++)y[n-1-i]*=i/fo} // contínua: não repete, só termina sem estalo
 else for(let i=0;i<tl;i++)y[i]+=ly.raw[o+n+i]*(1-i/tl); // o som que passa do fim (nota ainda soando) volta no começo, como num pedal de loop
 let p=0;for(const v of y)p=Math.max(p,Math.abs(v));const g=p>1e-4?Math.min(6,.7/p):1;for(let i=0;i<n;i++)y[i]*=g;
 const b=LP.ctx.createBuffer(1,n,sr);b.copyToChannel(y,0);return b}
export const lpPhase=t=>((((t-LP.T0)*LP.sr)%LP.len+LP.len)%LP.len)/LP.sr;
export function lpStart(ly,at){if(ly.src)try{ly.src.stop()}catch(e){}const cont=lpCont(),off=cont?Math.max(0,at-LP.T0):lpPhase(at);if(cont&&off>=ly.buf.duration){ly.src=null;return}
 const s=LP.ctx.createBufferSource(),g=LP.ctx.createGain();s.buffer=ly.buf;s.loop=!cont;g.gain.value=lpG(ly);
 s.connect(g);g.connect(LP.mix);s.start(at,off);ly.src=s;ly.gn=g}
// Volume da camada (tio, 05/12/2026: "volume nas camadas, tipo faders"): 0 a 150%, multiplicado no ganho da própria camada
export const LP_VMAX=1.5,lpG=l=>l.on?Math.max(0,Math.min(LP_VMAX,l.vol??1)):0;
export function lpHalt(){LP.layers.forEach(l=>{if(l.src)try{l.src.stop()}catch(e){}l.src=null});LP.T0=null;LP.take=null}
// Exportar (pedido do tio, 29/11/2026: "falta a opção de exportação das camadas"): mistura as camadas ligadas como se
// ouve (mesmo ganho 0,9/√camadas, sem o clique), repete o loop até dar pelo menos LP_EXP_S segundos (2 a 8 voltas,
// no máximo 4 min) e termina com fade de 0,3 s. Sai em WAV mono 16 bits na taxa do microfone, pelo compartilhar.
export const LP_EXP_S=20;
// Uma volta de cada camada que soa (ligada e com volume), já com o ganho do mix e o fader: ps = [{i, y}], s = a soma, q = o
// limitador de pico (0,98) que o mix vai usar. A exportação normal repete s·q; a separada salva cada y·q. Por isso a soma das
// camadas separadas é exatamente a 1ª volta do mix.
export function lpPistas(){const on=LP.layers.filter(l=>l.on&&l.buf);if(!on.length)return null;const n=LP.len,g=.9/Math.sqrt(on.length),s=new Float32Array(n),ps=[];
 LP.layers.forEach((l,i)=>{const gl=on.includes(l)?g*lpG(l):0;if(!gl)return;const d=l.buf.getChannelData(0),y=new Float32Array(n);for(let j=0;j<n;j++){y[j]=d[j]*gl;s[j]+=y[j]}ps.push({i,y})});
 let p=0;for(const v of s)p=Math.max(p,Math.abs(v));return{ps,s,q:p>.98?.98/p:1}}
export function lpExporta(){const r=lpPistas();if(!r){lpMsg('Ligue pelo menos uma camada para exportar.');return null}
 const n=LP.len,sr=LP.sr,v=lpCont()?1:Math.max(2,Math.min(8,Math.ceil(LP_EXP_S*sr/n),Math.floor(240*sr/n)||1)),y=new Float32Array(n*v);
 for(let k=0;k<v;k++)for(let i=0;i<n;i++)y[k*n+i]=r.s[i]*r.q;
 const fo=Math.min(y.length,Math.round(.3*sr));for(let i=0;i<fo;i++)y[y.length-1-i]*=i/fo;
 return{y,sr,v}}
$('lpExp').addEventListener('click',()=>{const r=lpExporta();if(!r)return;
 const nome=lpNome();
 enviaArq(new File([wav(r.y,r.sr)],nome,{type:'audio/wav'}),m=>lpMsg(`${r.v} voltas (${Math.round(r.y.length/r.sr)} s). `+m))});
// Camadas separadas (06/12/2026): um WAV por camada que soa, para mixar em outro programa. Todas com o tamanho exato de UMA
// volta e começando no mesmo instante (o começo do loop), já com Adiantar/Atrasar (estão no buf) e o fader. Sem clique nem
// bateria (eles nunca entram nas camadas). Na contínua, o mesmo fade de 0,3 s do fim do mix. Nome: "<projeto>-camada-N.wav",
// com N o número que aparece na tira da camada.
export function lpCamadas(){const r=lpPistas();if(!r)return null;const n=LP.len,sr=LP.sr,fo=lpCont()?Math.min(n,Math.round(.3*sr)):0,base=lpBase();
 return r.ps.map(({i,y})=>{for(let j=0;j<n;j++)y[j]*=r.q;for(let j=0;j<fo;j++)y[n-1-j]*=j/fo;return new File([wav(y,sr)],`${base}-camada-${i+1}.wav`,{type:'audio/wav'})})}
$('lpExpS').addEventListener('click',async()=>{const a=lpCamadas();if(!a){lpMsg('Ligue pelo menos uma camada para exportar.');return}
 const s=Math.round(lpLoopS()),dur=Math.floor(s/60)+':'+String(s%60).padStart(2,'0'),c=a.length==1?'1 camada':a.length+' camadas';lpMsg(`Preparando ${c}…`);
 await enviaVarios(a,lpBase()+'-camadas.zip',m=>lpMsg(`${c} de ${dur}, alinhadas (todas começam juntas). `+m+(/\.zip/.test(m)?' Abra o .zip para tirar os WAV.':'')))});
// ---- Importar áudio (06/12/2026, pedido de um músico que usa o app: "posso fazer uma base, seja teclado ou bateria, e
// encaminhar para o colega; com a opção de importar áudio ele trabalha em cima da base que eu criei, ou vice-versa").
// Um arquivo (ou vários de uma vez, ou o .zip das camadas separadas) vira CAMADA, com fader, mudo, Adiantar/Atrasar,
// exportação e salvar iguais aos das gravadas. Looper vazio: o arquivo define o loop. Andamento e compasso continuam os do
// app; o loop vira o número inteiro de compassos mais perto da duração (na contínua, a própria duração). Com loop: a camada
// começa no começo do loop e é cortada ou completada com silêncio até o tamanho dele. As camadas separadas que o app exporta
// já começam juntas e têm o tamanho exato do loop: voltam encaixadas amostra a amostra.
// A camada importada não passa pelo microfone: sem atraso (L), sem tirar clique e sem a emenda de pedal de loop (o arquivo
// exportado já traz o fim da volta somado no começo). Adiantar/Atrasar giram o som dentro da volta (loop) ou deslocam com
// silêncio (contínua). Volume: o lote (vários arquivos de uma vez) ganha UM fator só (o pico mais alto vai a 0,7, como nas
// gravadas; máx. 6×), então o equilíbrio entre as camadas de quem mandou não muda.
// SEGURANÇA (o arquivo vem de outra pessoa: não confiável): (1) tamanho máximo antes de ler (LP_IMP_MB) e duração máxima
// (LP_IMP_S), conferida no cabeçalho ANTES de decodificar no WAV e depois nos outros formatos: seguram a memória. (2) Quem
// decodifica é o navegador (decodeAudioData), dentro de try/catch: arquivo estragado ou malicioso vira só uma mensagem.
// (3) Nada do arquivo vira HTML: o nome entra na tela por textContent. (4) .zip: só o formato que o próprio app gera ("store",
// sem compressão; nada é descompactado, então não existe "zip bomb"), até LP_ZIP_N entradas, soma ≤ LP_IMP_MB, só nomes
// .wav, CRC conferido, caminho ignorado (fica só o nome final; entrada com ".." é pulada) e nada é gravado em disco.
// (5) A CSP não muda: nada de Blob URL nem de <audio>, o arquivo só é lido como bytes.
export const LP_IMP_MB=60,LP_IMP_S=600,LP_ZIP_N=32,LP_IMP_N=16,LP_NMAX=128,LP_IMP_TOL=.05;
const LP_ERR={grande:`passa de ${LP_IMP_MB} MB`,longo:`passa de ${LP_IMP_S/60} minutos`,formato:'não é um áudio que este aparelho consiga ler',vazio:'está sem som',
 zipc:'é um .zip comprimido: abra-o no aparelho e importe os WAV de dentro',zip:'não é um .zip de camadas do app (só leio o .zip que o app exporta)',zipv:'não tem nenhum .wav dentro',zipd:'está danificado (os dados não conferem)',zipn:`tem mais de ${LP_ZIP_N} arquivos`};
export const lpNomeCam=t=>String(t).replace(/\.[^.]{1,5}$/,'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,60)||'arquivo';
const lpErr=(nome,e)=>`“${lpNomeCam(nome)}” ${LP_ERR[e&&e.message]||'não abriu'}`;
// Duração (s) pelo cabeçalho de um WAV, sem decodificar; null se não for WAV legível (aí o navegador decide)
export function lpWavDur(b){if(b.length<12)return null;const v=new DataView(b.buffer,b.byteOffset,b.byteLength),s=o=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
 if(s(0)!='RIFF'||s(8)!='WAVE')return null;let o=12,br=0;
 while(o+8<=b.length){const id=s(o),t=v.getUint32(o+4,true);if(id=='fmt '&&o+20<=b.length)br=v.getUint32(o+16,true);
  else if(id=='data')return br>0?Math.min(t,b.length-o-8)/br:null;o+=8+t+(t&1)}return null}
// Lê o .zip "store" que o app exporta (zipStore em guardar.js). Devolve [{nome, d}] só com os .wav; erro com código de LP_ERR.
export function lpZip(b){const v=new DataView(b.buffer,b.byteOffset,b.byteLength),n=b.length,td=new TextDecoder();let e=-1;
 for(let i=n-22;i>=Math.max(0,n-22-65535);i--)if(v.getUint32(i,true)===0x06054b50){e=i;break}
 if(e<0)throw new Error('zip');const tot=v.getUint16(e+10,true),cdT=v.getUint32(e+12,true),cdO=v.getUint32(e+16,true);
 if(tot===0xffff||cdO+cdT>e)throw new Error('zip');if(tot>LP_ZIP_N)throw new Error('zipn');
 const r=[];let o=cdO,soma=0,comp=false,dan=false;
 for(let i=0;i<tot;i++){if(o+46>e||v.getUint32(o,true)!==0x02014b50)throw new Error('zip');
  const fl=v.getUint16(o+8,true),met=v.getUint16(o+10,true),crc=v.getUint32(o+16,true),cs=v.getUint32(o+20,true),us=v.getUint32(o+24,true),
   nl=v.getUint16(o+28,true),lo=v.getUint32(o+42,true),nome=td.decode(b.subarray(o+46,Math.min(e,o+46+nl))),base=nome.split(/[\\/]/).pop();
  o+=46+nl+v.getUint16(o+30,true)+v.getUint16(o+32,true);
  if(!/\.wav$/i.test(base)||base.startsWith('.')||/(^|[\\/])\.\.([\\/]|$)/.test(nome)||fl&1)continue; // só WAV, sem "..", sem senha
  if(met!==0||cs!==us){comp=true;continue}
  soma+=us;if(soma>LP_IMP_MB*2**20)throw new Error('grande');
  if(lo+30>n||v.getUint32(lo,true)!==0x04034b50)continue;const ini=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true);if(ini+us>n)continue;
  const d=b.subarray(ini,ini+us);if(crc32(d)!==crc){dan=true;continue}r.push({nome:base,d})}
 if(!r.length)throw new Error(comp?'zipc':dan?'zipd':'zipv');return r}
// Bytes → som mono (média dos canais) na taxa do looper. O navegador já reamostra para a taxa do contexto ao decodificar.
async function lpDecod(d){const wd=lpWavDur(d);if(wd!=null&&wd>LP_IMP_S)throw new Error('longo');
 const ab=d.byteOffset==0&&d.byteLength==d.buffer.byteLength?d.buffer:d.slice().buffer;let a;
 try{a=await new OfflineAudioContext(1,1,LP.sr).decodeAudioData(ab)}catch(e){throw new Error('formato')}
 if(!a||!a.length)throw new Error('vazio');if(a.duration>LP_IMP_S+.5)throw new Error('longo');
 const n=a.length,c=a.numberOfChannels,x=new Float32Array(n);
 if(c==1)x.set(a.getChannelData(0));else for(let k=0;k<c;k++){const y=a.getChannelData(k);for(let i=0;i<n;i++)x[i]+=y[i]/c}
 for(let i=0;i<n;i++)if(!Number.isFinite(x[i]))x[i]=0;return x}
// Andamentos inteiros (40–200) em que N amostras são compassos inteiros EXATOS (±0,05%): é o caso dos arquivos que o app
// exporta e dos programas de música que exportam "de compasso a compasso". [{b, n}]
export function lpBpmArq(N,sr,bpb){const tol=Math.max(3,N*5e-4),c=[];for(let b=40;b<=200;b++){const cs=bpb*60/b*sr,n=Math.round(N/cs);if(n>=1&&Math.abs(Math.round(n*cs)-N)<=tol)c.push({b,n})}return c}
// Looper vazio: o tamanho vem do arquivo (N amostras). Loop: compassos inteiros no andamento do app (até 5 min).
function lpDefine(N){const sr=LP.sr;LP.bpm=st.cnt.bpm;LP.bpb=st.bpb;LP.lsr=sr;LP.ofBpm=null;
 if(lpCont()){LP.nb=LP.bpb;LP.len=Math.max(Math.round(.5*sr),Math.min(N,LP_CONT_MAX*sr));return{cont:true,corte:N>LP_CONT_MAX*sr,sobra:0}}
 const cs=LP.bpb*60/LP.bpm*sr,max=Math.max(1,Math.floor(LP_CONT_MAX*sr/cs));let n=Math.max(1,Math.round(N/cs)),corte=false;if(n>max){n=max;corte=true}
 LP.n=n;LP.nb=n*LP.bpb;LP.len=Math.round(LP.nb*60/LP.bpm*sr);
 const c=lpBpmArq(N,sr,LP.bpb);if(!corte&&c.length&&!c.some(o=>o.b==LP.bpm)){c.sort((a,b)=>Math.abs(Math.log(a.b/LP.bpm))-Math.abs(Math.log(b.b/LP.bpm)));LP.ofBpm=c[0].b}
 return{n,corte,sobra:corte?0:(N-LP.len)/LP.len}}
// Corta ou completa com silêncio até o tamanho do loop; se cortou um arquivo mais longo, termina com fade de 10 ms (sem estalo)
function lpCorta(x){const n=LP.len,y=new Float32Array(n);y.set(x.length>n?x.subarray(0,n):x);
 if(x.length>n*1.01+2){const fo=Math.min(n,Math.round(.01*LP.sr));for(let i=0;i<fo;i++)y[n-1-i]*=i/fo}return y}
// Som de uma camada importada: o arquivo como está (× o fator do lote), deslocado pelo Adiantar/Atrasar
function lpBufImp(ly){const sr=LP.sr,n=LP.len,r=ly.raw,m=r.length,s=Math.round((ly.adj||0)/1000*sr),k=ly.k||1,cont=lpCont(),y=new Float32Array(n);
 for(let i=0;i<n;i++){let j=i+s;if(!cont)j=((j%n)+n)%n;if(j>=0&&j<m)y[i]=r[j]*k}
 const b=LP.ctx.createBuffer(1,n,sr);b.copyToChannel(y,0);return b}
const lpSeg=s=>s<60?s.toFixed(1).replace('.',',')+' s':Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0');
export async function lpImporta(files){const fs=[...(files||[])];if(!fs.length||LP.take||LP.cal||LP.impOc)return;
 if(!await lpMic())return;if(LP.take||LP.cal||LP.impOc)return;
 LP.impOc=true;lpUI();lpMsg(fs.length==1?'Lendo o arquivo…':`Lendo ${Math.min(fs.length,LP_IMP_N)} arquivos…`);const ok=[],ruim=[];
 try{if(fs.length>LP_IMP_N)ruim.push(`Só os ${LP_IMP_N} primeiros arquivos.`);
  for(const f of fs.slice(0,LP_IMP_N)){const nome=String(f.name||'arquivo');
   try{if(!(f.size<=LP_IMP_MB*2**20))throw new Error('grande');const d=new Uint8Array(await f.arrayBuffer());
    if(/\.zip$/i.test(nome)||d[0]==0x50&&d[1]==0x4b&&d[2]==3&&d[3]==4){for(const z of lpZip(d)){if(ok.length>=LP_IMP_N)break;try{ok.push({nome:z.nome,x:await lpDecod(z.d)})}catch(e){ruim.push(lpErr(z.nome,e)+'.')}}}
    else ok.push({nome,x:await lpDecod(d)})}
   catch(e){ruim.push(lpErr(nome,e)+'.')}}}
 finally{LP.impOc=false}
 if(!LP.ctx){lpUI();return} // a janela fechou no meio
 const cab=Math.max(0,64-LP.layers.length);if(ok.length>cab){ok.length=cab;ruim.push('O looper guarda até 64 camadas.')}
 if(!ok.length){lpMsg('Nada importado. '+ruim.join(' '));lpUI();return}
 ok.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR',{numeric:true}));lpPoe(ok,ruim)}
function lpPoe(ok,ruim){const vazio=!LP.layers.length,sr=LP.sr;let d=null;
 if(vazio){lpHalt();d=lpDefine(Math.max(...ok.map(o=>o.x.length)))}else{LP.ofBpm=null;LP.layers.forEach(l=>{delete l.orig})}
 let pk=0;for(const o of ok)for(const v of o.x)pk=Math.max(pk,Math.abs(v));const k=pk>1e-4?Math.min(6,.7/pk):1;
 const fora=[];
 const novas=ok.map(o=>{const ly={imp:true,nome:lpNomeCam(o.nome),raw:lpCorta(o.x),off0:0,adj:0,vol:1,on:true,k};if(vazio)ly.orig=o.x;
  else if(Math.abs(o.x.length-LP.len)>.01*LP.len)fora.push(`“${ly.nome}” ${o.x.length>LP.len?'era mais longo: ficou o começo':'era mais curto: o resto é silêncio'}`);ly.buf=lpBuf(ly);return ly});
 LP.layers.push(...novas);lpMix();if(LP.T0!=null){const at=LP.ctx.currentTime+.03;novas.forEach(l=>lpStart(l,at))}
 let m;
 if(vazio){LP.click=false; // como depois do 1º loop gravado: a base marca o tempo (♩ Clique liga de novo)
  const s=LP.len/sr;m=d.cont?`Base importada: ${lpSeg(s)} (gravação contínua).`:`Base de ${d.n} ${d.n==1?'compasso':'compassos'} a ${LP.bpm} bpm (${lpSeg(s)}).`;
  if(d.corte)m+=' O arquivo era mais longo que 5 minutos: ficou o começo.';
  else if(Math.abs(d.sobra)>LP_IMP_TOL)m+=` A duração não bate com compassos inteiros a ${LP.bpm} bpm (${d.sobra>0?'sobram':'faltam'} ${Math.round(Math.abs(d.sobra)*100)}% de um loop): confira o andamento.`;
  if(LP.ofBpm)m+=` O arquivo tem compassos exatos a ${LP.ofBpm} bpm: toque em “Usar ${LP.ofBpm} bpm do arquivo”.`;
  if(novas.length>1)m+=` ${novas.length} camadas, começando juntas.`;m+=' Toque ▶ para ouvir e grave por cima.'}
 else m=(novas.length==1?'1 camada importada':`${novas.length} camadas importadas`)+', começando no começo do loop.'+(fora.length?' '+fora.join('; ')+'.':'');
 lpMsg(m+(ruim.length?' Não importei: '+ruim.join(' '):''));lpUI();lpAuto()}
// "Usar N bpm do arquivo": o arquivo tem compassos exatos em outro andamento. Refaz o loop nesse andamento (só enquanto
// todas as camadas são as que acabaram de ser importadas no looper vazio; elas guardam o arquivo inteiro em orig).
export function lpUsaBpm(){const b=LP.ofBpm,L=LP.layers;if(!b||!L.length||!L.every(l=>l.orig)||LP.take||LP.cal||LP.impOc)return;
 const toc=LP.T0!=null;lpHalt();st.cnt.bpm=clampB(b);cntSync();const d=lpDefine(Math.max(...L.map(l=>l.orig.length)));LP.ofBpm=null;
 L.forEach(l=>{l.raw=lpCorta(l.orig);l.i16=null;l.buf=lpBuf(l)});lpUI();if(toc)lpPlay();
 lpMsg(`Pronto: base de ${d.n} ${d.n==1?'compasso':'compassos'} a ${LP.bpm} bpm (${lpSeg(LP.len/LP.sr)}).`);lpAuto()}
$('lpImpB').addEventListener('click',()=>{if(LP.take||LP.cal||LP.impOc)return;$('lpImp').click()});
$('lpImp').addEventListener('change',e=>{const f=[...e.target.files];e.target.value='';lpImporta(f)});
$('lpUb').addEventListener('click',lpUsaBpm);
export function lpMix(){if(!LP.ctx)return;const a=LP.layers.filter(l=>l.on).length;LP.mix.gain.setTargetAtTime(.9/Math.sqrt(Math.max(1,a)),LP.ctx.currentTime,.02)}
// Contagem de 1 compasso antes de começar parado; o loop (e o clique) partem de T0
// Sem metrônomo (contínua, 12/12/2026, pedido do tio): nada de contagem nem clique; começa quase na hora (folga para agendar as camadas)
const lpJa=()=>{LP.T0=LP.ctx.currentTime+.2;LP.k=0};
export function lpCount(){const ctx=LP.ctx,bs=lpBeatS(),t1=ctx.currentTime+.3;for(let i=0;i<LP.bpb;i++)clickAt(ctx,t1+i*bs,i==0,.9,LP.out);LP.T0=t1+LP.bpb*bs;LP.k=0}
export function lpTick(){const ctx=LP.ctx;if(!ctx)return;const now=ctx.currentTime;
 // Bateria ligada (06/12/2026): ela marca o tempo no lugar do clique, a partir do começo do loop e no compasso dele.
 // Sai só no alto-falante (LP.out): não entra nas camadas nem na exportação. tk.bat/tk.clk dizem ao lpFinish se houve clique.
 const tk=LP.take;
 if(LP.T0!=null){const bs=lpBeatS(),liv=lpLivre(),bat=!liv&&batLp(ctx,LP.out,LP.T0,bs,LP.bpb);if(bat&&tk)tk.bat=true;
  while(LP.T0+LP.k*bs<now+.15){const t=LP.T0+LP.k*bs;if(t>=now-.01&&!bat&&!liv&&(LP.click||(tk&&tk.first&&!lpCont()))){clickAt(ctx,t,LP.k%LP.bpb==0,.6,LP.out);if(tk)tk.clk=true}LP.k++}}if(tk&&tk.first&&lpCont()&&!tk.parou&&now-tk.Tb>=LP_CONT_MAX){lpParar();lpMsg('Chegou a 5 minutos: a gravação parou sozinha.')}
 if(tk&&now>tk.end)lpFinish();
 else if(lpCont()&&LP.T0!=null&&!tk&&now>LP.T0+lpLoopS()+.05){lpHalt();lpUI()} // contínua: a música acabou, para de tocar
}
// Contínua: Parar. Na 1ª gravação define o tamanho; numa camada, corta ali (o resto da camada fica em silêncio).
// Depois de parar ainda espera o atraso + folga chegarem do microfone (tk.end), como no loop.
export function lpParar(){const tk=LP.take,now=LP.ctx.currentTime;if(!tk||!tk.cont||tk.parou)return;
 if(now<tk.Tb+.5){lpHalt();lpMsg('Gravação cancelada (parou antes de começar).');lpUI();return}
 tk.parou=true;if(tk.first)LP.len=Math.min(Math.round((now-tk.Tb)*LP.sr),Math.round(LP_CONT_MAX*LP.sr));
 else{tk.cut=now-tk.Tb;LP.layers.forEach(l=>{if(l.src)try{l.src.stop()}catch(e){}l.src=null})}
 tk.end=now+lpL()+.6;lpUI()}
export async function lpRec(){if(lpCont()&&LP.take){lpParar();return}if(LP.take||LP.cal||LP.impOc)return;if(!await lpMic())return;const ctx=LP.ctx;
 if(lpCont()){ // contínua: a 1ª vai até Parar; camada: sempre do começo, com contagem
  if(!LP.layers.length){LP.bpm=st.cnt.bpm;LP.bpb=st.bpb;LP.nb=LP.bpb;LP.len=0;LP.lsr=LP.sr;lpLivre()?lpJa():lpCount();LP.take={Tb:LP.T0,first:true,cont:true,end:Infinity}}
  else{if(LP.T0!=null)lpHalt();lpLivre()?lpJa():lpCount();LP.layers.forEach(l=>lpStart(l,LP.T0));LP.take={Tb:LP.T0,cont:true};LP.take.end=LP.take.Tb+lpLoopS()+lpL()+.6}
  lpUI();batAviso();return}
 if(!LP.layers.length){LP.bpm=st.cnt.bpm;LP.bpb=st.bpb;LP.nb=LP.n*LP.bpb;LP.len=Math.round(LP.nb*60/LP.bpm*LP.sr);LP.lsr=LP.sr;lpCount();LP.take={Tb:LP.T0,first:true}}
 else if(LP.T0==null){lpCount();LP.layers.forEach(l=>lpStart(l,LP.T0));LP.take={Tb:LP.T0}}
 else{const L=lpLoopS();LP.take={Tb:LP.T0+Math.ceil((ctx.currentTime+.12-LP.T0)/L)*L}} // grava a partir do próximo começo de volta
 LP.take.end=LP.take.Tb+lpLoopS()+lpL()+.3+.3;lpUI();batAviso()}
// Bateria como guia: o app não grava o que ele mesmo toca, mas o microfone ouve a caixa de som. Com fone, nada vaza.
const batAviso=()=>{if(BAT.on)lpMsg('A bateria toca junto como guia e não entra na gravação nem na exportação. Use fone de ouvido: pela caixa de som, ela vaza no microfone e fica gravada na camada.')};
export function lpFinish(){const tk=LP.take;LP.take=null;LP.ofBpm=null;LP.layers.forEach(l=>{delete l.orig}); // gravou por cima: o andamento da base fica
const sr=LP.sr,M=Math.round(.25*sr),tl=Math.round(.3*sr),b0=Math.round(tk.Tb*sr),f0=b0+Math.round(lpL()*sr)-M;
 const raw=lpGrab(f0,LP.len+tl+2*M);if(!lpLivre())lpTiraClique(raw,f0,tk.bat&&!tk.clk?-1:Infinity); // sem metrônomo não houve clique para tirar
 if(tk.cut!=null){const c=M+Math.round(tk.cut*sr),fo=Math.round(.02*sr);for(let i=Math.max(0,c-fo);i<raw.length;i++)raw[i]*=i<c?(c-i)/fo:0} // camada parada no meio
 let p=0;for(let i=M;i<raw.length-M;i++)p=Math.max(p,Math.abs(raw[i]));
 if(p<.003){lpMsg('Não ouvi nada nessa volta. Chegue o aparelho mais perto do instrumento.');if(!LP.layers.length||lpCont())lpHalt();lpUI();return}
 // Camada nova já vem com o ajuste da anterior (tio, 04/12/2026: 8 camadas de voz, todas atrasando e acertadas uma a uma).
 // Se sobra um atraso, ele se repete em toda camada, e quem canta segue a camada anterior: o erro ia se somando. A camada 1
 // (o loop base) não conta: o ajuste dela é em relação ao clique, não ao atraso de quem grava por cima.
 let ant=0;for(let j=LP.layers.length-1;j>=1;j--)if(!LP.layers[j].imp){ant=LP.layers[j].adj||0;break} // camada importada não conta: o ajuste dela não é do microfone
 const ly={raw,off0:b0-f0,on:true,adj:ant,vol:1};ly.buf=lpBuf(ly);LP.layers.push(ly);lpMix();if(lpCont())lpHalt();else if(LP.T0!=null)lpStart(ly,LP.ctx.currentTime+.03);
 // Pedido do tio (01/12/2026): o metrônomo serve para gravar o 1º loop; depois o próprio loop marca o tempo. Então o clique
 // desliga sozinho (o botão ♩ Clique liga de novo). Com ele desligado, nada vaza nas camadas e não há o que tirar.
 const des=LP.layers.length==1&&LP.click;if(des)LP.click=false;
 const mm=s=>Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0');
 if(lpCont())lpMsg(LP.layers.length==1?`Gravado: ${mm(lpLoopS())}. Agora “Gravar camada”: ela toca do começo e você grava por cima.`:`Camada ${LP.layers.length} gravada`+(tk.cut!=null?' (até onde você parou).':'.'));else
 lpMsg(LP.layers.length==1?'Loop gravado. '+(des?'O clique desligou: agora o próprio loop marca o tempo (♩ Clique liga de novo). ':'')+'Toque por cima à vontade, ou grave uma camada.':`Camada ${LP.layers.length} gravada`+(ant?`, já ${ant>0?'adiantada':'atrasada'} ${Math.abs(ant)} ms como a anterior (Adiantar/Atrasar acertam).`:'.'));lpUI();lpAuto()}
export function lpPlay(){if(!LP.ctx)return;if(LP.T0!=null){lpHalt();lpUI();return}if(!LP.layers.length)return;LP.T0=LP.ctx.currentTime+.1;LP.k=0;LP.layers.forEach(l=>lpStart(l,LP.T0));lpUI()}
export function lpSetLat(ms,src){LP.lat=Math.max(0,Math.min(600,Math.round(ms)));LP.src=src;LP.saved={ms:LP.lat,src};try{localStorage.setItem('partitura.lat',JSON.stringify(LP.saved))}catch(e){}
 if(LP.ctx){const at=LP.ctx.currentTime+.05;LP.layers.forEach(l=>{l.buf=lpBuf(l);if(LP.T0!=null)lpStart(l,at)})}lpUI();if(LP.layers.length)lpAuto()}
export async function lpCal(){if(LP.take||LP.cal)return;if(!await lpMic())return;if(LP.T0!=null)lpHalt();LP.cal=true;lpUI();lpMsg('Medindo: fique em silêncio uns 4 segundos…');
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
export const CT={n:8,cnt:2,gap:.8};
// Ataque de uma nota: envelope de 5 ms (clique tirado por notch largo) e a maior subida em 10 ms, em escala log; volta até meia subida
export function lpAtaque(x,sr){const y=x.slice();for(let p=0;p<2;p++){notch(y,2093,sr,3);notch(y,2637,sr,3)}const W=Math.round(.005*sr),K=Math.round(.01*sr),n=y.length,e=new Float32Array(n);
 let s=0;for(let i=0;i<n;i++){s+=Math.abs(y[i]);if(i>=W)s-=Math.abs(y[i-W]);e[i]=s/W}const fl=Float32Array.from(e).sort()[n>>2]+1e-6;
 let best=0,bi=-1,pk=0;for(let i=K;i<n;i++){const d=Math.log((e[i]+fl)/(e[i-K]+fl));if(d>best){best=d;bi=i}pk=Math.max(pk,e[i])}
 if(bi<0||best<Math.log(3)||pk<fl*6)return -1;const lo=e[bi-K],mid=lo+.5*(e[bi]-lo);let i=bi;while(i>bi-K&&e[i-1]>mid)i--;return i-(W>>1)}
export async function lpCalT(){if(LP.take||LP.cal)return;if(!await lpMic())return;if(LP.T0!=null)lpHalt();LP.cal='t';lpUI();lpMsg('Escute 2 cliques de contagem e toque uma nota curta junto com cada um dos 8 seguintes.');
 const ctx=LP.ctx,sr=LP.sr,t1=ctx.currentTime+.4,ts=[];LP.calT0=t1;
 for(let i=0;i<CT.cnt+CT.n;i++){const t=t1+i*CT.gap;clickAt(ctx,t,i<CT.cnt,1,LP.out);if(i>=CT.cnt)ts.push(t)}
 await new Promise(r=>setTimeout(r,(t1+(CT.cnt+CT.n)*CT.gap+.7-ctx.currentTime)*1000));if(!LP.ctx||LP.cal!=='t'){LP.cal=false;return}
 const ds=[];for(const t of ts){const a=Math.round((t-.2)*sr),o=lpAtaque(lpGrab(a,Math.round(.75*sr)),sr);if(o>=0)ds.push((a+o)/sr-t)}
 ds.sort((a,b)=>a-b);const med=ds[ds.length>>1],ok=ds.filter(d=>Math.abs(d-med)<.035).length;LP.cal=false;LP.calD=ds;
 if(ok<5){lpMsg('Só entendi '+ok+' de '+CT.n+' notas no tempo. Tente de novo tocando notas curtas e firmes, uma em cada clique.');lpUI();return}
 lpSetLat(Math.max(0,med*1000),'calibrado');lpMsg('Pronto: '+LP.lat+' ms. Fica guardado neste aparelho. Ao trocar de fone ou caixa, calibre de novo.')}
export function lpUI(){const has=LP.layers.length>0,busy=!!LP.take||!!LP.cal||!!LP.impOc,lock=has||busy||LP.T0!=null;
 $('lpT').textContent=LP.proj?'Looper · '+LP.proj.nome:'Looper';$('lpPjB').disabled=busy;
 const cont=lpCont(),tk=LP.take,para=cont&&tk&&!tk.parou;
 const r=$('lpRec');r.textContent=para?(tk.first?'■ Parar gravação':'■ Parar aqui'):has?'● Gravar camada':cont?'● Gravar':'● Gravar loop';r.disabled=para?false:busy||!LP.ctx;r.classList.toggle('on',!!LP.take);
 document.querySelectorAll('#lpMo button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.m===LP.modo);b.disabled=lock});$('lpNg').hidden=cont;$('lpMtg').hidden=!cont;document.querySelectorAll('#lpMt button').forEach(b=>{b.setAttribute('aria-pressed',(b.dataset.t=='sem')===!!LP.livre);b.disabled=lock});
 $('lpMoD').textContent=cont?(LP.livre?'Sem metrônomo: começa na hora, sem contagem, clique nem bateria. Toque livre, no seu tempo, até tocar em Parar (até 5 min). Cada camada toca a gravação do começo e você grava por cima.':'Com metrônomo: conta 1 compasso e o clique (ou a bateria) marca o tempo. Grava até você tocar em Parar (até 5 min). Cada camada toca a gravação do começo e você grava por cima.'):'Grava 1, 2, 4 ou 8 compassos que ficam repetindo. As camadas entram por cima, em fase.';
 $('lpPlay').textContent=LP.T0!=null?'■ Parar':'▶︎ Tocar';$('lpPlay').disabled=(!has&&LP.T0==null)||LP.cal;
 $('lpUndo').disabled=!has||busy;$('lpClr').disabled=$('lpExp').disabled=$('lpExpS').disabled=!has||busy;$('lpCal').disabled=$('lpCalT').disabled=busy||!LP.ctx;
 document.querySelectorAll('#lpN button').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.n===LP.n);b.disabled=lock});$('lpDn').disabled=$('lpUp').disabled=$('lpBpm').disabled=$('lpTap').disabled=lock;
 const bi=$('lpBpm'),bv=has?LP.bpm:st.cnt.bpm;if(document.activeElement!==bi||lock)bi.value=bv;const cp=has?LP.bpb:st.bpb;
 document.querySelectorAll('#lpCp button').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.c===cp);b.disabled=lock||(!!st.F&&!st.demo)});
 $('lpTmI').textContent=lpLivre()&&!busy?'Sem metrônomo: esta gravação não usa andamento, clique nem bateria.':has?'Andamento e compasso ficam como o loop foi gravado. Para mudar, apague as camadas.':LP.T0!=null||busy?'':st.F&&!st.demo?'O compasso segue a gravação aberta na aba Partitura.':'Vale para o looper, o metrônomo e a bateria.';$('lpClk').setAttribute('aria-pressed',LP.click);
 $('lpLat').textContent=LP.lat==null?'–':`${LP.lat} ms (${LP.src})`;
 // Calibração feita (09/12/2026): o quadro vira uma linha discreta; quem quiser refazer toca nela e abre
 const cal=LP.lat!=null&&!!LP.src&&LP.src!=='estimado';$('lpD').classList.toggle('ok',cal);$('lpDt').textContent=cal?'Atraso do fone/caixa já acertado. Para refazer, toque aqui.':'Com fone de ouvido? Calibre o atraso antes.';
 $('lpL').innerHTML=has?LP.layers.map((l,i)=>{const v=Math.round((l.vol??1)*100);return`<div class="lpf"><output>${v}%</output><input type="range" data-i="${i}" min="0" max="${LP_VMAX*100}" step="5" value="${v}" aria-label="Volume da camada ${i+1}"><button type="button" data-i="${i}" aria-pressed="${l.on}" aria-label="Camada ${i+1}: ${l.on?'tocando, toque para silenciar':'silenciada, toque para ligar'}">${i+1} ${l.on?'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>':'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6m0-6-5 6"/></svg>'}</button><button type="button" class="lpx" data-x="${i}" aria-label="Apagar a camada ${i+1}" title="Apagar esta camada"${busy?' disabled':''}>✕</button></div>`}).join(''):'<small>nenhuma ainda</small>';
 // Nome da camada importada (nome do arquivo de outra pessoa): só como texto, nunca no innerHTML acima
 if(has)$('lpL').querySelectorAll('.lpf').forEach((el,i)=>{const l=LP.layers[i];if(!l||!l.nome)return;const s=document.createElement('small');s.className='lpNm';s.textContent=l.nome;s.title=l.nome;el.insertBefore(s,el.querySelector('.lpx'));
  const b=el.querySelector('button[data-i]');if(b)b.setAttribute('aria-label',`Camada ${i+1} (${l.nome}): ${l.on?'tocando, toque para silenciar':'silenciada, toque para ligar'}`)});
 $('lpImpB').disabled=busy;const of=!!LP.ofBpm&&has&&!busy&&LP.layers.every(l=>l.orig),ub=$('lpUb');ub.hidden=!of;if(of)ub.textContent=`Usar ${LP.ofBpm} bpm do arquivo`;
 const as=$('lpAs');$('lpA').hidden=!has;if(has){if(as.options.length!=LP.layers.length){as.innerHTML=LP.layers.map((_,i)=>`<option value="${i}">${i+1}</option>`).join('');as.value=LP.layers.length-1}
  [...as.options].forEach((o,i)=>{const l=LP.layers[i];o.textContent=l&&l.nome?`${i+1} · ${l.nome.slice(0,24)}`:String(i+1)});
  const a=LP.layers[+as.value]?.adj||0;$('lpAv').textContent=a?`${a>0?'adiantada':'atrasada'} ${Math.abs(a)} ms`:'no lugar';$('lpAd').disabled=a>=240||busy;$('lpAt').disabled=a<=-240||busy}}
export function lpRaf(){if(!LP.ctx)return;const now=LP.ctx.currentTime,bpb=LP.bpb||st.bpb;let txt,beat=-1,prog=0,rec=false;
 if(LP.cal=='t'){const i=Math.floor((now-LP.calT0)/CT.gap+.5);txt=i<0?'Prepare-se…':i<CT.cnt?'Contagem: '+(i+1):i<CT.cnt+CT.n?'Toque junto: '+(i-CT.cnt+1)+' de '+CT.n:'Calculando…';beat=i>=0&&i<CT.cnt+CT.n?i%bpb:-1}
 else if(LP.cal)txt='Medindo o atraso…';
 else if(LP.T0==null)txt=LP.layers.length?'Parado':'Pronto para gravar';
 else{const bs=lpBeatS(),d=now-LP.T0,tk=LP.take;
  if(d<0&&lpLivre()){txt='Começando…';rec=!!tk}
  else if(d<0){const i=bpb+Math.floor(d/bs);beat=Math.max(0,i);txt=`Contagem: ${Math.max(1,i+1)}`;rec=!!tk}
  else if(lpCont()){const mm=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'),T=lpLoopS();beat=lpLivre()?-1:Math.floor(d/bs)%bpb;
   if(tk&&tk.first){rec=!tk.parou;txt=tk.parou?'Guardando…':`Gravando · ${mm(d)}`;prog=Math.min(1,d/LP_CONT_MAX)}
   else{prog=T?Math.min(1,d/T):0;if(tk){rec=!tk.parou;txt=tk.parou?'Guardando…':`Gravando camada ${LP.layers.length+1} · ${mm(d)} de ${mm(T)}`}else txt=`Tocando · ${mm(Math.min(d,T))} de ${mm(T)}`}}
  else{const ph=lpPhase(now),bt=Math.floor(ph/bs),bar=Math.floor(bt/bpb)+1;beat=bt%bpb;prog=ph/lpLoopS();
   if(tk&&now>=tk.Tb&&now<tk.Tb+lpLoopS()){rec=true;txt=tk.first?`Gravando · compasso ${bar} de ${LP.n}`:`Gravando camada ${LP.layers.length+1} · compasso ${bar}`}
   else if(tk&&now<tk.Tb){txt='Grava na próxima volta: prepare-se';rec=true}
   else if(tk)txt='Guardando…';else txt=`Tocando · compasso ${bar} de ${LP.n}`}}
 if($('lpS').textContent!==txt)$('lpS').textContent=txt;$('lpV').classList.toggle('rec',rec);$('lpP').style.width=(prog*100).toFixed(1)+'%';
 const bx=$('lpB');if(bx.children.length!==bpb)bx.innerHTML='<i></i>'.repeat(bpb);[...bx.children].forEach((d,j)=>d.classList.toggle('on',j===beat));
 requestAnimationFrame(lpRaf)}
export function lpClose(){clearInterval(LP.iv);lpHalt();LP.cal=false;if(LP.ms)LP.ms.getTracks().forEach(t=>t.stop());if(LP.ctx)LP.ctx.close().catch(()=>{});LP.ctx=LP.ms=null;LP.ch=[];batLooper(false)} // desliga o microfone de verdade
$('lpBtn').addEventListener('click',async()=>{if(R.on){$('msg').textContent='Pare a gravação antes de abrir o looper.';return}stop();pvStop();batLooper(true);lpMsg('');$('lpD').open=!(LP.saved&&LP.saved.src=='calibrado');$('lp').showModal();lpUI();await lpMic();lpUI()});
$('lp').addEventListener('close',lpClose);
$('lpRec').addEventListener('click',lpRec);$('lpPlay').addEventListener('click',lpPlay);$('lpCal').addEventListener('click',lpCal);$('lpCalT').addEventListener('click',lpCalT);
// Apagar uma camada qualquer (tio, 05/12/2026: "excluir camada que não seja a última; o mudo acaba ocupando espaço").
// Todas têm o mesmo comprimento e partem de lpPhase, então tirar uma do meio não mexe no tempo das outras. Sem nenhuma, volta
// ao começo (clique ligado, compasso e andamento livres), como o Desfazer.
export function lpApagaCamada(i){if(LP.take||LP.cal||!LP.layers[i])return false;const [l]=LP.layers.splice(i,1);if(l.src)try{l.src.stop()}catch(e){}
 if(!LP.layers.length){lpHalt();LP.click=true}lpMix();$('lpAs').innerHTML='';lpUI();lpAuto();return true}
$('lpUndo').addEventListener('click',()=>{if(lpApagaCamada(LP.layers.length-1))lpMsg('Última camada apagada.')});
$('lpClr').addEventListener('click',()=>{if(!confirm('Apagar o loop e todas as camadas?'))return;lpHalt();LP.layers=[];LP.click=true;LP.proj=null;lpMsg('');lpUI();lpAuto()});
$('lpClk').addEventListener('click',()=>{LP.click=!LP.click;lpUI()});
// Bateria dentro do looper: liga/desliga a guia (o ritmo e o volume são os do cartão do Estúdio). Ligada, substitui o clique.
$('lpBat').addEventListener('click',()=>{BAT.on=!BAT.on;if(BAT.on&&!LP.layers.length)batCompasso();batUI(); // sem camada, o compasso ainda pode seguir a levada (valsa: 3/4)
 if(BAT.on)lpMsg('Bateria ligada: toca junto com o loop no lugar do clique (a contagem continua). Não entra nas camadas nem na exportação. Use fone de ouvido para ela não vazar no microfone.');else lpMsg('')});
$('lpMo').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b||b.disabled||LP.layers.length||LP.take)return;LP.modo=b.dataset.m=='cont'?'cont':'loop';
 try{localStorage.setItem('partitura.lpModo',LP.modo)}catch(e){}lpUI()});
try{if(localStorage.getItem('partitura.lpModo')=='cont')LP.modo='cont'}catch(e){}
$('lpMt').addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(!b||b.disabled||LP.layers.length||LP.take)return;LP.livre=b.dataset.t=='sem';
 try{localStorage.setItem('partitura.lpLivre',LP.livre?'1':'0')}catch(e){}lpUI()});
try{if(localStorage.getItem('partitura.lpLivre')=='1')LP.livre=true}catch(e){}
$('lpN').addEventListener('click',e=>{const b=e.target.closest('button[data-n]');if(b&&!b.disabled){LP.n=+b.dataset.n;lpUI()}});
// Bloco Tempo (09/12/2026): número digitável, Bater ritmo, compasso e ritmo da bateria dentro do looper. Mesmo andamento
// e mesmo compasso do app (st.cnt.bpm, st.bpb pelo botão 3/4·4/4 da aba Partitura). Travados enquanto houver camada.
$('lpBpm').addEventListener('change',e=>{st.cnt.bpm=clampB(e.target.value);cntSync();lpUI()});
$('lpTap').addEventListener('pointerdown',e=>{if(e.button||$('lpTap').disabled)return;e.preventDefault();tap($('lpTap'));lpUI()});
$('lpTap').addEventListener('click',e=>{if(e.detail===0){tap($('lpTap'));lpUI()}}); // teclado (Enter/Espaço)
$('lpCp').addEventListener('click',e=>{const b=e.target.closest('button[data-c]');if(!b||b.disabled)return;$('m'+b.dataset.c).click();setTimeout(lpUI)});
$('lpRit').addEventListener('change',e=>{const r=$('bRit');r.value=e.target.value;r.dispatchEvent(new Event('change'));lpUI()}); // o mesmo do cartão: andamento sugerido e compasso
$('lpDn').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm-1);cntSync();lpUI()});$('lpUp').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm+1);cntSync();lpUI()});
$('lpLd').addEventListener('click',()=>lpSetLat((LP.lat||0)-5,'ajustado'));$('lpLu').addEventListener('click',()=>lpSetLat((LP.lat||0)+5,'ajustado'));
// Acertar uma camada de ouvido (tio, 29/11/2026: a camada de pad parecia atrasadinha). O pad e as strings demoram a abrir o
// som: mesmo com o atraso do aparelho certo, soam depois do piano. Desloca só aquela camada, de 20 em 20 ms (até 240 ms
// para cada lado), usando a folga de 0,25 s gravada antes e depois de cada volta (raw). Não precisa gravar de novo.
export function lpAjusta(d){const l=LP.layers[+$('lpAs').value];if(!l||!LP.ctx||LP.take||LP.cal)return;l.adj=Math.max(-240,Math.min(240,(l.adj||0)+d));l.buf=lpBuf(l);
 if(LP.T0!=null)lpStart(l,LP.ctx.currentTime+.03);lpUI();lpAuto()}
$('lpAd').addEventListener('click',()=>lpAjusta(20));$('lpAt').addEventListener('click',()=>lpAjusta(-20));$('lpAs').addEventListener('change',lpUI);
$('lpL').addEventListener('click',e=>{const x=e.target.closest('button[data-x]');
 if(x){const i=+x.dataset.x;if(LP.layers[i]&&confirm(`Apagar a camada ${i+1}? As outras continuam iguais. Não dá para desfazer.`)&&lpApagaCamada(i))lpMsg(`Camada ${i+1} apagada. As outras foram renumeradas.`);return}
 const b=e.target.closest('button[data-i]');if(!b)return;const l=LP.layers[+b.dataset.i];if(!l)return;l.on=!l.on;
 if(l.gn&&LP.ctx)l.gn.gain.setTargetAtTime(lpG(l),LP.ctx.currentTime,.01);lpMix();lpUI();lpAuto()});
// Fader: muda o ganho na hora, sem redesenhar a lista (redesenhar no meio do arrasto soltaria o dedo)
$('lpL').addEventListener('input',e=>{const r=e.target.closest('input[data-i]');if(!r)return;const l=LP.layers[+r.dataset.i];if(!l)return;
 l.vol=Math.max(0,Math.min(LP_VMAX,+r.value/100||0));if(l.gn&&LP.ctx)l.gn.gain.setTargetAtTime(lpG(l),LP.ctx.currentTime,.02);
 if(r.previousElementSibling)r.previousElementSibling.textContent=Math.round(l.vol*100)+'%';lpAuto()});
// ---- Pedal (06/12/2026): controlar o looper sem as mãos com um pedal Bluetooth de virar página. Esses pedais se apresentam
// como TECLADO e mandam uma tecla por pedal (Page Down/Page Up, setas, espaço ou Enter, conforme o modelo). Com a janela do
// looper aberta: a tecla de Gravar faz o que o botão principal faz (Gravar loop / Gravar camada / Parar, na contínua) e a de
// Tocar faz Tocar/Parar. Padrão: Page Down, → e ↓ gravam; Page Up, ← e ↑ tocam/param. "Aprender pedal" guarda as teclas do
// pedal de quem usa (localStorage partitura.pedal, conferido ao ler). Nunca age com o foco num campo de texto, com a janela
// de Projetos por cima, nem com Ctrl/Alt/Cmd; Esc nunca é capturado (fecha a janela como sempre); tecla segurada não repete.
export const PED_PADRAO={rec:['PageDown','ArrowRight','ArrowDown'],play:['PageUp','ArrowLeft','ArrowUp']};
export const PED={map:PED_PADRAO,apr:0,novo:null,t:0};
const pedNao=new Set(['Escape','Tab','Shift','Control','Alt','AltGraph','Meta','OS','CapsLock','NumLock','ScrollLock','Fn','ContextMenu','Unidentified','Dead','Process','F5','F11','F12']);
export const pedOk=k=>typeof k=='string'&&/^(.|[A-Za-z0-9]{2,24})$/u.test(k)&&!pedNao.has(k);
export function pedValida(o){if(!o||typeof o!='object')return null;const f=a=>Array.isArray(a)?[...new Set(a.filter(pedOk))].slice(0,3):[];
 const rec=f(o.rec),play=f(o.play).filter(k=>!rec.includes(k));return rec.length?{rec,play}:null}
try{const o=pedValida(JSON.parse(localStorage.getItem('partitura.pedal')||'null'));if(o)PED.map=o}catch(e){}
const pedNomes={PageDown:'Page Down',PageUp:'Page Up',ArrowRight:'→',ArrowLeft:'←',ArrowDown:'↓',ArrowUp:'↑',' ':'Espaço',Enter:'Enter',MediaPlayPause:'Play/Pause',MediaTrackNext:'Próxima faixa',MediaTrackPrevious:'Faixa anterior'};
const pedNome=a=>a.map(k=>pedNomes[k]||(k.length==1?k.toUpperCase():k)).join(', ');
const pedPadrao=()=>JSON.stringify(PED.map)==JSON.stringify(PED_PADRAO);
// Campo onde se digita (nome do projeto etc.): ali a tecla é de quem digita. Fader (range), botão e seleção não contam.
const pedTexto=el=>!!el&&(el.isContentEditable||el.tagName=='TEXTAREA'||el.tagName=='INPUT'&&!/^(range|checkbox|radio|button|submit|reset|color|file)$/.test(el.type));
export function pedUI(){const a=PED.apr;$('lpPd').textContent=a==1?'Cancelar':a==2?'Só tenho 1 pedal':'Aprender pedal';$('lpPdP').hidden=!!a||pedPadrao();
 $('lpPdD').textContent=a==1?'aperte agora o pedal que vai GRAVAR':a==2?'agora o pedal de TOCAR/PARAR':`${pedNome(PED.map.rec)}: gravar`+(PED.map.play.length?` · ${pedNome(PED.map.play)}: tocar/parar`:'');
 $('lpPdW').classList.toggle('apr',!!a)}
export function pedAviso(t){const e=$('lpPdA');e.textContent=t;e.classList.remove('pisca');void e.offsetWidth;e.classList.add('pisca');clearTimeout(PED.t);PED.t=setTimeout(()=>{e.textContent=''},2000)}
function pedGuarda(m){PED.map=m;try{localStorage.setItem('partitura.pedal',JSON.stringify(m))}catch(e){}}
function pedFim(ok){if(ok&&PED.novo&&PED.novo.length){pedGuarda({rec:[PED.novo[0]],play:PED.novo.slice(1,2)});pedAviso('Pedal guardado neste aparelho.')}PED.apr=0;PED.novo=null;pedUI()}
function pedAprende(k){if(PED.apr==1){PED.novo=[k];PED.apr=2;pedUI();pedAviso(`Gravar: ${pedNome([k])}`);return}
 if(k===PED.novo[0]){pedAviso('Esse já é o de Gravar. Aperte o outro pedal ou toque em “Só tenho 1 pedal”.');return}PED.novo.push(k);pedFim(true)}
function pedAcao(a){const b=$(a=='rec'?'lpRec':'lpPlay');
 if(b.disabled){pedAviso(LP.take?'Pedal: já está gravando.':LP.cal?'Pedal: espere a calibração.':a=='rec'?'Pedal: espere o microfone ligar.':'Pedal: grave algo antes de tocar.');return}
 const t=b.textContent.replace(/^[^\p{L}]+/u,'');(a=='rec'?lpRec:lpPlay)();pedAviso('Pedal: '+t)}
export function pedTecla(e){const lp=$('lp');if(!lp||!lp.open||$('lpPj').open||e.ctrlKey||e.altKey||e.metaKey||pedTexto(e.target))return;const k=e.key;
 if(k=='Escape'){if(PED.apr&&e.type=='keydown')pedFim(false);return} // segue para o navegador: Esc fecha a janela como sempre
 const a=PED.apr?(pedOk(k)?'apr':null):PED.map.rec.includes(k)?'rec':PED.map.play.includes(k)?'play':null;if(!a)return;
 e.preventDefault();e.stopPropagation(); // a tecla é do pedal: não rola a janela nem "clica" o botão que estiver com o foco
 if(e.type!='keydown'||e.repeat)return;if(a=='apr')pedAprende(k);else pedAcao(a)}
addEventListener('keydown',pedTecla,true);addEventListener('keyup',pedTecla,true); // keyup: o espaço ativa botão ao soltar
$('lpPd').addEventListener('click',()=>{if(PED.apr==2)pedFim(true);else if(PED.apr)pedFim(false);else{PED.apr=1;PED.novo=[];pedUI();pedAviso('Esperando o pedal…')}});
$('lpPdP').addEventListener('click',()=>{try{localStorage.removeItem('partitura.pedal')}catch(e){}PED.map=PED_PADRAO;pedUI();pedAviso('Voltou ao padrão.')});
$('lp').addEventListener('close',()=>{PED.apr=0;PED.novo=null;pedUI()});pedUI();
