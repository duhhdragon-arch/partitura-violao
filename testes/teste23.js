// Tom para a minha voz (14/12/2026). Confere: sem extensão pede para medir; medir pelo microfone (leituras de seno passadas
// ao vzLe: deslizando não conta, nota firme conta, um pico solto não estica) e guardar; "mediu pouco" não guarda; acerto à
// mão com −/+ (nunca menos de uma terça maior); sem notas oferece "Ler a melodia", que abre a Melodia e espera a IA;
// sugestão com melodia alta para voz grave (oitava abaixo), "Usar" transpõe a folha; tom que já serve não oferece Usar;
// volta depois de recarregar; dado adulterado no localStorage é ignorado; microfone desligado ao fechar; console e CSP.
// Uso: node testes/teste23.js <pasta que contém partitura-violao/> <porta do Chrome headless> [captura.png]
// Chrome com --use-fake-ui-for-media-stream --use-fake-device-for-media-stream e perfil novo.
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4];
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json','.bin':'application/octet-stream'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const COMUM=`const P=window.__P,st=P.st,VZ=P.VZ,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};
 const seno=(m,sr=48000)=>{const f=440*2**((m-69)/12),b=new Float32Array(4096);for(let i=0;i<b.length;i++)b[i]=.3*Math.sin(2*Math.PI*f*i/sr)+.1*Math.sin(4*Math.PI*f*i/sr);return b};
 const canta=(m,n=8)=>{for(let i=0;i<n;i++)P.vzLe(seno(m),48000)};
 const abre=async()=>{$('maisB').click();await esp(50);$('vzBtn').click();await esp(100)};
 const mic=()=>VZ.ms?VZ.ms.getAudioTracks().map(t=>t.readyState).join(','):'nenhum';`;
const FASE1=async function(){/*COMUM*/
 $('tbF').click();await esp(200);await abre();
 out.semVoz=$('vzR').textContent+' | botão: '+$('vzMic').textContent+' | −/+ desligados='+$('vzLoD').disabled;
 // mede: liga o microfone de verdade (falso do Chrome), mas as leituras vêm do teste
 $('vzMic').click();let k=0;while(!VZ.on&&k++<100)await esp(50);clearInterval(VZ.iv);
 out.medindo='on='+VZ.on+' microfone='+mic()+' botão='+$('vzMic').textContent;
 // deslizando (cada leitura numa nota) não conta
 for(let m=50;m<62;m+=.5)P.vzLe(seno(m),48000);out.deslizando='nota='+$('vzN').textContent+' (esperado –)';
 canta(45);canta(50);canta(57);canta(62);
 P.vzLe(seno(80),48000); // um pico solto (Sol#5) não estica
 canta(60);out.firmes=$('vzS').textContent+' (esperado Lá2 a Ré4)';
 $('vzMic').click();await esp(100);out.guardou=$('vzS').textContent+' | localStorage='+localStorage.getItem('partitura.voz')+' | microfone='+mic();
 // acerto à mão
 $('vzHiU').click();$('vzLoU').click();out.mao='grave '+$('vzLo').textContent+' agudo '+$('vzHi').textContent+' (esperado Lá♯2 e Ré♯4)';
 $('vzLoD').click();$('vzHiD').click();
 for(let i=0;i<20;i++)$('vzLoU').click();out.terca='grave '+$('vzLo').textContent+' agudo '+$('vzHi').textContent+' (grave para numa terça maior do agudo: Si3 e Ré4... Ré4−4 = Lá♯3)';
 while(VZ.lo>45)$('vzLoD').click(); // volta ao Lá2
 const v=JSON.parse(localStorage.getItem('partitura.voz'));out.voltaLa2=JSON.stringify(v);
 // mediu pouco: não troca a guardada
 $('vzMic').click();k=0;while(!VZ.on&&k++<100)await esp(50);clearInterval(VZ.iv);canta(55);canta(57);$('vzMic').click();await esp(50);
 out.pouco=$('vzS').textContent+' | guardada='+localStorage.getItem('partitura.voz');
 // sem notas na folha (demo em Cifra): oferece Ler a melodia
 out.semNotas=$('vzR').textContent+' | Ler visível='+!$('vzLer').hidden+' Usar visível='+!$('vzUsa').hidden;
 // folha com melodia alta (Sol4–Mi5, Dó maior) para voz Lá2–Ré4: oitava abaixo
 const notas=[67,69,71,72,74,76,72,67];st.A.bars.forEach((b,i)=>{b.notes=[{pos:0,dur:2,m:notas[i%8]},{pos:2,dur:2,m:notas[(i+3)%8]}]});
 $('vz').close();await esp(50);$('vzBtn').click();await esp(100);
 out.sugestao=$('vzR').textContent+' | Usar: '+(!$('vzUsa').hidden&&$('vzUsa').textContent);
 $('vzUsa').click();await esp(100);out.usou='st.tr='+st.tr+' tom na folha='+$('kKey').textContent+' | msg='+$('msg').textContent+' | Usar visível='+!$('vzUsa').hidden;
 out.jaServe=$('vzR').textContent;
 $('vz').close();await esp(100);out.fechou='microfone='+mic()+' on='+VZ.on;
 // nome com HTML (só texto): a extensão adulterada no localStorage
 return JSON.stringify(out)};
const FASE2=async function(){/*COMUM*/
 $('tbF').click();await esp(200);await abre();out.voltou=$('vzS').textContent+' | '+$('vzLo').textContent+'–'+$('vzHi').textContent;$('vz').close();
 // "Ler a melodia": abre a Melodia e espera a IA ler a demo
 await abre();$('vzLer').click();let k=0;while(!st.BP&&k++<600)await esp(100);await esp(1200);
 out.leuMelodia='modo='+st.mode+' notas da IA='+(st.BP?st.BP.length:0)+' faixa='+JSON.stringify(P.faixaMel(st.A))+' | '+$('vzR').textContent;
 $('vz').close();
 for(const ruim of['{"lo":"<img src=x onerror=alert(1)>","hi":60}','{"lo":50,"hi":52}','{"lo":5,"hi":200}','nada','{"lo":50.5,"hi":70}']){localStorage.setItem('partitura.voz',ruim)}
 return JSON.stringify(out)};
const FASE3=async function(){/*COMUM*/
 $('tbF').click();await esp(200);await abre();out.adulterado='lo='+VZ.lo+' hi='+VZ.hi+' | '+$('vzR').textContent;$('vz').close();return JSON.stringify(out)};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const roda=async(n,F)=>{const r=await cmd('Runtime.evaluate',{expression:`(${fonte(F)})()`,awaitPromise:true,returnByValue:true});
  if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);console.log('==',n);
  try{const o=JSON.parse(r.result.result.value);for(const[k,x]of Object.entries(o))console.log(' '+k.padEnd(11),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}};
 const vai=async()=>{await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/?semvinheta'});await sleep(3000)};
 await vai();await roda('fase 1',FASE1);
 if(CAP){await cmd('Emulation.setDeviceMetricsOverride',{width:375,height:780,deviceScaleFactor:2,mobile:true});await sleep(300);
  await cmd('Runtime.evaluate',{expression:`(async()=>{const $=id=>document.getElementById(id);$('maisB').click();await new Promise(r=>setTimeout(r,50));$('vzBtn').click()})()`,awaitPromise:true});await sleep(500);
  const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(CAP,Buffer.from(s.result.data,'base64'));console.log(' captura em',CAP);await cmd('Emulation.clearDeviceMetricsOverride')}
 await vai();await roda('fase 2 (recarregada)',FASE2);
 await vai();await roda('fase 3 (dado adulterado)',FASE3);
 if(errs.length)console.log('ERROS',errs);csp.relata();ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
