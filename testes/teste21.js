// Repetir trecho no Ouvir (14/12/2026). Confere: ligar parado escolhe os compassos 1–2; mudar o "do compasso" leva o "ao"
// junto (mesmo tamanho); o seletor "ao" só oferece compassos a partir do "de"; tocando, o destaque só passa pelos compassos
// do trecho e dá a volta (100% e 50%); Baixar MIDI baixa um .mid e avisa quando foram só os acordes; o áudio usa loopStart/loopEnd na escala da velocidade; ligar tocando pega o compasso
// de agora e o seguinte; o trecho fica marcado na pauta (.hl.rp) e some ao desligar; áudio novo desliga; console e CSP limpos.
// Uso: node testes/teste21.js <pasta que contém partitura-violao/> <porta do Chrome headless> [captura.png]
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4];
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FASE=async function(){const P=window.__P,st=P.st,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};
 const rp=()=>[...document.querySelectorAll('.hl.rp')].map(r=>+r.dataset.b+1).join(',');
 const opc=id=>[...$(id).options].map(o=>o.textContent).join(',');
 // olha o compasso destacado por ms milissegundos; devolve a sequência sem repetições seguidas
 const olha=async ms=>{const seq=[];const fim=performance.now()+ms;while(performance.now()<fim){const o=document.querySelector('.hl.on');const b=o?+o.dataset.b+1:0;if(b&&seq[seq.length-1]!==b)seq.push(b);await esp(40)}return seq.join(' ')};
 $('tbF').click();await esp(200);if(!st.demo){P.showDemo();await esp(1500)} // o perfil pode ter aberto a última gravação
 const n=st.A.bars.length,d=st.A.bars[1].t1-st.A.bars[0].t0;out.demo=n+' compassos, 2 compassos = '+d.toFixed(2)+' s';
 $('rep').click();await esp(50);out.ligaParado='pressed='+$('rep').getAttribute('aria-pressed')+' seletores visíveis='+!$('repF').hidden+' de='+$('repDe').value+' ao='+$('repAte').value+' marcados='+rp()+' (esperado 1,2)';
 $('repDe').value='4';$('repDe').dispatchEvent(new Event('change'));await esp(50);
 out.mudaDe='de='+(+$('repDe').value+1)+' ao='+(+$('repAte').value+1)+' marcados='+rp()+' opções do "ao"='+opc('repAte')+' (esperado 5 6, 5,6, 5–'+n+')';
 $('repAte').value='6';$('repAte').dispatchEvent(new Event('change'));await esp(50);out.mudaAte='marcados='+rp()+' (esperado 5,6,7)';
 $('repAte').value='5';$('repAte').dispatchEvent(new Event('change'));await esp(50);out.volta='marcados='+rp()+' (esperado 5,6)';
 $('play').click();await esp(300);const s=st.src;
 out.fonte='loop='+s.loop+' loopStart='+s.loopStart.toFixed(3)+' (compasso 5 começa '+st.A.bars[4].t0.toFixed(3)+') loopEnd='+s.loopEnd.toFixed(3)+' (compasso 6 termina '+st.A.bars[5].t1.toFixed(3)+')';
 // emenda: degrau da última amostra do trecho para a 1ª (a volta) com a mistura × sem ela (o áudio guardado)
 {const y=s.buffer.getChannelData(0),x=st.buf,r=s.buffer.sampleRate,a0=Math.round(s.loopStart*r),e0=Math.round(s.loopEnd*r),pas=[];for(let i=a0+1;i<e0;i+=7)pas.push(Math.abs(x[i]-x[i-1]));pas.sort((p,q)=>p-q);
  out.emenda='degrau na volta '+Math.abs(y[e0-1]-y[a0]).toFixed(4)+' (sem a mistura '+Math.abs(x[e0-1]-x[a0]).toFixed(4)+'; o próprio áudio ali: '+Math.abs(x[a0]-x[a0-1]).toFixed(4)+'; passo típico '+pas[pas.length>>1].toFixed(4)+') · antes do começo igual: '+(Math.abs(y[e0-1]-x[a0-1])<.02)+' · guardado intacto: '+(x[e0-1]!==y[e0-1]||x[e0-2]!==y[e0-2])}
 out.toca100=await olha(d*2.3*1000)+'  (esperado só 5 6, dando a volta 2×)';
 // 50%: o trecho leva o dobro
 document.querySelector('#vel [data-v="0.5"]').click();let k=0;while((!st.src||st.vp!==.5)&&k++<200)await esp(50);
 out.fonte50='loopStart='+st.src.loopStart.toFixed(3)+' (=2×'+st.A.bars[4].t0.toFixed(3)+') loopEnd='+st.src.loopEnd.toFixed(3);
 out.toca50=await olha(d*2*1.3*1000)+'  (esperado só 5 6, com volta)';
 // tocando, desligar e ligar de novo: pega o compasso de agora e o seguinte
 document.querySelector('#vel [data-v="1"]').click();await esp(400);$('rep').click();await esp(50);out.desliga='marcados='+rp()+' (vazio) loop='+(st.src&&st.src.loop);
 await esp(1500);const o=document.querySelector('.hl.on'),agora=o?+o.dataset.b+1:0;$('rep').click();await esp(80);
 out.ligaTocando='compasso de agora='+agora+' marcados='+rp()+' loop='+st.src.loop;
 out.toca2=await olha(d*1.6*1000);
 $('play').click();await esp(100);out.parou='src='+!!st.src+' destaque='+document.querySelectorAll('.hl.on').length;
 // Baixar MIDI (no computador baixa direto): só cifra avisa que foram só os acordes
 let blob=null;const cou=URL.createObjectURL;URL.createObjectURL=b=>{blob=b;return cou.call(URL,b)};
 $('midi').click();await esp(200);const by=new Uint8Array(await blob.arrayBuffer());
 out.midi=`${blob.name||''} ${by.length} bytes, começa com ${String.fromCharCode(...by.slice(0,4))} | msg: ${$('msg').textContent}`;URL.createObjectURL=cou;
 // áudio novo desliga o repetir
 P.run(st.buf);await esp(600);out.audioNovo='pressed='+$('rep').getAttribute('aria-pressed')+' marcados='+rp()+' seletores escondidos='+$('repF').hidden;
 return JSON.stringify(out)};
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/?semvinheta'});await sleep(3000);
 const r=await cmd('Runtime.evaluate',{expression:`(${FASE.toString()})()`,awaitPromise:true,returnByValue:true});
 if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);
 try{const o=JSON.parse(r.result.result.value);for(const[k,x]of Object.entries(o))console.log(' '+k.padEnd(12),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}
 if(CAP){await cmd('Emulation.setDeviceMetricsOverride',{width:375,height:780,deviceScaleFactor:2,mobile:true});
  await cmd('Runtime.evaluate',{expression:`(async()=>{const $=id=>document.getElementById(id);$('rep').click();await new Promise(r=>setTimeout(r,80));$('repDe').value='2';$('repDe').dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,300));$('play').scrollIntoView({block:'start'});scrollBy(0,-20)})()`,awaitPromise:true});await sleep(500);
  const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(CAP,Buffer.from(s.result.data,'base64'));console.log(' captura em',CAP)}
 if(errs.length)console.log('ERROS',errs);csp.relata();ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
