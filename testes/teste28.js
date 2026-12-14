// Gravação pelo AudioWorklet (14/12/2026). O "microfone" é trocado (RF.fakeIn, só em 127.0.0.1) pelos próprios cliques da
// contagem passando por um atraso conhecido L, e depois um acorde por tempo. Confere: a captura é um AudioWorkletNode; o
// atraso medido na contagem (latConta) bate com L (150, 390 e 600 ms) com erro de poucos ms; a gravação tem o tamanho
// certo; e sem AudioWorklet (navegador antigo) cai no ScriptProcessor e ainda grava e mede. Console e CSP limpos.
// Uso: node testes/teste28.js <pasta que contém partitura-violao/> <porta do Chrome headless>
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3];
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FASE=async function(){const P=window.__P,st=P.st,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};let falhas=0;
 const ok=(c,k,txt)=>{if(!c)falhas++;out[k]=(c?'ok    ':'FALHA ')+txt};
 Object.assign(st.cnt,{on:true,met:false,bpm:100});
 const grava=async(L,velho)=>{let tipo='';
  P.RF.fakeIn=(ctx,{t1,spb,n})=>{const d=ctx.createDelay(1);d.delayTime.value=L;for(let i=0;i<n;i++)P.clickAt(ctx,t1+i*spb,i==0,1,d);
   // depois da contagem: Dó maior (Dó-Mi-Sol) em cada tempo, 12 tempos
   const t0=t1+n*spb;for(let k=0;k<12;k++)for(const f of[261.6,329.6,392]){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=f;const t=t0+k*spb;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.15,t+.01);g.gain.exponentialRampToValueAtTime(.002,t+spb*.95);o.connect(g);g.connect(d);o.start(t);o.stop(t+spb)}
   setTimeout(()=>{tipo=P.R&&P.R.sp?P.R.sp.constructor.name:'?'},50);return d};
  const W=window.AudioWorkletNode;if(velho)window.AudioWorkletNode=undefined;
  try{$('rec').click();let k=0;while(!(P.R&&P.R.on)&&k++<100)await esp(50);await esp(200);tipo=P.R.sp.constructor.name;
   await esp((4+12)*600+700);const n=P.R.len,rate=P.R.rate;$('rec').click();k=0;while(P.R.on&&k++<100)await esp(50);k=0;while(!/gravado com/.test($('sub')?.textContent||'')&&k++<200)await esp(50);await esp(300);
   return{tipo,lat:st.grid&&st.grid.lat,med:st.grid&&st.grid.med,seg:n/rate}}finally{window.AudioWorkletNode=W}};
 for(const L of[.15,.39,.6]){const r=await grava(L,false),e=r.lat!=null?Math.round((r.lat-L)*1000):null;
  ok(r.tipo=='AudioWorkletNode'&&r.med&&e!==null&&Math.abs(e)<=4&&r.seg>7,'L'+Math.round(L*1000),`${r.tipo}: medido ${r.lat!=null?Math.round(r.lat*1000):'—'} ms (real ${Math.round(L*1000)}, erro ${e} ms), medido=${r.med}, gravou ${r.seg.toFixed(1)} s`)}
 const r=await grava(.25,true),e=r.lat!=null?Math.round((r.lat-.25)*1000):null;
 ok(r.tipo=='ScriptProcessorNode'&&r.med&&e!==null&&Math.abs(e)<=25&&r.seg>7,'antigo',`sem AudioWorklet: ${r.tipo}, medido ${r.lat!=null?Math.round(r.lat*1000):'—'} ms (real 250, erro ${e} ms), gravou ${r.seg.toFixed(1)} s`);
 P.RF.fakeIn=null;
 return JSON.stringify({...out,falhas})};
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/?semvinheta'});await sleep(3000);
 const r=await cmd('Runtime.evaluate',{expression:`(${FASE.toString()})()`,awaitPromise:true,returnByValue:true});
 if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);
 let o={falhas:1};try{o=JSON.parse(r.result.result.value);for(const[k,x]of Object.entries(o))console.log(' '+k.padEnd(8),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}
 if(errs.length)console.log('ERROS',errs);csp.relata();console.log(o.falhas||errs.length?'FALHOU':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
