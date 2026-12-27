// Entrada do app: a tela principal (abas, Ouvir, Cifra/Melodia, transpor, correção de acorde, instrumento) e a
// inicialização. O resto está nos módulos importados abaixo; o núcleo da análise não toca na tela.
import {SR,okIns,st,prof,BPS,trEsc,teclado,cordas,temTab,pautaDe,melGrand} from './estado.js';
import {SH,FL,Q,flatKey,acValido} from './harmonia.js';
import {frames,latConta,estica} from './dsp.js';
import {analise} from './analise.js';
import {$} from './dom.js';
import {clickAt,demo,kb,pluck,corda,setSeed,TB} from './sintese.js';
import {render,cifraTxt,escreve,cursor,forma,hearChord,tocaMs,nomeNota,tabNota} from './pauta.js';
import {CORDAS,naCorda,tabDe} from './braco.js'; // violão e guitarra: casas e tablatura
import {R,RF,recStart,recCancel,recStop,pvStop,PV} from './gravar.js';
import {gvList,gvNovo,gvMeta,gvAbrir} from './guardar.js';
import {LP,notch,lpOnset,lpExporta,CT,lpCalT} from './looper.js';
import {BAT,RIT,VOZ,passo,batPara} from './bateria.js';
import {tunLe} from './afinador.js'; // liga os botões do afinador; tunLe só vai para o gancho de teste
import {ouPara,ouTela,ouSaiMenu,ouResumo} from './ouvido.js'; // treino de ouvido (aba Ouvido)
import {VZ,vzLe,faixaMel} from './voz.js'; // tom para a voz de quem canta (painel Mais)
import {lerMidi,eMidi,notasBP,MIDI_MAX_BYTES} from './midiler.js'; // abrir arquivo .mid (notas exatas, sem IA)
import './novidades.js'; // mini tutorial do que mudou, uma vez por versão
export {PK,repUI,setMode,run,setSub,stop,aba,vaiFolha,showDemo,setIns,midiNaFolha,MIDI_LEAD}; // usados pelos outros módulos da tela

// O núcleo só calcula (st.A); a tela desenha. As notas corrigidas à mão (st.ntSalvo) voltam por cima de toda análise
// nova (a IA terminando de ler, reabrir a gravação), enquanto o número de compassos for o mesmo.
// Voz (05/12/2026, gravação real cantada à capela): a voz sozinha não tem acorde, e a análise inventava um ou dois por
// compasso, até 4 diferentes no mesmo compasso. Na voz não sai acorde nenhum; quem quiser escreve à mão (tocar no tempo).
function analyse(){analiseAuto();if(st.ins=='voz')st.A.bars.forEach(b=>{b.ch=[{pos:0,t:null}]});const S=st.ntSalvo;st.nedits=0;
 if(S&&S.nt.length==st.A.bars.length){st.A.bars.forEach((b,i)=>{b.notes=S.nt[i].map(o=>({...o,ms:[...o.ms]}))});st.nedits=S.n}render()}
// Automático: os números do Órgão servem para quase tudo. Com contagem (andamento conhecido, sem metrônomo seguindo os
// cliques), analisa também como Piano e fica com quem achou o andamento mais perto do contado (com 1 bpm de folga para o
// Órgão). Medido em 672 compassos de síntese (5 curvas de andamento, troca de acorde a cada 1 ou 2 tempos): Órgão sozinho
// 623, com esta escolha 646, o melhor possível 654. st.autoLeu: 'sustentado' | 'ataque' (só informa).
function analiseAuto(){st.autoLeu=null;if(st.ins!='auto'||!st.grid||st.grid.met||!st.grid.bpm){analise();return}
 analise();const a=st.A;st.ins='piano';try{analise()}finally{st.ins='auto'}const b=st.A,g=st.grid.bpm;
 if(Math.abs(b.bpm-g)<Math.abs(a.bpm-g)-1)st.autoLeu='ataque';else{st.A=a;st.autoLeu='sustentado'}}
// Notas guardadas (IndexedDB) são conferidas antes de usar
const FIGS=[.5,1,1.5,2,3,4];
// Cordas escolhidas na tablatura: só {altura da nota: corda 0 a 5}
function cdValida(cd,ms){if(!cd||typeof cd!='object')return{};const r={};for(const m of ms)if(Object.prototype.hasOwnProperty.call(cd,m)&&Number.isInteger(cd[m])&&cd[m]>=0&&cd[m]<=5)r[m]=cd[m];return Object.keys(r).length?{cd:r}:{}}
function ntValida(nt,n){if(!Array.isArray(nt)||!nt.every(Array.isArray))return null;
 const ok=o=>o&&Number.isFinite(o.pos)&&o.pos>=0&&o.pos<4&&FIGS.includes(o.dur)&&Array.isArray(o.ms)&&o.ms.length>0&&o.ms.length<=12&&o.ms.every(m=>Number.isInteger(m)&&m>=12&&m<=120)&&(o.sf===undefined||o.sf===0||o.sf===1);
 if(!nt.every(b=>b.length<=64&&b.every(ok)))return null;
 return{nt:nt.map(b=>b.map(o=>{const ms=[...o.ms].sort((a,c)=>a-c);return{pos:o.pos,dur:o.dur,m:ms[ms.length-1],ms,...(o.sf!==undefined?{sf:o.sf}:{}),...(o.ed?{ed:true}:{}),...cdValida(o.cd,ms)}})),n:Math.max(1,n|0)}}

// ---- Melodia com IA: Basic Pitch (Spotify, Apache-2.0) lê várias notas ao mesmo tempo (as duas mãos do piano, o acorde no fim da frase).
// Os ~2 MB (TensorFlow.js + modelo, em bp/) só são baixados quando a Melodia é aberta, e o áudio não sai do aparelho.
// Sem WebGL (aparelho muito antigo) a IA ficaria lenta demais: aí volta para o método simples, de uma nota por vez.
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

async function load(file){
 stop();$('msg').textContent='Lendo o áudio…';
 if(/\.midi?$/i.test(file.name))return loadMidi(file);
 try{if(file.size>=4&&eMidi(new Uint8Array(await file.slice(0,4).arrayBuffer())))return loadMidi(file); // .mid com outro nome
  const ab=await file.arrayBuffer();const dec=await new OfflineAudioContext(1,1,SR).decodeAudioData(ab);
  const dur=Math.min(dec.duration,240);const oc=new OfflineAudioContext(1,Math.ceil(dur*SR),SR);const s=oc.createBufferSource();s.buffer=dec;s.connect(oc.destination);s.start();const r=await oc.startRendering();
  $('ttl').textContent=file.name.replace(/\.[^.]+$/,'');st.demo=false;st.gravado=false;st.grid=null;setSub(dec.duration>240?'primeiros 4 minutos · ':'');
  const x=r.getChannelData(0);vaiFolha();gvNovo(x,false);run(x)}catch(e){$('msg').textContent='Não consegui ler esse arquivo. Tente MP3, M4A, WAV, um vídeo MP4 ou um MIDI (.mid).'}}

// Arquivo MIDI (23/12/2026: o que o tio tocou no Corda Viva, ou qualquer .mid). As notas vêm exatas do arquivo e entram no
// lugar das da IA (st.BP); um som de teclado é gerado com elas só para achar andamento e compassos e para o Ouvir.
const MIDI_LEAD=.15; // a 1ª nota começa em 0,15 s, como nas demos
async function loadMidi(file){
 if(file.size>MIDI_MAX_BYTES){$('msg').textContent='Esse arquivo MIDI é grande demais (mais de 2 MB).';return}
 let r;try{r=lerMidi(await file.arrayBuffer())}catch(e){$('msg').textContent='Não consegui ler esse arquivo MIDI (danificado ou de um tipo que não conheço).';return}
 if(!r.notas.length){$('msg').textContent='Esse arquivo MIDI não tem notas para escrever (bateria não conta).';return}
 const d0=r.notas[0].t-MIDI_LEAD,ns=r.notas.map(n=>({...n,t:n.t-d0}));
 midiNaFolha(ns,{ttl:file.name.replace(/\.[^.]+$/,''),gravado:false,grid:null,sub:'arquivo MIDI, notas exatas · '+(r.cortou?'primeiros 4 minutos · ':''),msg:`Pronto. ${ns.length} notas lidas do arquivo MIDI, exatas (sem adivinhar pelo som). Na Melodia aparecem as notas; confira os acordes ouvindo.`})}
// Notas exatas (arquivo ou teclado pelo cabo, gravar.js) → folha nova, guardada nas Gravações
function midiNaFolha(ns,o){const x=somDasNotas(ns),bp=notasBP(ns);$('ttl').textContent=o.ttl;st.demo=false;st.gravado=o.gravado;st.grid=o.grid;setSub(o.sub);
 vaiFolha();gvNovo(x,o.gravado,bp);run(x,{bp,msg:o.msg})}
// Som das notas no timbre escolhido (violão: corda pinçada), com a força de cada uma. Só para a análise e o Ouvir.
function somDasNotas(ns){const fim=Math.max(...ns.map(n=>n.t+n.d)),x=new Float32Array(Math.ceil((fim+1.5)*SR)),I=cordas()?st.ins:TB[st.ins]?st.ins:'piano';
 for(const n of ns){const t0=Math.round(n.t*SR),dur=Math.max(Math.round(n.d*SR),Math.round(.05*SR)),amp=.04+.16*n.v;
  if(I=='violao')pluck(x,t0,n.m,dur+Math.round(.3*SR),amp*1.5);else if(I=='guitarra')corda(x,t0,n.m,dur+Math.round(.3*SR),amp*1.5,I);else kb(x,t0,n.m,dur,amp,I)}
 let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));if(mx>0){const g=.5/mx;for(let i=0;i<x.length;i++)x[i]*=g}return x}

// o (opcional, ao reabrir uma gravação guardada): {lagMul, ch (acordes por compasso, com as correções), ed, nt (notas), ned, msg}
function run(x,o){st.buf=x;st.ntSalvo=o?ntValida(o.nt,o.ned):null;$("shr").disabled=!!st.demo;st.BP=o&&o.bp||null; // bp: notas exatas de um arquivo MIDI (no lugar das da IA)
 st.tr=0;st.lagMul=1;$('msg').textContent='Analisando…';$('play').disabled=false;st.rep.on=false;st.rep.de=0;st.rep.ate=1;
 setTimeout(()=>{let m=0;for(const v of x)m=Math.max(m,Math.abs(v));if(m>0&&m<.5){const g=.5/m;for(let i=0;i<x.length;i++)x[i]*=g}
  if(o&&o.lagMul>=.1&&o.lagMul<=10)st.lagMul=o.lagMul;
  st.F=frames(x);analyse();
  if(o&&Array.isArray(o.ch)&&o.ch.length==st.A.bars.length&&o.ch.every(Array.isArray)){st.A.bars.forEach((b,i)=>{b.ch=o.ch[i].filter(c=>c&&Number.isInteger(c.pos)&&c.pos>=0&&c.pos<st.bpb).map(c=>({pos:c.pos,t:acValido(c.t),...(c.ed?{ed:true}:{}),...(c.solo?{solo:true}:{})}))});st.edits=Math.max(1,o.ed|0);render()}
  $('msg').textContent=o&&o.msg||'Pronto. Confira ouvindo: o compasso que está tocando fica destacado.';escreve();melodiaIA()},30)}

const subNote=()=>prof().clef=='g8'?prof().n.toLowerCase()+' soa uma oitava abaixo do escrito':st.ins=='voz'?'voz · voz grave é escrita uma oitava acima':st.ins=='baixo'?'baixo soa uma oitava abaixo do escrito':st.ins=='auto'?'teclado, timbre automático · soa como está escrito':prof().n.toLowerCase()+' · teclado soa como está escrito';
function setSub(pre){st.pre=pre;$('sub').textContent=pre+subNote();$('subM').textContent=$('sub').textContent} // na tela, o subtítulo fica no Mais (subM); o #sub só sai na impressão

function showDemo(){$('ttl').textContent=st.ins=='voz'?'Exemplo: melodia cantada':st.ins=='baixo'?'Exemplo: linha de baixo em C – Am – F – G':'Exemplo: C – Am – F – G'+(cordas()?st.ins=='guitarra'?' · Guitarra':'':' · '+(st.ins=='auto'?'Piano':prof().n));st.demo=true;st.gravado=false;st.grid=null;st.gidP=null;setSub('gravação de demonstração gerada aqui mesmo · ');run(demo())}

// Ouvir, com velocidade (12/12/2026, ideia 16: "tocar mais devagar sem mudar o tom", para tirar música de ouvido).
// st.vel = 1 / 0,85 / 0,7 / 0,5 (não é guardado: abrir o app sempre volta a 100%, para ninguém estranhar a música lenta).
// O áudio esticado (estica, WSOLA em dsp.js) fica em VEL.m por velocidade, enquanto o st.buf for o mesmo. O cursor e o
// destaque do compasso continuam no tempo da música: t = começo + tempo tocado × velocidade.
st.vel=1;const VEL={buf:null,m:new Map(),tk:0};
async function velBuf(v){if(v===1)return st.buf;if(VEL.buf!==st.buf){VEL.buf=st.buf;VEL.m.clear()}
 if(VEL.m.has(v))return VEL.m.get(v);const tk=VEL.tk,pc=Math.round(v*100);$('play').textContent='Preparando…';
 const y=await estica(st.buf,v,f=>{$('msg').textContent=`Preparando a música em ${pc}%… ${Math.round(f*100)}%`});
 if(VEL.buf===st.buf)VEL.m.set(v,y);if(tk!==VEL.tk)return null;$('msg').textContent='';return y}
function para(){if(st.src){const s=st.src;st.src=null;try{s.onended=null;s.stop()}catch(e){}}}
function stop(){VEL.tk++;para();cancelAnimationFrame(st.raf);$('play').textContent='▶︎ Ouvir';document.querySelectorAll('.hl.on').forEach(r=>r.classList.remove('on'));cursor(-1)}
// Posição na música (s), em qualquer velocidade. Repetindo um trecho, o áudio dá a volta sozinho (loopStart/loopEnd)
// e a conta dá a mesma volta: passou do fim do trecho, volta para o começo dele.
const tAgora=()=>{let t=st.off+(st.ctx.currentTime-st.t0)*st.vp;const L=st.lpT;if(L&&t>=L.b)t=L.a+(t-L.a)%(L.b-L.a);return t};
function play(){if(st.src||$('play').textContent==='Preparando…'){stop();return}const L=repT();toca(L?L.a:0)}
// Repetir trecho (14/12/2026, ideia 16b: tirar música de ouvido, junto com o "mais devagar"). st.rep = {on, de, ate} em
// índices de compasso; não é guardado (cada música tem os seus compassos). repT() = o trecho em segundos da música.
st.rep={on:false,de:0,ate:1};
const REP_F=.02; // emenda do Repetir trecho: 20 ms
function repT(){const A=st.A;if(!st.rep.on||!A||!A.bars.length)return null;const n=A.bars.length,de=Math.min(st.rep.de,n-1),ate=Math.min(Math.max(st.rep.ate,de),n-1);
 const a=A.bars[de].t0,b=A.bars[ate].t1;return b-a>.2?{a,b}:null}
// Chamado no fim de cada render (pauta.js): o número de compassos pode ter mudado (½×, 2×, compasso, IA terminando)
function repUI(){const A=st.A,n=A?A.bars.length:0,r=st.rep;if(!n)r.on=false;r.de=Math.max(0,Math.min(r.de,n-1));r.ate=Math.max(r.de,Math.min(r.ate,n-1));
 $('rep').setAttribute('aria-pressed',r.on);prUI();$('rep').disabled=!n;$('repF').hidden=!r.on;if(!r.on)return;
 for(const[id,v,lo]of[['repDe',r.de,0],['repAte',r.ate,r.de]]){const s=$(id);let h='';for(let i=lo;i<n;i++)h+=`<option value="${i}">${i+1}</option>`;if(s.dataset.k!==lo+'/'+n){s.innerHTML=h;s.dataset.k=lo+'/'+n}s.value=v}}
// Trocou o trecho tocando: continua de onde está, se estiver dentro do trecho novo; senão, do começo dele
function repMuda(){render();if(!st.src)return;const L=repT();let t=tAgora();if(L&&(t<L.a||t>=L.b))t=L.a;para();toca(t)}
$('rep').addEventListener('click',()=>{const r=st.rep;r.on=!r.on;
 if(r.on&&st.src&&st.A){const t=tAgora(),i=st.A.bars.findIndex(b=>t>=b.t0&&t<b.t1);if(i>=0){r.de=i;r.ate=Math.min(i+1,st.A.bars.length-1)}} // tocando: o compasso de agora e o seguinte
 repMuda()});
$('repDe').addEventListener('change',e=>{const v=+e.target.value;if(!Number.isInteger(v))return;const k=st.rep.ate-st.rep.de;st.rep.de=v;st.rep.ate=Math.max(v,Math.min(v+k,st.A.bars.length-1));repMuda()});
$('repAte').addEventListener('change',e=>{const v=+e.target.value;if(!Number.isInteger(v))return;st.rep.ate=Math.max(st.rep.de,v);repMuda()});
async function toca(de){const tk=++VEL.tk,v=st.vel;let x;try{x=await velBuf(v)}catch(e){x=null}if(!x||tk!==VEL.tk){if(tk===VEL.tk)stop();return}
 try{st.ctx=st.ctx||new AudioContext();st.ctx.resume();const b=st.ctx.createBuffer(1,x.length,SR);b.copyToChannel(x,0);const s=st.ctx.createBufferSource();s.buffer=b;s.connect(st.ctx.destination);
  const L=repT();st.lpT=L&&de>=L.a&&de<L.b?L:null;
  // Emenda sem estalo (14/12/2026): os últimos 20 ms do trecho (na cópia que toca, não no áudio guardado) viram uma mistura
  // em potência igual com os 20 ms que vêm ANTES do começo dele; quando o som volta ao começo, continua de onde a onda estava.
  if(st.lpT){const y=b.getChannelData(0),a0=Math.round(L.a/v*SR),e0=Math.min(Math.round(L.b/v*SR),y.length),F=Math.min(Math.round(REP_F*SR),(e0-a0)>>2);
   for(let i=0;i<F;i++){const w=Math.PI/2*(i+.5)/F,j=a0-F+i;y[e0-F+i]=y[e0-F+i]*Math.cos(w)+(j>=0?x[j]:0)*Math.sin(w)}
   s.loop=true;s.loopStart=a0/SR;s.loopEnd=e0/SR}
  s.start(0,Math.min(de/v,b.duration));st.src=s;st.t0=st.ctx.currentTime;st.off=de;st.vp=v;s.onended=()=>{if(st.src===s)stop()};$('play').textContent='❚❚ Parar';cancelAnimationFrame(st.raf);tick()}
 catch(e){$('msg').textContent='O navegador não deixou tocar o áudio aqui.'}}
// Trocar a velocidade tocando: continua do mesmo ponto da música, na velocidade nova
document.querySelectorAll('#vel button').forEach(b=>b.addEventListener('click',()=>{const v=+b.dataset.v;if(![1,.85,.7,.5].includes(v)||v===st.vel)return;st.vel=v;
 document.querySelectorAll('#vel button').forEach(o=>o.setAttribute('aria-pressed',o===b));prUI();if(st.src){const t=tAgora();para();toca(t)}}));
function tick(){const t=tAgora(),bi=st.A?st.A.bars.findIndex(b=>t>=b.t0&&t<b.t1):-1;document.querySelectorAll('.hl').forEach(r=>r.classList.toggle('on',+r.dataset.b===bi));cursor(bi,t);st.raf=requestAnimationFrame(tick)}

$('rec').addEventListener('click',()=>R.on?recStop():recStart());$('recX').addEventListener('click',recCancel);
$('f').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)load(f)});
// Abrir um arquivo troca a gravação atual. Feedback do tio (27/11/2026): ele tocou em "Enviar" achando que mandava a gravação,
// o Android abriu o gravador do celular e o arquivo novo apagou o que ele tinha gravado. Agora pergunta antes.
$('f').addEventListener('click',e=>{if(st.gravado&&!confirm('Abrir um arquivo troca a gravação que está na tela. Para mandar esta gravação para alguém, use "Compartilhar áudio". Abrir mesmo assim?'))e.preventDefault()});

$('play').addEventListener('click',play);
// Cifra/Melodia aparece na Folha e também na aba Gravar (tio, 29/11/2026: precisa escolher antes de gravar). A escolha fica no aparelho.
const modoUI=()=>{for(const[c,m]of[['mC','mM']]){$(c).setAttribute('aria-pressed',st.mode=='cifra');$(m).setAttribute('aria-pressed',st.mode=='melodia'&&!temTab())}
 const t=$('mT');t.hidden=!cordas();t.setAttribute('aria-pressed',temTab())};
// Tablatura (25/12/2026): a Melodia com as 6 cordas embaixo; só aparece com violão ou guitarra. A escolha fica no aparelho.
const setTab=on=>{st.tab=on;try{localStorage.setItem('partitura.tab',on?'1':'0')}catch(e){}};
$('mT').addEventListener('click',()=>{setTab(true);setMode('melodia')});
const setMode=m=>{st.mode=m;if(m=='melodia'&&BPS.fail=='rede')BPS.fail=false;modoUI();try{localStorage.setItem('partitura.mode',m)}catch(e){}$('msg').textContent=m=='cifra'&&st.ins=='voz'?'A voz sozinha não tem acordes: para escrever um, toque no tempo onde ele entra.':'';render();melodiaIA()};
for(const[c,m]of[['mC','mM']]){$(c).addEventListener('click',()=>setMode('cifra'));$(m).addEventListener('click',()=>{if(cordas())setTab(false);setMode('melodia')})}
modoUI();
$('tD').addEventListener('click',()=>{st.tr--;render()});$('tU').addEventListener('click',()=>{st.tr++;render()});
// Refazer a análise apaga as correções manuais: pergunta antes
const keepEdits=()=>{if(!st.edits&&!st.nedits&&!st.ntSalvo)return true;if(!confirm('Refazer a análise apaga as correções que você fez (acordes e notas). Continuar?'))return false;st.ntSalvo=null;return true};
const re=f=>{if(!st.F||!keepEdits())return;f();stop();analyse();gvMeta()};
$('bH').addEventListener('click',()=>re(()=>{st.lagMul*=2}));$('bD').addEventListener('click',()=>re(()=>{st.lagMul/=2}));
const setM=n=>{if(st.bpb==n)return;const ap=()=>{st.bpb=n;$('m4').setAttribute('aria-pressed',n==4);$('m3').setAttribute('aria-pressed',n==3)};if(!st.F)ap();else re(ap)};
$('m4').addEventListener('click',()=>setM(4));$('m3').addEventListener('click',()=>setM(3));
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(cifraTxt());$('msg').textContent='Cifra copiada.'}catch(e){$('msg').textContent=cifraTxt()}});
const ro=new ResizeObserver(()=>render());ro.observe($('score'));
document.fonts&&document.fonts.ready.then(render);
// Troca de instrumento: refaz a demo, ou reanalisa a gravação atual com o novo perfil. A escolha fica salva no aparelho.
function setIns(k){if(!okIns(k)||(st.buf&&!st.demo&&k!=st.ins&&!keepEdits()))return;st.ins=k;if(teclado(k))st.lastKb=k;try{localStorage.setItem('partitura.ins',k)}catch(e){}
 const kbd=teclado(k);document.documentElement.dataset.ins=kbd?'kbd':k=='voz'||k=='baixo'?k:k=='guitarra'?'gui':'vio';$('iG').setAttribute('aria-pressed',k=='guitarra');$('iV').setAttribute('aria-pressed',k=='violao');$('iT').setAttribute('aria-pressed',kbd);$('iVz').setAttribute('aria-pressed',k=='voz');$('iBx').setAttribute('aria-pressed',k=='baixo');timUI();modoUI();
 // Voz e Baixo: uma nota por vez, o que interessa é escrever as notas (a Cifra continua a um toque)
 if(!kbd&&!cordas(k)&&st.mode!='melodia'){st.mode='melodia';modoUI();try{localStorage.setItem('partitura.mode','melodia')}catch(e){}}
 document.querySelectorAll('#tim button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t==k));
 if(!st.buf)return;if(st.demo){showDemo();return}
 stop();setSub(st.pre);$('msg').textContent='Analisando…';setTimeout(()=>{st.F=frames(st.buf);analyse();gvMeta();$('msg').textContent='Pronto. Reanalisado como '+prof().n+'.'},30)}
// Timbre (visual Ouvido Fino, 06/12/2026): a escolha do timbre fica recolhida. Tocar no Teclado já escolhido abre e fecha;
// escolher um timbre fecha. Embaixo da palavra Teclado aparece o timbre atual ("timbre auto" no Automático).
const TIM={a:false},TIMN={auto:'timbre auto',piano:'piano',orgao:'órgão',strings:'strings',pad:'pad'};
function timUI(){const kbd=teclado(st.ins);$('tim').hidden=!kbd||!TIM.a;$('iT').setAttribute('aria-expanded',kbd&&TIM.a);$('iTs').textContent=TIMN[kbd?st.ins:st.lastKb]||TIMN.auto;insUI()}
// Botão do instrumento ao lado do Gravar (22/12/2026): o ícone e o nome do escolhido; no teclado, o timbre embaixo.
// O ícone é o do instrumento escolhido, pelo CSS (:root[data-ins]); aqui só os textos.
const INSN={iT:'Teclado',iV:'Violão',iG:'Guitarra',iVz:'Voz',iBx:'Baixo'};
function insUI(){const k=teclado(st.ins)?'iT':st.ins=='violao'?'iV':st.ins=='guitarra'?'iG':st.ins=='voz'?'iVz':'iBx',t=k=='iT'?$('iTs').textContent:'';
 $('insN').textContent=INSN[k];$('insS').textContent=t;$('insS').hidden=!t;$('insB').setAttribute('aria-label','Instrumento: '+INSN[k]+(t?', '+t:''))}
$('iV').addEventListener('click',()=>setIns('violao'));$('iG').addEventListener('click',()=>setIns('guitarra'));$('iVz').addEventListener('click',()=>setIns('voz'));$('iBx').addEventListener('click',()=>setIns('baixo'));
$('iT').addEventListener('click',()=>{if(teclado(st.ins)){TIM.a=!TIM.a;timUI()}else setIns(st.lastKb)});
document.querySelectorAll('#tim button').forEach(b=>b.addEventListener('click',()=>{TIM.a=false;setIns(b.dataset.t);timUI()}));
// Folhas que sobem de baixo (22/12/2026, Partitura mais limpa): instrumento, Ajustes, Praticar, Levar a música e Mais.
// <dialog> com showModal: o foco fica dentro, Esc fecha, e tocar fora (no fundo) fecha. data-sai = o botão faz a ação e a
// folha fecha ANTES dela (fase de captura): Imprimir não sai com a folha aberta e janelas como Gravações e Tom para a minha
// voz não abrem por cima dela. data-fecha = só fecha.
const FOLHAS={insB:'insD',ajB:'ajD',prB:'prD',levB:'levD',maisB:'maisD',stBat:'batD'};
for(const[b,d]of Object.entries(FOLHAS)){const D=$(d);$(b).addEventListener('click',()=>{if(!D.open)D.showModal()});
 D.addEventListener('click',e=>{const x=e.target.closest&&e.target.closest('[data-sai]');if(x&&!x.disabled)D.close()},true);
 D.addEventListener('click',e=>{if(e.target===D||(e.target.closest&&e.target.closest('[data-fecha]')))D.close()})}
$('prOuvir').addEventListener('click',()=>{if(!st.src)$('play').click()});
// Praticar: o botão mostra o que está ligado (70%, ↻ trecho), para nada ficar escondido
function prUI(){const v=st.vel!==1?Math.round(st.vel*100)+'%':'',r=st.rep&&st.rep.on?'trecho':'';const e=[v,r].filter(Boolean).join(' · ');
 $('prE').textContent=e;$('prE').hidden=!e;$('prOuvir').textContent='▶︎ Ouvir'+(v?' a '+v:'')+(r?', repetindo o trecho':'')}
// Dica de como corrigir a folha: aparece sozinha até a pessoa tocar em Entendi; depois fica no "?" ao lado de Cifra/Melodia
const DICA='partitura.dica';
function dicaUI(on){$('dica').hidden=!on;$('dicaB').setAttribute('aria-expanded',on)}
{let vista=false;try{vista=localStorage.getItem(DICA)==='1'}catch(e){}dicaUI(!vista)}
$('dicaOk').addEventListener('click',()=>{dicaUI(false);try{localStorage.setItem(DICA,'1')}catch(e){}$('dicaB').focus()});
$('dicaB').addEventListener('click',()=>dicaUI($('dica').hidden));
$('nvTopo').addEventListener('click',()=>$('nvBtn').click()); // o sininho do topo abre as mesmas Novidades da aba Sobre
if(teclado(st.ins))st.lastKb=st.ins;

// ---- Correção de acorde: toque num tempo da folha, escolha nota e tipo, ouça e aplique.
// PK.r é a nota como aparece na tela (já transposta); ao salvar, desconta a transposição.
let PK={b:0,p:0,r:0,q:0,bx:null,src:null};
function openPick(b,p){const A=st.A;if(!A||!A.bars[b])return;const fl=flatKey(A.key);
 let cur=null;for(let i=b;i>=0&&!cur;i--){const cs=A.bars[i].ch.filter(c=>i<b||c.pos<=p);if(cs.length)cur=cs[cs.length-1]}
 const t=cur&&cur.t;PK.b=b;PK.p=p;PK.r=t?(t.r+st.tr+120)%12:0;PK.q=t?t.qi:0;PK.bx=t&&t.bx!=null?(t.bx+st.tr+120)%12:null;
 $('pkB').innerHTML='<option value="">na tônica</option>'+(fl?FL:SH).map((n,i)=>`<option value="${i}">${n}</option>`).join(''); // nomes fixos
 $('pkT').textContent=`Compasso ${b+1} · tempo ${p+1}`;
 $('pkR').innerHTML=(fl?FL:SH).map((n,i)=>`<button type="button" data-r="${i}">${n}</button>`).join(''); // só nomes fixos da lista, nada vindo do usuário
 pkSync();$('pk').returnValue='';$('pk').showModal()}
function pkSync(){const fl=flatKey(st.A.key);document.querySelectorAll('#pkR button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.r==PK.r));
 document.querySelectorAll('#pkQ button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.q==PK.q));const N=fl?FL:SH;if(PK.bx===PK.r)PK.bx=null;$('pkB').value=PK.bx==null?'':String(PK.bx);const nome=N[PK.r]+Q[PK.q].s+(PK.bx==null?'':'/'+N[PK.bx]);$('pkN').textContent=nome;$('pkN').classList.toggle('lg',nome.length>5)}

function applyPick(v){const bar=st.A.bars[PK.b];if(!bar)return;const i=bar.ch.findIndex(c=>c.pos==PK.p);
 if(v=='ok'){const c={pos:PK.p,t:{r:((PK.r-st.tr)%12+12)%12,qi:PK.q,...(PK.bx==null?{}:{bx:((PK.bx-st.tr)%12+12)%12})},ed:true};if(i>=0)bar.ch[i]=c;else{bar.ch.push(c);bar.ch.sort((a,b)=>a.pos-b.pos)}}
 else{if(i>=0)bar.ch.splice(i,1);if(PK.p==0)bar.ch.unshift({pos:0,t:null,ed:true})}
 st.edits++;render();gvMeta();$('msg').textContent='Acorde corrigido. Os corrigidos ficam coloridos; "Copiar cifra" já leva a correção.'}
$('pkR').addEventListener('click',e=>{const x=e.target.closest('button[data-r]');if(x){PK.r=+x.dataset.r;pkSync();hearChord()}});
$('pkQ').addEventListener('click',e=>{const x=e.target.closest('button[data-q]');if(x){PK.q=+x.dataset.q;pkSync();hearChord()}});
$('pkHear').addEventListener('click',hearChord);
$('pkB').addEventListener('change',()=>{const v=$('pkB').value;PK.bx=v===''?null:+v;pkSync();hearChord()});
$('pk').addEventListener('close',()=>{const v=$('pk').returnValue;if(v=='ok'||v=='del')applyPick(v)});
const hitOf=e=>e.target.closest&&e.target.closest('.hit, .nhit, .ehit');
const abreHit=h=>h.classList.contains('nhit')?openNota(+h.dataset.b,+h.dataset.n):openPick(+h.dataset.b,+h.dataset.p);
$('score').addEventListener('click',e=>{const h=hitOf(e);if(!h)return;if(h.classList.contains('ehit'))novaNota(h,e);else abreHit(h)});
$('score').addEventListener('keydown',e=>{const h=hitOf(e);if(h&&!h.classList.contains('ehit')&&(e.key=='Enter'||e.key==' ')){e.preventDefault();abreHit(h)}});

// ---- Correção de nota da Melodia (05/12/2026, ideia 4 da lista; o tio: a IA às vezes erra uma nota). Toque na nota:
// sobe/desce ½ tom ou oitava, ouve e aplica, ou apaga. Num acorde, escolhe antes qual nota dele. NK.ms em altura real.
// 14/12/2026: também a duração (NK.dur) e nota nova (NK.novo = {pos, sf}: tocar num espaço vazio da pauta; só entra ao Aplicar).
const NK={b:0,n:0,h:0,ms:[],m0:[],dur:1,d0:1,pos:0,pa:0,novo:null,cd:{},cd0:'',au:[]};
const SOLF=['Dó','Dó♯','Ré','Ré♯','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Lá♯','Si'],SOLB=['Dó','Ré♭','Ré','Mi♭','Mi','Fá','Sol♭','Sol','Lá♭','Lá','Si♭','Si'];
function openNota(b,n){const nt=st.A&&st.A.bars[b]&&st.A.bars[b].notes[n];if(!nt)return;
 if(BPS.busy){$('msg').textContent='Espere o leitor de notas terminar para corrigir.';return}
 NK.b=b;NK.n=n;NK.ms=[...(nt.ms||[nt.m])];NK.m0=[...NK.ms];NK.h=NK.ms.length-1;NK.dur=NK.d0=nt.dur;NK.pos=nt.pos;NK.pa=pautaDe(nt,melGrand());NK.novo=null;NK.cd={...nt.cd};NK.cd0=JSON.stringify(NK.cd);NK.au=temTab()?tabNota(b,n):[];
 $('nkT').textContent=`Compasso ${b+1} · tempo ${Math.floor(nt.pos)+1}${nt.pos%1?' e meio':''}`;nkSync();$('nk').returnValue='';$('nk').showModal()}
// Nota nova: o tempo vem da posição do toque (meio em meio tempo) e a altura da linha ou espaço tocado (nota natural, como
// escrita; ½ tom na janela). Se já começa uma nota ali naquela pauta, abre ela.
function novaNota(h,e){const b=+h.dataset.b,bar=st.A&&st.A.bars[b];if(!bar)return;
 if(BPS.busy){$('msg').textContent='Espere o leitor de notas terminar para acrescentar notas.';return}
 const sv=h.ownerSVGElement,ct=sv&&sv.getScreenCTM&&sv.getScreenCTM();if(!ct)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(ct.inverse());
 const pos=Math.max(0,Math.min(st.bpb-.5,Math.round((p.x-+h.dataset.x)/+h.dataset.st*2)/2)),pa=+h.dataset.s,gr=melGrand();
 const j=bar.notes.findIndex(o=>o.pos==pos&&pautaDe(o,gr)==pa);if(j>=0){openNota(b,j);return}
 const k=Math.round(+h.dataset.bs+(+h.dataset.y-p.y)*2/8),oc=Math.floor(k/7),w=(oc+1)*12+[0,2,4,5,7,9,11][((k%7)+7)%7];
 const m=Math.max(21,Math.min(108,w-st.tr-trEsc()));
 NK.b=b;NK.n=-1;NK.ms=[m];NK.m0=[];NK.h=0;NK.pos=pos;NK.pa=pa;NK.novo={pos,sf:gr?pa:undefined};NK.dur=NK.d0=0;NK.cd={};NK.cd0='{}';NK.au=[];
 const lim=nkLim();NK.dur=Math.max(...FIGS.filter(f=>f<=Math.min(1,lim)));
 $('nkT').textContent=`Nova nota · compasso ${b+1} · tempo ${Math.floor(pos)+1}${pos%1?' e meio':''}`;nkSync();$('nk').returnValue='';$('nk').showModal();tocaMs([m+st.tr])}
// Até onde a nota pode durar: a próxima nota da mesma pauta, ou o fim do compasso
function nkLim(){const bar=st.A.bars[NK.b],gr=melGrand();let l=st.bpb;for(const o of bar.notes)if(o.pos>NK.pos&&pautaDe(o,gr)==NK.pa)l=Math.min(l,o.pos);return l-NK.pos}
function nkSync(){const fl=flatKey(st.A.key),m=NK.ms[NK.h],w=m+st.tr+trEsc(),ac=NK.ms.length>1;
 $('nkHw').hidden=!ac;$('nkH').innerHTML=ac?NK.ms.map((x,i)=>`<button type="button" data-h="${i}" aria-pressed="${i==NK.h}">${nomeNota(x,fl)}</button>`).join(''):''; // só nomes fixos
 $('nkN').textContent=nomeNota(m,fl);$('nkS').textContent=(fl?SOLB:SOLF)[((w%12)+12)%12];
 $('nkDel').textContent=ac?'Apagar esta nota':'Apagar nota';$('nkDel').hidden=!!NK.novo&&!ac;
 const lim=nkLim();document.querySelectorAll('#nkD button').forEach(x=>{const f=+x.dataset.f;x.disabled=f>lim+1e-9;x.setAttribute('aria-pressed',f==NK.dur)});
 $('nkAdd').disabled=NK.ms.length>=6;nkCorda(m);
 document.querySelectorAll('#nkP button').forEach(x=>{const v=m+ +x.dataset.d;x.disabled=v<21||v>108})}
// Em qual corda tocar (só com a tablatura na tela): "Automática" ou uma das cordas em que a nota existe. NK.cd = {altura: corda}
function nkCorda(m){const w=$('nkCw');w.hidden=!temTab();if(w.hidden)return;const so=NK.cd[m],au=so==null?NK.au.find(t=>t.m==m):null;let h=`<button type="button" data-c="" aria-pressed="${so==null}">Automática${au?` <small>${6-au.c}ª corda, casa ${au.f}</small>`:''}</button>`;
 for(let c=5;c>=0;c--){const f=naCorda(m+st.tr,c);if(f>=0)h+=`<button type="button" data-c="${c}" aria-pressed="${so===c}">${6-c}ª corda <small>${f?'casa '+f:'solta'}</small></button>`}
 $('nkC').innerHTML=h} // só números
$('nkC').addEventListener('click',e=>{const x=e.target.closest('button[data-c]');if(!x)return;const m=NK.ms[NK.h],c=x.dataset.c;if(c==='')delete NK.cd[m];else NK.cd[m]=+c;nkSync()});
const nkOuve=()=>tocaMs(NK.ms.map(m=>m+st.tr));
$('nkH').addEventListener('click',e=>{const x=e.target.closest('button[data-h]');if(x){NK.h=+x.dataset.h;nkSync();tocaMs([NK.ms[NK.h]+st.tr])}});
$('nkP').addEventListener('click',e=>{const x=e.target.closest('button[data-d]');if(!x||x.disabled)return;NK.ms[NK.h]+=+x.dataset.d;nkSync();nkOuve()});
$('nkHear').addEventListener('click',nkOuve);
$('nkD').addEventListener('click',e=>{const x=e.target.closest('button[data-f]');if(!x||x.disabled)return;NK.dur=+x.dataset.f;nkSync()});
// Nota junto: uma terça maior acima da mais aguda (ou abaixo da mais grave, se não couber); depois é só subir/descer
$('nkAdd').addEventListener('click',()=>{const hi=Math.max(...NK.ms),lo=Math.min(...NK.ms),m=hi+4<=108?hi+4:lo-3;if(m<21||NK.ms.includes(m))return;NK.ms.push(m);NK.h=NK.ms.length-1;nkSync();nkOuve()});
$('nk').addEventListener('close',()=>{const v=$('nk').returnValue,bar=st.A&&st.A.bars[NK.b],nt=bar&&(NK.novo?{}:bar.notes[NK.n]);if(!nt||(v!='ok'&&v!='del'))return;
 for(const k of Object.keys(NK.cd))if(!NK.ms.includes(+k))delete NK.cd[k]; // mudou a altura: a corda escolhida não vale mais
 const soCd=v=='ok'&&!NK.novo&&NK.ms.join()==NK.m0.join()&&NK.dur==NK.d0;if(soCd&&JSON.stringify(NK.cd)==NK.cd0)return;
 if(v=='del')NK.ms.splice(NK.h,1);
 const cd=Object.keys(NK.cd).length?{...NK.cd}:undefined,ms=[...new Set(NK.ms)].sort((a,c)=>a-c);
 if(NK.novo){if(!ms.length)return;bar.notes.push({pos:NK.novo.pos,dur:NK.dur,m:ms[ms.length-1],ms,ed:true,...(cd?{cd}:{}),...(NK.novo.sf!==undefined?{sf:NK.novo.sf}:{})});bar.notes.sort((a,c)=>a.pos-c.pos)}
 else if(!ms.length)bar.notes.splice(NK.n,1);else{Object.assign(nt,{ms,m:ms[ms.length-1],dur:NK.dur});if(!soCd)nt.ed=true;if(cd)nt.cd=cd;else delete nt.cd}
 st.nedits++;st.ntSalvo={nt:st.A.bars.map(b=>b.notes.map(o=>({...o,ms:[...(o.ms||[o.m])]}))),n:st.nedits};render();gvMeta();
 $('msg').textContent=v=='del'?'Nota apagada.':soCd?'Corda trocada na tablatura. A escolha fica guardada com a gravação.':NK.novo?'Nota acrescentada. Ela fica colorida e guardada com a gravação.':'Nota corrigida. As corrigidas ficam coloridas e ficam guardadas com a gravação.'});

// ---- Imprimir / PDF: a folha é redesenhada na largura do papel A4 e volta ao normal depois
$('print').addEventListener('click',()=>window.print());
addEventListener('beforeprint',()=>{st.printW=700;render()});addEventListener('afterprint',()=>{st.printW=0;render()});

// ---- Modo offline: o service worker guarda o app no aparelho (só funciona em HTTPS ou localhost)
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});

if(location.hostname=='127.0.0.1')window.__P={st,RF,get R(){return R},showDemo,run,analyse,setMode,setIns,kb,pluck,forma,BPS,setSeed,LP,lpOnset,notch,lpCalT,CT,gvNovo,gvList,lpExporta,latConta,clickAt,BAT,RIT,VOZ,passo,tunLe,VZ,vzLe,faixaMel};
// ---- Abas (29/11/2026). Gravar · Folha · Treino · Sobre. A aba atual fica no sessionStorage: sobrevive quando o Android
// recarrega a aba do navegador, mas não vaza para outras abas nem fica guardada depois de fechar.
const ABAS=['menu','folha','treino','ouvido','sobre']; // folha = "Partitura" (gravar + folha), treino = "Estúdio", ouvido = treino de ouvido
const ssGet=k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},ssSet=(k,v)=>{try{sessionStorage.setItem(k,v)}catch(e){}};
// ---- Menu de entrada (23/12/2026, maquete aprovada pelo tio): o app abre nos cartões; dentro de uma parte, o topo mostra
// "‹ Menu" e o nome dela. Voltar do Android: entrar numa parte põe {m:1} no histórico do navegador; o treino de ouvido põe
// {m:1,ou:1} por cima (ouvido.js). Voltar até um estado sem m = menu. O "‹ Menu" da tela volta o histórico junto
// (go(-1) ou go(-2)); MN.hb marca esse go nosso a caminho (é assíncrono), para o popstate dele não fazer nada.
const MN={hb:false},mnHs=()=>{try{return globalThis.history}catch(e){return null}};
const MN_T={folha:'Tirar partitura',treino:'Estúdio',ouvido:'Treino de ouvido',sobre:'Sobre'};
function mnHist(n){const h=mnHs();if(!h?.pushState)return;const s=h.state;
 if(n=='menu'){const d=s?.ou?2:s?.m?1:0;if(d){MN.hb=true;h.go(-d)}}else if(!s?.m)h.pushState({m:1},'')}
globalThis.addEventListener?.('popstate',()=>{if(MN.hb){MN.hb=false;return}if(!mnHs()?.state?.m&&st.aba!='menu')aba('menu',false,true)});
// Cartão do treino: dias seguidos, treino do dia e o último aproveitamento (ouResumo, só números e textos fixos)
function mnUI(){const r=ouResumo(),s=$('mnSt');if(!s)return;s.replaceChildren(...r.st.map(t=>{const e=document.createElement('span');e.textContent=t;return e}));s.hidden=!r.st.length;$('mnGo').textContent=r.go}
function aba(n,foco,semHist){if(!ABAS.includes(n))n='folha';let mudou=false;if(n!=PV.aba)pvStop();if(n!='treino')batPara(); // a bateria fica no Estúdio, como o metrônomo de lá
 if(n!='ouvido')ouPara(); // o microfone do treino de ouvido não fica ligado fora da aba
 if(st.aba=='ouvido'&&n!='ouvido'){if(n=='menu'&&!semHist)ouSaiMenu();else ouTela('ini')} // a tela de treinar fecha junto
 if(!semHist&&n!=st.aba)mnHist(n);
 document.querySelectorAll('[role=tab]').forEach(t=>{const on=t.dataset.aba==n,p=$(t.getAttribute('aria-controls'));t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;
  if(p.hidden==on){p.hidden=!on;mudou=true}if(on&&foco)t.focus()});
 const m=$('pMenu');if(m&&m.hidden!=(n!='menu')){m.hidden=n!='menu';mudou=true}if(n=='menu')mnUI();if($('mnT'))$('mnT').textContent=MN_T[n]||'';
 st.aba=n;if(document.body)document.body.dataset.aba=n;ssSet('partitura.aba',n);if(mudou&&typeof scrollTo=='function'&&scrollY>0)scrollTo({top:0});if(n=='folha'&&st.wrP)escreve()}
// Teclado: setas trocam de aba (padrão de abas do WAI-ARIA)
// Trocar de aba com o dedo apaga a mensagem antiga do topo (ela falava da aba anterior); gravando ou lendo as notas, ela
// é o progresso e fica. Quando é o app que troca de aba (ao parar a gravação, por exemplo), a mensagem também fica.
const abaMao=n=>{if(n!=st.aba&&!R.on&&!BPS.busy)$('msg').textContent='';aba(n)};
document.querySelectorAll('[role=tab]').forEach((t,i,L)=>{t.addEventListener('click',()=>abaMao(t.dataset.aba));
 t.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key],j=e.key=='Home'?0:e.key=='End'?L.length-1:d?(i+d+L.length)%L.length:-1;if(j<0)return;e.preventDefault();if(L[j].dataset.aba!=st.aba&&!R.on&&!BPS.busy)$('msg').textContent='';aba(L[j].dataset.aba,true)})});
// Depois de gravar ou abrir um arquivo, desce até a folha (agora fica na mesma aba, embaixo dos controles de gravar)
function vaiFolha(){aba('folha');const s=document.querySelector('#pFolha .sheet')||$('score');if(s&&s.scrollIntoView)setTimeout(()=>s.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}),60)}
// Cartões do menu e (i) do topo abrem a parte; "‹ Menu" volta. O foco vai para o "‹ Menu" (e, na volta, para o cartão).
document.querySelectorAll('[data-vai]').forEach(b=>b.addEventListener('click',()=>{abaMao(b.dataset.vai);$('mnVt').focus?.({preventScroll:true})}));
$('mnVt').addEventListener('click',()=>{const de=st.aba;abaMao('menu');document.querySelector(`#pMenu [data-vai=${de}]`)?.focus?.({preventScroll:true})});
aba(ssGet('partitura.aba')||'menu');
setIns(st.ins);
// Ao abrir: volta a última gravação guardada (o Android costuma recarregar a aba quando se vai a outro app). Sem nenhuma, a demo.
// Abertura: a última gravação ou a demonstração. É a conta mais pesada do carregamento (~1 s num celular lento), então espera
// a vinheta ficar com o desenho completo (window.vinCalmo, js/vinheta.js): assim a animação não congela no meio.
(window.vinCalmo||Promise.resolve()).then(()=>{if(window.indexedDB)gvList().then(L=>L.length?gvAbrir(L[0].id,true):false).catch(()=>false).then(ok=>{if(!ok&&!st.buf)showDemo()});else showDemo()});
// Estúdio mais limpo (22/12/2026): o Tocar do metrônomo e o da bateria ficam na lista; a linha diz o que está acontecendo.
// A bateria abre a folha #batD (FOLHAS); o Tocar de lá (#bTocar2) é o mesmo da lista. Sem MutationObserver (testes de Node),
// as linhas ficam só sem o texto de estado.
function stUI(){const on=id=>$(id).getAttribute('aria-pressed')=='true',o=$('bRit').selectedOptions&&$('bRit').selectedOptions[0];
 $('stMetS').textContent=on('tOuv')?'Tocando':'Clique no tempo';
 $('stBatS').textContent=(on('bTocar')?'Tocando · ':'')+(o?o.textContent:'')+(on('bVira')?' · com virada':'');
 $('bTocar2').textContent=$('bTocar').textContent;$('bTocar2').setAttribute('aria-pressed',on('bTocar'))}
if(typeof MutationObserver!='undefined'){const mo=new MutationObserver(stUI);for(const id of['tOuv','bTocar','bVira'])mo.observe($(id),{attributes:true,attributeFilter:['aria-pressed']});
 $('bRit').addEventListener('change',stUI);$('bTocar2').addEventListener('click',()=>$('bTocar').click());stUI()}
