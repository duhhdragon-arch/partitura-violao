// Tom para a minha voz (14/12/2026, ideia 15: "igreja: abaixa um tom pra ela"). Janela #vz, aberta pelo painel Mais.
// 1) Medir a extensão: quem canta vai do grave ao agudo confortável; o YIN (o mesmo do afinador) lê a nota e só conta a que
//    ficou firme por ~0,3 s (6 leituras a menos de meio semitom da mediana), para um ataque ou um harmônico não esticar a
//    extensão. Dá para acertar à mão (−/+). Guardada só neste aparelho: localStorage partitura.voz = {lo, hi} (MIDI).
// 2) Sugerir: a faixa da melodia da folha (notas lidas pela IA, pauta de cima) entra no tomVoz (harmonia.js) e o botão
//    "Usar" põe a transposição (st.tr), a mesma do −½/+½. Sem as notas, oferece abrir a Melodia e espera elas chegarem.
import {SH,flatKey,nm,tomVoz} from './harmonia.js';
import {yin} from './dsp.js';
import {$} from './dom.js';
import {st,BPS} from './estado.js';
import {pedeMic,R,pvStop} from './gravar.js';
import {render} from './pauta.js';
import {setMode} from './app.js';

const SOL=['Dó','Dó♯','Ré','Ré♯','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Lá♯','Si'];
export const vzNome=m=>SOL[(m%12+12)%12]+(Math.floor(m/12)-1);
const VZ_MIN=28,VZ_MAX=96; // E1 a C7: fora disso não é voz (ou é leitura errada)
export const VZ={lo:null,hi:null,on:false,h:[],iv:0,ag:0};
export function vzValida(o){if(!o||typeof o!='object')return null;const lo=o.lo,hi=o.hi;
 return Number.isInteger(lo)&&Number.isInteger(hi)&&lo>=VZ_MIN&&hi<=VZ_MAX&&hi-lo>=4?{lo,hi}:null}
try{const v=vzValida(JSON.parse(localStorage.getItem('partitura.voz')));if(v)Object.assign(VZ,v)}catch(e){}
const salva=()=>{try{localStorage.setItem('partitura.voz',JSON.stringify({lo:VZ.lo,hi:VZ.hi}))}catch(e){}};

// Faixa da melodia como está no tom original (altura real, sem st.tr): a pauta de cima (no teclado, a mão direita; a nota
// de cima de cada acorde). Tira 3% de cada ponta (pelo tempo que soa) quando há muitas notas: uma nota lida errada sozinha
// não muda a sugestão.
export function faixaMel(A){const L=[];for(const b of A?A.bars:[])for(const n of b.notes)if(n.sf!==1)L.push([n.m,n.dur]);
 if(!L.length)return null;L.sort((a,b)=>a[0]-b[0]);if(L.length<12)return[L[0][0],L[L.length-1][0]];
 const tot=L.reduce((s,x)=>s+x[1],0);let a=0,lo=L[0][0],hi=L[L.length-1][0];
 for(const x of L){a+=x[1];if(a>=tot*.03){lo=x[0];break}}a=0;for(let i=L.length-1;i>=0;i--){a+=L[i][1];if(a>=tot*.03){hi=L[i][0];break}}return[lo,hi]}
const tomCom=k=>{const A=st.A,o=st.tr;st.tr=k;const s=nm(A.key.r,flatKey(A.key))+(A.key.mi?' menor':' maior');st.tr=o;return s};

function ui(){const ok=VZ.lo!=null;$('vzLo').textContent=ok?vzNome(VZ.lo):'–';$('vzHi').textContent=ok?vzNome(VZ.hi):'–';
 for(const id of['vzLoD','vzLoU','vzHiD','vzHiU'])$(id).disabled=!ok||VZ.on;
 $('vzMic').textContent=VZ.on?'Pronto':ok?'Medir de novo':'Medir cantando';$('vzMic').setAttribute('aria-pressed',VZ.on);$('vzNb').hidden=!VZ.on;sugere()}
// A sugestão (ou o que falta para ela)
function sugere(){const box=$('vzR'),usa=$('vzUsa'),ler=$('vzLer');usa.hidden=true;ler.hidden=true;clearInterval(VZ.ag);
 if(VZ.on){box.textContent='Cante devagar, do grave ao agudo. Toque em Pronto quando terminar.';return}
 if(VZ.lo==null){box.textContent='Primeiro, meça a sua voz.';return}
 const A=st.A,mel=faixaMel(A);
 if(!mel){const lendo=BPS.busy||st.mode=='melodia'&&!st.BP&&!BPS.fail;
  box.textContent=!A?'Ainda não há música na folha.':lendo?'Lendo as notas da melodia…':'Para sugerir o tom, o app precisa das notas da melodia.';
  ler.hidden=!A||lendo;if(lendo)VZ.ag=setInterval(()=>{if(!BPS.busy&&(st.BP||BPS.fail))sugere()},500);return}
 const r=tomVoz(mel,[VZ.lo,VZ.hi]),k=r.k,mud=k!==st.tr;
 const t=`A melodia vai de ${vzNome(mel[0]+st.tr)} a ${vzNome(mel[1]+st.tr)} no tom de agora (${tomCom(st.tr)}).`;
 const oit=r.oit<0?' Cantando uma oitava abaixo do que está escrito.':r.oit>0?' Cantando uma oitava acima do que está escrito.':'';
 const mt=n=>{const t=n>>1,h=n%2;return t?t+(t>1?' tons':' tom')+(h?' e meio':''):'meio tom'},dk=k?mt(Math.abs(k))+(k>0?' acima':' abaixo')+' do original':'o tom original';
 const s=r.fora?` A melodia é mais larga que a sua voz: o melhor é ${tomCom(k)} (${dk}), ficando ${mt(r.fora)} de fora.`
  :` Na sua voz, o melhor é ${tomCom(k)} (${dk}): de ${vzNome(r.lo)} a ${vzNome(r.hi)}.`;
 box.textContent=t+s+oit+(mud?'':' É o tom que já está na folha.');
 usa.hidden=!mud;usa.textContent=`Usar ${tomCom(k)}`;usa.dataset.k=k}

// Medir
async function liga(){if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('vzS').textContent='Este navegador não deixa usar o microfone aqui.';return}
 $('vzS').textContent='Pedindo o microfone…';
 try{VZ.ms=await pedeMic()}catch(e){$('vzS').textContent='Microfone bloqueado. Libere nas permissões do navegador.';return}
 if(!$('vz').open){para(false);return}
 VZ.ctx=new AudioContext();await VZ.ctx.resume();VZ.an=VZ.ctx.createAnalyser();VZ.an.fftSize=4096;VZ.ctx.createMediaStreamSource(VZ.ms).connect(VZ.an);
 VZ.buf=new Float32Array(VZ.an.fftSize);VZ.on=true;VZ.h=[];VZ.m={lo:null,hi:null};$('vzS').textContent='Cante…';$('vzN').textContent='–';
 VZ.iv=setInterval(()=>{VZ.an.getFloatTimeDomainData(VZ.buf);vzLe(VZ.buf,VZ.ctx.sampleRate)},50);ui()}
// Uma leitura (separada do microfone para o teste dar um buffer pronto)
export function vzLe(buf,sr){const r=yin(buf,sr);if(!r||r.conf<.85||r.f<60){VZ.h=[];return}
 const n=69+12*Math.log2(r.f/440);VZ.h.push(n);if(VZ.h.length>6)VZ.h.shift();if(VZ.h.length<6)return;
 const s=[...VZ.h].sort((a,b)=>a-b),med=(s[2]+s[3])/2;if(s[5]-s[0]>1.2)return; // ainda deslizando: espera firmar
 const m=Math.round(med);if(m<VZ_MIN||m>VZ_MAX)return;$('vzN').textContent=vzNome(m);
 const M=VZ.m;M.lo=M.lo==null?m:Math.min(M.lo,m);M.hi=M.hi==null?m:Math.max(M.hi,m);$('vzS').textContent=`Até agora: ${vzNome(M.lo)} a ${vzNome(M.hi)}`}
// Parar: guarda o medido se tiver pelo menos uma terça maior de extensão (menos que isso foi uma nota só, não a voz)
function para(guarda){const M=VZ.m;clearInterval(VZ.iv);VZ.on=false;if(VZ.ms)VZ.ms.getTracks().forEach(t=>t.stop());VZ.ms=null;if(VZ.ctx)VZ.ctx.close().catch(()=>{});VZ.ctx=null;
 if(guarda&&M){if(M.lo!=null&&M.hi-M.lo>=4){VZ.lo=M.lo;VZ.hi=M.hi;salva();$('vzS').textContent=`Sua voz: ${vzNome(VZ.lo)} a ${vzNome(VZ.hi)}. Guardado neste aparelho.`}
  else $('vzS').textContent='Mediu pouco. Cante do mais grave ao mais agudo que sai confortável, devagar.'}
 VZ.m=null;if($('vz').open)ui()}

$('vzBtn').addEventListener('click',()=>{if(R.on){$('msg').textContent='Pare a gravação antes.';return}pvStop();
 $('vzS').textContent=VZ.lo!=null?`Sua voz: ${vzNome(VZ.lo)} a ${vzNome(VZ.hi)}.`:'';$('vzN').textContent='–';$('vz').showModal();ui()});
$('vzMic').addEventListener('click',()=>VZ.on?para(true):liga());
$('vz').addEventListener('close',()=>{if(VZ.on||VZ.ms)para(true);clearInterval(VZ.ag)});
document.addEventListener?.('visibilitychange',()=>{if(document.hidden&&VZ.on)para(true)});
// Acerto à mão: grave e agudo um semitom para cada lado, sempre com pelo menos uma terça maior entre eles
for(const[id,c,d]of[['vzLoD','lo',-1],['vzLoU','lo',1],['vzHiD','hi',-1],['vzHiU','hi',1]])$(id).addEventListener('click',()=>{if(VZ.lo==null)return;
 const v=VZ[c]+d;if(v<VZ_MIN||v>VZ_MAX||(c=='lo'?VZ.hi-v:v-VZ.lo)<4)return;VZ[c]=v;salva();$('vzS').textContent=`Sua voz: ${vzNome(VZ.lo)} a ${vzNome(VZ.hi)}.`;ui()});
$('vzUsa').addEventListener('click',()=>{const k=+$('vzUsa').dataset.k;if(!Number.isInteger(k)||Math.abs(k)>6)return;st.tr=k;render();
 $('msg').textContent=`Folha em ${tomCom(k)}, para a sua voz.`;sugere()});
$('vzLer').addEventListener('click',()=>{setMode('melodia');sugere()});
