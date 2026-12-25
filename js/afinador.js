// Afinador (YIN) no <dialog id="tun">.
import {SH} from './harmonia.js';
import {yin} from './dsp.js';
import {$} from './dom.js';
import {st,cordas} from './estado.js';
import {CORDAS} from './braco.js';
import {pedeMic,R,pvStop} from './gravar.js';

export const TUN={on:false,hist:[]};
export const NOMES_CORDA=['E2','A2','D3','G3','B3','E4'];
// Cordas de referência do instrumento escolhido (06/12/2026). A leitura é cromática para todos; muda só esta linha.
// Baixo: E1 A1 D2 G2. O B0 da 5ª corda (31 Hz) fica de fora: o YIN só lê de 38 Hz para cima (e leria o B1, a oitava).
// Voz e teclado não têm corda: a linha some e fica só a nota.
export const CORDAS_BX=[28,33,38,43],NOMES_BX=['E1','A1','D2','G2'];
export function tunCordas(){const bx=st.ins=='baixo',c=bx?CORDAS_BX:cordas()?CORDAS:null,el=$('tnStr');el.hidden=!c;
 el.setAttribute('aria-label',bx?'Cordas do baixo':st.ins=='guitarra'?'Cordas da guitarra':'Cordas do violão');el.innerHTML=c?c.map((m,i)=>`<span data-m="${m}">${(bx?NOMES_BX:NOMES_CORDA)[i]}</span>`).join(''):''}
tunCordas();
export async function tunOpen(){if(R.on){$('msg').textContent='Pare a gravação antes de abrir o afinador.';return}
 tunCordas();$('tnN').textContent='–';$('tnO').textContent='';$('tnS').textContent='Pedindo o microfone…';$('tnS').className='tst';$('tnNd').style.opacity=0;$('tun').showModal();
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('tnS').textContent='Este navegador não deixa usar o microfone aqui.';return}
 try{TUN.ms=await pedeMic()}catch(e){$('tnS').textContent='Microfone bloqueado. Libere nas permissões do navegador.';return}
 if(!$('tun').open){tunStop();return}
 TUN.ctx=new AudioContext();await TUN.ctx.resume();TUN.an=TUN.ctx.createAnalyser();TUN.an.fftSize=4096;TUN.ctx.createMediaStreamSource(TUN.ms).connect(TUN.an);
 TUN.buf=new Float32Array(TUN.an.fftSize);TUN.on=true;TUN.hist=[];TUN.quiet=0;$('tnS').textContent='Esperando som…';TUN.iv=setInterval(tunTick,90)}
export function tunStop(){TUN.on=false;clearInterval(TUN.iv);if(TUN.ms)TUN.ms.getTracks().forEach(t=>t.stop());TUN.ms=null;if(TUN.ctx)TUN.ctx.close().catch(()=>{});TUN.ctx=null} // desliga o microfone de verdade
export function tunTick(){if(!TUN.on)return;TUN.an.getFloatTimeDomainData(TUN.buf);tunLe(TUN.buf,TUN.ctx.sampleRate)}
export function tunLe(buf,sr){const r=yin(buf,sr); // separada do microfone para o teste dar um buffer pronto
 if(!r||r.conf<.85){if(++TUN.quiet>12){TUN.hist=[];$('tnNd').style.opacity=.25;$('tnS').textContent='Esperando som…';$('tnS').className='tst'}return}
 TUN.quiet=0;const n=69+12*Math.log2(r.f/440);TUN.hist.push(n);if(TUN.hist.length>5)TUN.hist.shift();
 const s=[...TUN.hist].sort((a,b)=>a-b),med=s[s.length>>1];if(Math.abs(n-med)>.5||TUN.hist.filter(v=>Math.abs(v-n)<=.5).length<2)return; // ignora leitura solta (ataque da corda, harmônico). Pede 2 leituras iguais: com uma só no histórico a mediana é ela mesma, e no ataque o YIN às vezes lê uma oitava abaixo (17/12/2026)
 const m=Math.round(med),ct=Math.round((med-m)*100),ok=Math.abs(ct)<=5;
 $('tnN').textContent=SH[(m%12+12)%12];$('tnO').textContent=Math.floor(m/12)-1;
 const nd=$('tnNd');nd.style.opacity=1;nd.style.left=(50+Math.max(-50,Math.min(50,ct)))+'%';nd.classList.toggle('ok',ok);
 $('tnS').textContent=ok?'Afinado ✓':ct<0?`${-ct} cents abaixo: aperte (suba)`:`${ct} cents acima: afrouxe (desça)`;$('tnS').className='tst'+(ok?' ok':'');
 document.querySelectorAll('#tnStr span').forEach(x=>{const d=Math.abs(+x.dataset.m-med);x.className=d<.5?(ok?'ok':'on'):''})}
$('tunBtn').addEventListener('click',()=>{pvStop();tunOpen()});$('tun').addEventListener('close',tunStop);
