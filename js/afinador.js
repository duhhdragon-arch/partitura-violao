// Afinador (YIN) no <dialog id="tun">.
import {SH} from './harmonia.js';
import {yin} from './dsp.js';
import {$} from './dom.js';
import {CORDAS} from './pauta.js';
import {pedeMic,R,pvStop} from './gravar.js';

export const TUN={on:false,hist:[]};
export const NOMES_CORDA=['E2','A2','D3','G3','B3','E4'];
$('tnStr').innerHTML=CORDAS.map((m,i)=>`<span data-m="${m}">${NOMES_CORDA[i]}</span>`).join('');
export async function tunOpen(){if(R.on){$('msg').textContent='Pare a gravação antes de abrir o afinador.';return}
 $('tnN').textContent='–';$('tnO').textContent='';$('tnS').textContent='Pedindo o microfone…';$('tnS').className='tst';$('tnNd').style.opacity=0;$('tun').showModal();
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('tnS').textContent='Este navegador não deixa usar o microfone aqui.';return}
 try{TUN.ms=await pedeMic()}catch(e){$('tnS').textContent='Microfone bloqueado. Libere nas permissões do navegador.';return}
 if(!$('tun').open){tunStop();return}
 TUN.ctx=new AudioContext();await TUN.ctx.resume();TUN.an=TUN.ctx.createAnalyser();TUN.an.fftSize=4096;TUN.ctx.createMediaStreamSource(TUN.ms).connect(TUN.an);
 TUN.buf=new Float32Array(TUN.an.fftSize);TUN.on=true;TUN.hist=[];TUN.quiet=0;$('tnS').textContent='Esperando som…';TUN.iv=setInterval(tunTick,90)}
export function tunStop(){TUN.on=false;clearInterval(TUN.iv);if(TUN.ms)TUN.ms.getTracks().forEach(t=>t.stop());TUN.ms=null;if(TUN.ctx)TUN.ctx.close().catch(()=>{});TUN.ctx=null} // desliga o microfone de verdade
export function tunTick(){if(!TUN.on)return;TUN.an.getFloatTimeDomainData(TUN.buf);const r=yin(TUN.buf,TUN.ctx.sampleRate);
 if(!r||r.conf<.85){if(++TUN.quiet>12){TUN.hist=[];$('tnNd').style.opacity=.25;$('tnS').textContent='Esperando som…';$('tnS').className='tst'}return}
 TUN.quiet=0;const n=69+12*Math.log2(r.f/440);TUN.hist.push(n);if(TUN.hist.length>5)TUN.hist.shift();
 const s=[...TUN.hist].sort((a,b)=>a-b),med=s[s.length>>1];if(Math.abs(n-med)>.5)return; // ignora leitura solta (ataque da corda, harmônico)
 const m=Math.round(med),ct=Math.round((med-m)*100),ok=Math.abs(ct)<=5;
 $('tnN').textContent=SH[(m%12+12)%12];$('tnO').textContent=Math.floor(m/12)-1;
 const nd=$('tnNd');nd.style.opacity=1;nd.style.left=(50+Math.max(-50,Math.min(50,ct)))+'%';nd.classList.toggle('ok',ok);
 $('tnS').textContent=ok?'Afinado ✓':ct<0?`${-ct} cents abaixo: aperte (suba)`:`${ct} cents acima: afrouxe (desça)`;$('tnS').className='tst'+(ok?' ok':'');
 document.querySelectorAll('#tnStr span').forEach(x=>{const d=Math.abs(+x.dataset.m-med);x.className=d<.5?(ok?'ok':'on'):''})}
$('tunBtn').addEventListener('click',()=>{pvStop();tunOpen()});$('tun').addEventListener('close',tunStop);
