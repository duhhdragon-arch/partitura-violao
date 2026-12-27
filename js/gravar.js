// Gravar: entrada de som, microfone, contagem/metrônomo, painel ao vivo e atraso medido na contagem.
import {SR,N,HOP,PRE,st,prof} from './estado.js';
import {SH,Q,TPL} from './harmonia.js';
import {frames,latConta,rs} from './dsp.js';
import {$,pop} from './dom.js';
import {clickAt} from './sintese.js';
import {gvNovo} from './guardar.js';
import {run,setSub,stop,aba,vaiFolha,midiNaFolha,MIDI_LEAD} from './app.js';
import {BAT,batPara,batUI} from './bateria.js';
import {MidiVivo,notasNoTempo,MIDI_MAX_S} from './midiler.js';
import {temMidi,midiNomes,midiAoMudar,midiLiga,midiSeLiberado,midiAbre,midiFecha} from './midientra.js';

// ---- Entrada de som (28/11/2026): o tio ligou o teclado no celular pelo cabo USB (OTG) e "parece que não grava".
// O app usava sempre a entrada que o sistema escolhe, sem dizer qual. Agora dá para escolher, a gravação mostra por onde
// o som está entrando e avisa se não chega som nenhum.
// Privacidade: o navegador só mostra os nomes das entradas depois que a pessoa libera o microfone. O id da entrada
// escolhida fica só neste aparelho (localStorage), como as outras preferências.
export let IN_ID='';try{const v=localStorage.getItem('partitura.in');if(typeof v=='string'&&v.length<=256)IN_ID=v}catch(e){}
// Teclado pelo cabo (MIDI, 27/12/2026): vale só para o Gravar. Guardado à parte (partitura.midi) para a entrada de áudio
// escolhida continuar valendo no looper, no afinador e no treino, que precisam de som.
export const MD={on:false};try{MD.on=temMidi()&&localStorage.getItem('partitura.midi')==='1'}catch(e){}
export const inSalva=()=>{try{localStorage.setItem('partitura.in',IN_ID);localStorage.setItem('partitura.midi',MD.on?'1':'0')}catch(e){}};
export const audioCfg=()=>({echoCancellation:false,noiseSuppression:false,autoGainControl:false,...(IN_ID?{deviceId:{exact:IN_ID}}:{})});
// Pede o microfone na entrada escolhida. Se ela sumiu (cabo desligado), volta para a padrão e avisa.
export async function pedeMic(){let ms;try{ms=await navigator.mediaDevices.getUserMedia({audio:audioCfg()})}
 catch(e){if(!IN_ID||!['OverconstrainedError','NotFoundError','NotReadableError'].includes(e.name))throw e;IN_ID='';inSalva();
  ms=await navigator.mediaDevices.getUserMedia({audio:audioCfg()});$('msg').textContent='A entrada escolhida não está ligada agora. Usando a padrão do aparelho.'}
 inLista();return ms}
export async function inLista(){const s=$('inSel');if(typeof navigator=='undefined'||!temMidi()&&(!navigator.mediaDevices||!navigator.mediaDevices.enumerateDevices)){const g=s.closest&&s.closest('.g');if(g)g.hidden=true;return}
 let L=[];try{L=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind=='audioinput'&&d.deviceId&&!['default','communications'].includes(d.deviceId))}catch(e){}
 s.textContent='';const op=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;s.append(o)};
 if(temMidi()){const n=midiNomes();op('midi',n.length?`Teclado pelo cabo (MIDI): ${n.join(', ')}`:'Teclado pelo cabo (MIDI, notas exatas)')}
 op('','Padrão do aparelho');L.forEach((d,i)=>op(d.deviceId,d.label||`Entrada ${i+1} (libere o microfone para ver o nome)`));
 if(IN_ID&&!L.some(d=>d.deviceId===IN_ID))op(IN_ID,'Entrada escolhida (desligada agora)');s.value=MD.on?'midi':IN_ID;midiEstado();ajResumo()}
// Linha embaixo da Entrada de som: diz se o teclado está mesmo chegando pelo cabo
function midiEstado(){const e=$('inMd'),n=midiNomes();e.hidden=!MD.on;if(MD.on)e.textContent=n.length?`Conectado: ${n.join(', ')}. As notas vão exatas, sem microfone.`:'Nenhum teclado encontrado. Ligue o teclado, confira o cabo USB e escolha de novo.'}
const midiErro=e=>e&&['SecurityError','NotAllowedError'].includes(e.name)?'MIDI bloqueado. Toque no cadeado ao lado do endereço, permita os dispositivos MIDI e tente de novo.':'Não consegui abrir o MIDI neste navegador. Use o Chrome ou o Edge.';
async function midiEscolhe(){try{await midiLiga()}catch(e){MD.on=false;inSalva();await inLista();$('inMd').hidden=false;$('msg').textContent=$('inMd').textContent=midiErro(e);return}
 MD.on=true;inSalva();await inLista();const n=midiNomes();$('msg').textContent=n.length?`Gravar vai ler as teclas de: ${n.join(', ')}.`:'Nenhum teclado encontrado no cabo USB.'}
midiAoMudar(()=>inLista());
$('inSel').addEventListener('change',e=>{if(e.target.value=='midi'){midiEscolhe();return}MD.on=false;$('inMd').hidden=true;IN_ID=e.target.value;inSalva();ajResumo();$('msg').textContent=IN_ID?'Entrada escolhida: '+e.target.selectedOptions[0].textContent+'. Grave um trecho para conferir.':'Usando a entrada padrão do aparelho.'});
if(typeof navigator!='undefined'&&navigator.mediaDevices&&navigator.mediaDevices.addEventListener)navigator.mediaDevices.addEventListener('devicechange',inLista);
inLista();midiSeLiberado().then(ok=>{if(ok)inLista()});
export let R={on:false};
// RF.fakeIn(ctx, {t1, spb, n}): só nos testes (127.0.0.1), troca o microfone por um som pronto (ex.: a contagem com atraso conhecido)
export const RF={fakeIn:null};
export async function recStart(){
 pvStop();batPara(); // a bateria também para: o microfone ouviria (e a contagem marca o tempo)
 // Teclado pelo cabo: sem teclado, NÃO cai no microfone calado (foi o que enganou o tio); avisa e não grava
 const midi=MD.on;if(midi){try{await midiLiga()}catch(e){$('msg').textContent=midiErro(e);return}inLista();
  if(!midiNomes().length){$('msg').textContent='Nenhum teclado encontrado no cabo USB. Ligue o teclado e tente de novo, ou troque a Entrada de som em Ajustes para gravar pelo microfone.';return}}
 else if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('msg').textContent='Este navegador não deixa usar o microfone. Abra pelo site (https) no Chrome ou Safari.';return}
 let ms=null;if(!midi)try{ms=await pedeMic()}catch(e){$('msg').textContent='Microfone bloqueado. Libere o acesso nas permissões do navegador (dentro do Claude ele não funciona: use o site).';return}
 // latencyHint 'playback' (17/12/2026): gravação do tio no Android com ~40 estalos em 100 s, todos na emenda de um bloco
 // de 128 amostras (o processamento de áudio perdia o prazo e um bloco se perdia). Com o buffer pequeno do 'interactive'
 // qualquer aperto do celular vira estalo; gravar não precisa de pouca latência (o atraso é medido na contagem, latConta).
 stop();const ctx=new AudioContext({latencyHint:midi?'interactive':'playback'});await ctx.resume();const mute=ctx.createGain();mute.gain.value=0;
 // Captura (14/12/2026): AudioWorklet (o mesmo processador do looper, js/lp-worklet.js), que manda cada bloco com o quadro
 // exato do relógio do áudio. Antes era o ScriptProcessorNode (obsoleto), cuja hora era a do callback (~10 ms fixos de erro
 // no corte da contagem). Navegador sem AudioWorklet (Safari antigo) ou se o módulo não carregar: o caminho antigo.
 let wk=null;if(!midi&&window.AudioWorkletNode)try{await ctx.audioWorklet.addModule('js/lp-worklet.js');wk=new AudioWorkletNode(ctx,'lp-rec',{numberOfInputs:1,numberOfOutputs:1,channelCount:1,channelCountMode:'explicit'})}catch(e){wk=null}
 const sp=wk||midi?null:ctx.createScriptProcessor(4096,1,1);
 // Contagem: agenda os cliques no relógio do áudio (preciso) e só guarda o som a partir de PRE s antes do fim da contagem
 const met=st.cnt.on&&st.cnt.met,bpm=st.cnt.on?st.cnt.bpm:0,spb=bpm?60/bpm:0,t1=ctx.currentTime+.2,cEnd=bpm?t1+st.bpb*spb:0;
 if(bpm)for(let i=0;i<st.bpb;i++){clickAt(ctx,t1+i*spb,i==0);setTimeout(()=>{if(R.on&&R.cut){$('lvC').textContent=i+1;pop($('lvC'))}},Math.max(0,(t1+i*spb-ctx.currentTime)*1000))}
 const lat=(ctx.outputLatency||0)+(ctx.baseLatency||0)+((ms?.getAudioTracks()[0]?.getSettings?.().latency)||0);
 const src=midi?null:RF.fakeIn?RF.fakeIn(ctx,{t1,spb,n:bpm?st.bpb:0}):ctx.createMediaStreamSource(ms);
 R={on:true,lat,ctx,ms,sp:wk||sp,src,chunks:[],len:0,rate:ctx.sampleRate,hist:[],last:'',t0:performance.now()+Math.max(0,cEnd-ctx.currentTime)*1000,cut:bpm?cEnd-PRE:0,grid:bpm,met,
  mv:midi?new MidiVivo():null,cEnd,pc:[],pcl:0,cl:bpm&&!midi?{t1,spb,cut:cEnd-PRE}:null};
 // Metrônomo: agendador com folga (o setInterval só acorda; quem marca a hora exata é o relógio do áudio)
 if(met){let k=st.bpb;R.mt=setInterval(()=>{while(t1+k*spb<ctx.currentTime+.15){clickAt(ctx,t1+k*spb,k%st.bpb==0,.7);k++}},40)}
 // Bolinhas dos tempos: acompanham a contagem e, com metrônomo, a gravação inteira
 const bx=$('lvB');bx.innerHTML='<i></i>'.repeat(st.bpb);bx.hidden=!bpm;
 if(bpm){const dots=[...bx.children];const pulse=()=>{if(!R.on)return;const i=Math.floor((ctx.currentTime-t1)/spb);
  if(!met&&i>=st.bpb){bx.hidden=true;return}dots.forEach((d,j)=>d.classList.toggle('on',i>=0&&j==i%st.bpb));R.raf=requestAnimationFrame(pulse)};pulse()}
 if(midi){midiGrava(bpm);return}
 // d: amostras; tS: hora (relógio do áudio) da 1ª amostra do bloco
 const recebe=(d,tS)=>{if(!R.on)return;
  // O som da contagem não entra na gravação, mas fica guardado à parte (R.pc) para medir o atraso (latConta)
  if(R.cut){const tE=tS+d.length/R.rate;if(tE<=R.cut){R.pc.push(d);R.pcl+=d.length;return}
   if(tS<R.cut){const k=Math.floor((R.cut-tS)*R.rate);R.pc.push(d.slice(0,k));R.pcl+=k;d=d.slice(k)}R.cut=0;$('lvH').textContent='';$('lvC').textContent='…'}
  R.chunks.push(d);R.len+=d.length;if(R.len>R.rate*240)recStop()};
 if(wk)wk.port.onmessage=e=>{const m=e.data;if(m&&m.d instanceof Float32Array&&Number.isFinite(m.f))recebe(m.d,m.f/R.rate)};
 else sp.onaudioprocess=e=>{const d=new Float32Array(e.inputBuffer.getChannelData(0));recebe(d,ctx.currentTime-d.length/R.rate)};
 src.connect(wk||sp);(wk||sp).connect(mute);mute.connect(ctx.destination);
 $('recL').textContent='Parar';$('rec').classList.add('on');$('recX').hidden=false;$('live').hidden=false;$('lvC').textContent=bpm?'':'…';$('lvH').textContent=bpm?'contagem: comece a tocar no próximo 1':'';
 $('msg').textContent=bpm?`Contando ${st.bpb} tempos a ${bpm} bpm. Comece a tocar logo depois.${met?' O metrônomo continua até você parar.':''}`:'Ouvindo. Toque a música e aperte Parar no fim.';
 R.lb=(ms.getAudioTracks()[0]?.label||'').trim();if(R.lb)$('msg').textContent+=` Som entrando por: ${R.lb}.`;
 // Teclado ligado no cabo, mas gravando por som: conta que existe o caminho exato
 if(midiNomes().length)$('msg').textContent+=` O teclado ${midiNomes()[0]} está no cabo: para gravar as notas exatas, escolha Teclado pelo cabo (MIDI) na Entrada de som.`;
 else if(temMidi()&&!IN_ID&&prof().clef=='grand'&&matchMedia('(pointer:fine)').matches)$('msg').textContent+=' Teclado ligado no USB? Em Ajustes, escolha Teclado pelo cabo (MIDI) na Entrada de som.';
 R.an=ctx.createAnalyser();R.an.fftSize=1024;src.connect(R.an);vu();$('tbF').classList.add('rec');
 R.iv=setInterval(liveTick,350)}
// ---- Gravar pelo cabo (MIDI). As teclas chegam com a hora de performance.now(); a contagem soa no relógio do áudio. R.of
// liga os dois: currentTime anda em degraus (um bloco por vez), então a maior diferença medida é a mais perto da real.
// Quem toca segue o clique que OUVE, que sai atrasado (outputLatency): esse atraso é descontado no fim.
function midiGrava(bpm){const agora=()=>performance.now()/1000;R.of=-Infinity;R.fv=0;R.ft=0;
 const mede=()=>{R.of=Math.max(R.of,R.ctx.currentTime-agora());R.ol=Math.min(.5,R.ctx.outputLatency||R.ctx.baseLatency||0)};mede();
 $('recL').textContent='Parar';$('rec').classList.add('on');$('recX').hidden=false;$('live').hidden=false;$('lvC').textContent=bpm?'':'…';$('lvH').textContent=bpm?'contagem: comece a tocar no próximo 1':'';
 $('msg').textContent=(bpm?`Contando ${st.bpb} tempos a ${bpm} bpm. Comece a tocar logo depois.${R.met?' O metrônomo continua até você parar.':''}`:'Pode tocar. Aperte Parar no fim.')+` Teclado pelo cabo: ${midiNomes().join(', ')}.`;
 R.an={fftSize:1,getFloatTimeDomainData:b=>b.fill(R.fv*.85*Math.exp(-3*(agora()-R.ft)))};vu();$('tbF').classList.add('rec');
 R.mi=setInterval(()=>{mede();if(R.cut&&R.ctx.currentTime>=R.cut){R.cut=0;$('lvH').textContent='';$('lvC').textContent='…'}
  if((performance.now()-R.t0)/1000>=MIDI_MAX_S||R.mv.cheio)recStop()},40);
 R.iv=setInterval(midiTick,175);const r=R;
 midiAbre({msg:(p,b,t)=>{const v=r.mv.msg(p,b,t);if(v){r.fv=v;r.ft=t}},
  saiu:p=>{r.mv.fechaPorta(p,agora());if(r.on&&!midiNomes().length)$('msg').textContent='O teclado desligou do cabo. Religue para continuar, ou aperte Parar para ficar com o que já tocou.'}})
  .then(n=>{if(!n&&R===r&&r.on){recCancel();$('msg').textContent='Não consegui abrir o teclado: outro programa pode estar usando o MIDI. Feche-o e tente de novo.'}})}
function midiTick(){if(R.cut)return;const s=Math.max(0,Math.floor((performance.now()-R.t0)/1000));$('lvT').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 if(s>=6&&!R.mv.total&&!R.mudo){R.mudo=1;$('msg').textContent='Nenhuma tecla chegou ainda pelo cabo. Confira se o teclado manda MIDI pelo USB.'}
 const ms=R.mv.recentes(performance.now()/1000-.5),c=new Float32Array(12);ms.forEach(m=>{c[m%12]=1});const k=c.reduce((a,v)=>a+v,0);
 if(k<3){$('lvC').textContent=k?'♪':'…';R.cand='';return} // uma ou duas notas não são acorde
 aoVivo(c)}
// Medidor ao vivo (29/11/2026): uma barrinha por quadro com o pico do som que está chegando (escala em dB, de −54 a 0).
// Mostra na hora se o microfone ou o cabo está mandando som (28/11: com o cabo OTG "parece que não grava").
// Cinza durante a contagem (ainda não guarda), vermelho perto de saturar.
export function vu(){const cv=$('lvW');if(!cv.getContext)return;const g=cv.getContext('2d'),an=R.an,buf=new Float32Array(an.fftSize),dpr=devicePixelRatio||1,cor=getComputedStyle($('lvC')).color;
 const W=cv.width=Math.round(cv.clientWidth*dpr),H=cv.height=Math.round(cv.clientHeight*dpr),bw=3*dpr,n=Math.ceil(W/bw),h=new Float32Array(n);let k=0;
 const draw=()=>{if(!R.on)return;an.getFloatTimeDomainData(buf);let p=0;for(const v of buf)p=Math.max(p,Math.abs(v));h[k++%n]=p;g.clearRect(0,0,W,H);
  for(let i=0;i<n;i++){const v=h[(k+i)%n],db=v>0?20*Math.log10(v):-99,a=Math.max(dpr,Math.max(0,db+54)/54*H);g.fillStyle=v>.89?'#ff5146':R.cut?'rgba(255,255,255,.3)':cor;g.fillRect(i*bw,(H-a)/2,bw-dpr,a)}
  R.vr=requestAnimationFrame(draw)};draw()}
export function tail(sec){const need=Math.round(sec*R.rate),out=new Float32Array(Math.min(need,R.len));let k=out.length;for(let i=R.chunks.length-1;i>=0&&k>0;i--){const c=R.chunks[i],n=Math.min(k,c.length);out.set(c.subarray(c.length-n),k-n);k-=n}return out}
export function liveTick(){if(R.cut)return;const s=Math.max(0,Math.floor((performance.now()-R.t0)/1000));$('lvT').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 const x=rs(tail(.6),R.rate);if(x.length<N+HOP)return;let e=0;for(const v of x)e+=v*v;
 // Não chega som nenhum (cabo ligado mas a entrada errada, ou o teclado não manda áudio pelo USB): avisa uma vez
 R.pk=Math.max(R.pk||0,Math.sqrt(e/x.length));if(s>=4&&R.pk<.002&&!R.mudo){R.mudo=1;$('msg').textContent=`Não está chegando som${R.lb?' por "'+R.lb+'"':''}. Confira o cabo ou troque a "Entrada de som" e grave de novo.`}
 if(Math.sqrt(e/x.length)<.004){$('lvC').textContent='…';return}
 const F=frames(x),c=new Float32Array(12);F.chroma.forEach(q=>{for(let k=0;k<12;k++)c[k]+=q[k]});const m=Math.max(...c)||1,cn=c.map(v=>v/m);aoVivo(cn)}
// Nome do acorde ao vivo: o mais parecido com as 12 classes de nota (cn), firme por 2 leituras
function aoVivo(cn){const nn=Math.hypot(...cn)||1;let bi=0,bv=-9;TPL.forEach((t,i)=>{let s2=0;for(let k=0;k<12;k++)s2+=t.v[k]*cn[k];s2=s2/nn+t.b;if(s2>bv){bv=s2;bi=i}});
 const t=TPL[bi],name=SH[t.r]+Q[t.qi].s;if(name===R.cand)R.cnt++;else{R.cand=name;R.cnt=1}
 if(R.cnt>=2&&name!==R.last){R.last=name;R.hist.push(name);$('lvC').textContent=name;pop($('lvC'));$('lvH').textContent=R.hist.slice(-12).join('  ')}}
// Desliga microfone, metrônomo e painel ao vivo (vale para Parar e para Cancelar)
export function recEnd(){R.on=false;clearInterval(R.iv);clearInterval(R.mt);clearInterval(R.mi);if(R.mv)midiFecha();cancelAnimationFrame(R.raf);cancelAnimationFrame(R.vr);$('tbF').classList.remove('rec');$('lvB').hidden=true;R.ms?.getTracks().forEach(t=>t.stop());if(R.sp)try{R.sp.disconnect();R.src.disconnect()}catch(e){}
 $('recL').textContent='Gravar';$('rec').classList.remove('on');$('recX').hidden=true;$('live').hidden=true}
// Cancelar (pedido do tio, 28/11/2026): começou a gravar e se arrependeu. Nada é guardado e a folha da tela fica como estava.
export function recCancel(){if(!R.on)return;recEnd();R.ctx.close();$('msg').textContent='Gravação cancelada. A folha continua como estava.'}
export async function recStop(){if(!R.on)return;recEnd();if(R.mv){midiFim();return}
 if(R.len<R.rate*2){R.ctx.close();$('msg').textContent='Gravação curta demais. Toque pelo menos alguns compassos.';return}
 vaiFolha();const all=new Float32Array(R.len);let o=0;for(const c of R.chunks){all.set(c,o);o+=c.length}
 // Atraso medido nos cliques da contagem (mais o começo da gravação, se o atraso passar do fim da contagem)
 let med=null;if(R.cl&&R.pcl>0)try{const r=R.rate,P=R.pcl,x=new Float32Array(P+Math.min(all.length,Math.round(.9*r)));let k=0;for(const c of R.pc){x.set(c,k);k+=c.length}x.set(all.subarray(0,x.length-P),P);
  const cl=[];for(let i=0;i<st.bpb;i++){const s=Math.round(P+(R.cl.t1+i*R.cl.spb-R.cl.cut)*r);if(s>=0)cl.push({i:s,f:i==0?2637:2093})}med=latConta(x,r,cl)}catch(e){}
 $('ttl').textContent='Gravação de '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});st.demo=false;st.gravado=true;st.grid=R.grid?{bpm:R.grid,met:R.met,lat:med??R.lat,med:med!==null}:null;setSub(R.grid?`gravado com ${R.met?'metrônomo':'contagem'} a ${R.grid} bpm · ${med!==null?`atraso do som ${Math.round(med*1000)} ms · `:''}`:'gravado pelo microfone · ');
 let x;try{const b=new AudioBuffer({length:all.length,sampleRate:R.rate,numberOfChannels:1});b.copyToChannel(all,0);const oc=new OfflineAudioContext(1,Math.ceil(b.duration*SR),SR),s=oc.createBufferSource();s.buffer=b;s.connect(oc.destination);s.start();x=(await oc.startRendering()).getChannelData(0)}catch(e){x=rs(all,R.rate)}
 gvNovo(x,true);run(x);R.ctx.close()}
function midiFim(){const bpm=R.grid,ns=notasNoTempo(R.mv.fim(performance.now()/1000),bpm?R.of-R.ol-R.cEnd+PRE:null,MIDI_LEAD);R.ctx.close();
 if(!ns.length){$('msg').textContent='Nenhuma tecla chegou pelo cabo, então a folha ficou como estava. Confira se o teclado manda MIDI pelo USB.';return}
 if(Math.max(...ns.map(n=>n.t+n.d))-ns[0].t<2){$('msg').textContent='Gravação curta demais. Toque pelo menos alguns compassos.';return}
 // lat 0: o atraso do clique já foi descontado. med false: a análise ainda ajusta um pouco, se o atraso informado não for exato
 midiNaFolha(ns,{ttl:'Gravação de '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),gravado:true,grid:bpm?{bpm,met:R.met,lat:0,med:false}:null,
  sub:'teclado pelo cabo (MIDI), notas exatas · '+(bpm?`gravado com ${R.met?'metrônomo':'contagem'} a ${bpm} bpm · `:''),
  msg:`Pronto. ${ns.length} notas lidas do teclado pelo cabo, exatas (sem adivinhar pelo som). Na Melodia aparecem as notas; confira os acordes ouvindo.`})}
// ---- Contagem: liga/desliga, bpm (40–200) e "bater ritmo". Fica salva no aparelho; o valor salvo é validado antes de usar.
export const clampB=v=>{v=Math.round(+v);return Number.isFinite(v)?Math.min(200,Math.max(40,v)):80};
st.cnt={on:true,bpm:80,met:false};try{const o=JSON.parse(localStorage.getItem('partitura.cnt')||'null');if(o&&typeof o=='object')st.cnt={on:o.on!==false,bpm:clampB(o.bpm),met:o.met===true}}catch(e){}
export function cntSync(){$('cOn').setAttribute('aria-pressed',st.cnt.on);$('cMet').setAttribute('aria-pressed',st.cnt.on&&st.cnt.met);$('cBpm').value=st.cnt.bpm;$('tBpm').value=st.cnt.bpm;$('bBpm').value=st.cnt.bpm;batUI();ajResumo();try{localStorage.setItem('partitura.cnt',JSON.stringify(st.cnt))}catch(e){}}
// Resumo da linha Ajustes (fechada): contagem ou metrônomo · andamento · entrada de som
export function ajResumo(){const r=$('ajR'),s=$('inSel');if(!r||!st.cnt)return;const o=s&&s.value&&s.selectedOptions&&s.selectedOptions[0];
 r.textContent=[st.cnt.on?(st.cnt.met?'metrônomo':'1·2·3·4'):'sem contagem',st.cnt.bpm+' bpm',o?o.textContent:'entrada padrão'].join(' · ')}
$('cOn').addEventListener('click',()=>{st.cnt.on=!st.cnt.on;cntSync()});
// Metrônomo usa o bpm da contagem; ligar o metrônomo liga a contagem junto
$('cMet').addEventListener('click',()=>{const v=!(st.cnt.on&&st.cnt.met);st.cnt.met=v;if(v)st.cnt.on=true;cntSync()});
$('cDn').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm-1);cntSync()});$('cUp').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm+1);cntSync()});
$('cBpm').addEventListener('change',e=>{st.cnt.bpm=clampB(e.target.value);cntSync()});
// Metrônomo também na aba Treino (tio, 05/12/2026: "ter que voltar na primeira página é ruim; gravar em camadas e
// reproduzir uma partitura são funções distintas"). Os mesmos controles, o MESMO andamento (st.cnt.bpm): vale no Gravar,
// no looper e aqui. O clique tem o tempo 1 mais agudo pelo compasso escolhido (st.bpb).
$('tDn').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm-1);cntSync()});$('tUp').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm+1);cntSync()});
$('tBpm').addEventListener('change',e=>{st.cnt.bpm=clampB(e.target.value);cntSync()});
// Bater ritmo (feedback do tio, 26/11/2026: "sem função"). pointerdown em vez de click: sem o atraso do click e sem o zoom
// de toque duplo do celular, que engolia toques rápidos. Cada toque faz um clique e pisca; o resultado aparece no próprio botão.
export let taps=[],tapT=0,tapB=$('cTap');
// b: o botão que foi tocado (Gravar ou Treino): é nele que aparece o resultado
export function tap(b){if(b&&b!==tapB){tapB.textContent='Bater ritmo';tapB=b;taps=[]}const t=performance.now();if(taps.length&&t-taps[taps.length-1]>2000)taps=[];taps.push(t);taps=taps.slice(-8);
 try{st.ctx=st.ctx||new AudioContext();st.ctx.resume();clickAt(st.ctx,st.ctx.currentTime,taps.length==1,.7)}catch(e){}
 tapB.classList.remove('flash');void tapB.offsetWidth;tapB.classList.add('flash');
 if(taps.length>1){const iv=taps.slice(1).map((v,i)=>v-taps[i]).sort((a,b)=>a-b),d=iv[iv.length>>1]; // mediana: um toque torto não estraga a conta
  st.cnt.bpm=clampB(60000/d);st.cnt.on=true;cntSync();tapB.textContent=`${st.cnt.bpm} bpm`;$('msg').textContent=`Andamento da contagem: ${st.cnt.bpm} bpm (${taps.length} toques).`}
 else tapB.textContent='Continue…';
 // Batendo com o metrônomo tocando: ele pausa (para não atrapalhar) e volta no andamento novo
 if(PV.on){pvStop();PV.volta=true}
 clearTimeout(tapT);tapT=setTimeout(()=>{const n=taps.length;tapB.textContent='Bater ritmo';taps=[];if(((n>=3&&!BAT.on)||PV.volta)&&!$('lp').open){PV.volta=false;pvStart()}},2000)} // no looper não: o microfone ouviria o clique // com a bateria tocando, ela já segue o andamento batido
for(const b of[$('cTap'),$('tTap')]){b.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();tap(b)});
 b.addEventListener('click',e=>{if(e.detail===0)tap(b)})} // teclado (Enter/Espaço) gera click com detail 0
// Ouvir o andamento antes de gravar (tio, 30/11/2026: "a opção de ouvir o metrônomo antes de iniciar a gravação, assim é
// possível ajustar ao tempo desejado"; e o "Bater ritmo" não parecia funcionar: dava um número, mas nada para ouvir).
// Toca o clique no bpm da contagem (tempo 1 mais agudo). −/+ e o número valem na hora: cada clique é agendado com o bpm
// atual. Depois de bater 3 ou mais vezes no "Bater ritmo", começa a tocar sozinho no andamento batido. Para no botão, ao
// gravar (aí entra a contagem normal), ao trocar de aba ou quando a página vai para o fundo (o relógio do navegador fica
// lento lá e o clique sairia torto).
// PV.aba: a aba onde foi ligado (trocar para outra aba para o clique). Os dois botões mostram o mesmo estado.
export const PV={on:false,iv:0,next:0,k:0,ts:[],volta:false,aba:'folha'};
const pvUI=()=>{for(const[id,txt]of[['cOuv','▶︎ Ouvir o andamento'],['tOuv','▶︎ Tocar']]){const b=$(id);b.setAttribute('aria-pressed',PV.on);b.textContent=PV.on?'■ Parar':txt}
 $('cOuv').textContent=PV.on?'■ Parar o metrônomo':'▶︎ Ouvir o andamento'};
function pvTick(){const c=st.ctx;if(!PV.on||!c)return;
 while(PV.next<c.currentTime+.15){const t=PV.next;clickAt(c,t,PV.k%st.bpb==0,.8);
  const um=PV.k%st.bpb==0;PV.ts.push(setTimeout(()=>{for(const id of['cOuv','tOuv']){const b=$(id);b.classList.remove('flash');void b.offsetWidth;b.classList.add('flash')}
   const d=$('tBt');if(d&&d.children.length!==st.bpb)d.innerHTML='<i></i>'.repeat(st.bpb);if(d)[...d.children].forEach((x,j)=>x.classList.toggle('on',j===PV.kv));PV.kv=(PV.kv+1)%st.bpb},Math.max(0,(t-c.currentTime)*1000)));PV.ts=PV.ts.slice(-8);
  PV.k++;PV.next=t+60/st.cnt.bpm}}
// Metrônomo e bateria não tocam juntos: ligar um para o outro
export function pvStart(){if(PV.on||R.on)return;batPara();try{st.ctx=st.ctx||new AudioContext();st.ctx.resume()}catch(e){return}
 PV.on=true;PV.k=0;PV.kv=0;PV.aba=st.aba||'folha';PV.next=st.ctx.currentTime+.08;PV.iv=setInterval(pvTick,40);pvTick();pvUI()}
export function pvStop(){PV.volta=false;if(!PV.on)return;PV.on=false;clearInterval(PV.iv);PV.ts.forEach(clearTimeout);PV.ts=[];pvUI();const d=$('tBt');if(d)[...d.children].forEach(x=>x.classList.remove('on'))}
$('cOuv').addEventListener('click',()=>PV.on?pvStop():pvStart());$('tOuv').addEventListener('click',()=>PV.on?pvStop():pvStart());
if(typeof document!='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',()=>{if(document.hidden)pvStop()});
cntSync();
