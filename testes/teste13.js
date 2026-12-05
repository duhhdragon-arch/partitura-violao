// Looper, gravação contínua (05/12/2026): 1ª gravação livre até Parar, camadas tocam do começo uma vez e gravam por cima.
// Confere: tamanho = até onde parou; notas de todas as camadas no tempo exato; tocar para sozinho no fim; camada parada no
// meio fica em silêncio dali em diante; clique vazado tirado; exportação de uma passada; recarregar volta no modo contínua.
// Uso: node testes/teste13.js <pasta que contém partitura-violao/> <porta do Chrome headless> [atraso em ms, padrão 137] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],ATRASO=+(process.argv[4]||137)/1000;
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Ferramentas comuns às duas fases (vão como texto para a página)
const COMUM=`const P=window.__P,LP=P.LP,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};
 LP.fakeIn=ctx=>{const d=ctx.createDelay(2);d.delayTime.value=D;LP.out.connect(d);window.__mic=d;return d};
 const nota=(t,f)=>{const c=LP.ctx,o=c.createOscillator(),g=c.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g);g.connect(window.__mic);o.start(t);o.stop(t+.4)};
 const env=(x,f,sr)=>{const w=2*Math.PI*f/sr,W=Math.round(.004*sr),e=new Float32Array(x.length);let a=0,b=0;const I=[],Q=[];for(let i=0;i<x.length;i++){I[i]=x[i]*Math.cos(w*i);Q[i]=x[i]*Math.sin(w*i);a+=I[i];b+=Q[i];if(i>=W){a-=I[i-W];b-=Q[i-W]}e[i]=Math.hypot(a,b)}return e};
 const inicio=(x,f,sr,pos)=>{const e=env(x,f,sr),a=Math.max(0,pos-Math.round(.1*sr)),z=Math.min(x.length,pos+Math.round(.1*sr));let pk=0,pi=a;for(let i=a;i<z;i++)if(e[i]>pk){pk=e[i];pi=i}let i=pi;while(i>a&&e[i-1]>=pk/2)i--;return{i,pk}};
 const tom=(f,sr)=>{const p=Math.round(.2*sr),x=new Float32Array(p*2+Math.round(.35*sr));for(let i=0;i<x.length-2*p;i++){const t=i/sr,a=t<.005?.3*t/.005:.3*Math.pow(.001/.3,(t-.005)/.345);x[p+i]=a*Math.sin(2*Math.PI*f*t)}return inicio(x,f,sr,p).i-p};
 const erros=(buf,f,tempos)=>{const x=buf.getChannelData(0),sr=buf.sampleRate,bias=tom(f,sr);return tempos.map(t=>Math.round(((inicio(x,f,sr,Math.round(t*sr)).i-bias)/sr-t)*1000))};
 const bs=.5,T4=[0,1,2,3].map(i=>i*bs),C4=[0,1,2,3].map(i=>(i+.5)*bs);
 const abre=async()=>{$('lpBtn').click();for(let i=0;i<80&&!(LP.ctx&&LP.voltou);i++)await esp(100);await esp(300)};
 const idb=async()=>{const S=await import('./js/lpsalva.js');return{atual:await(async()=>{const d=await (await import('./js/guardar.js')).gvOpen();return new Promise(r=>{const q=d.transaction('lpMeta').objectStore('lpMeta').get('atual');q.onsuccess=()=>r(q.result||null)})})(),lista:await S.lpLista()}};`;
const FASE1=async function(D){/*COMUM*/
 await abre();if(!LP.ctx)return JSON.stringify({erro:'sem contexto'});
 const {lpSetLat}=await import('./js/looper.js');lpSetLat(Math.round(D*1000),'calibrado');P.st.cnt.bpm=120;P.st.bpb=4;
 $('lpMo').querySelector('[data-m=cont]').click();out.modo=LP.modo+' compassosEscondido='+$('lpNg').hidden+' botão='+$('lpRec').textContent;
 const ate=async t=>{await esp(Math.max(0,(t-LP.ctx.currentTime)*1000))};
 // 1) gravação livre: Lá 440 em tempos irregulares, Parar aos 4,2 s
 $('lpRec').click();for(let i=0;i<50&&LP.T0==null;i++)await esp(20);let T0=LP.T0;const t1=[.3,1.1,2.4,3.3];t1.forEach(t=>nota(T0+t,440));
 await ate(T0+1);out.gravando=$('lpS').textContent+' | botão='+$('lpRec').textContent;await ate(T0+4.2);$('lpRec').click();while(LP.take)await esp(100);
 out.tamanho=(LP.len/LP.sr).toFixed(2)+' s | camadas='+LP.layers.length+' | tocando='+(LP.T0!=null)+' | '+$('lpM').textContent;out.erros1=erros(LP.layers[0].buf,440,t1).join(' ');
 {const x=LP.layers[0].buf.getChannelData(0),sr=LP.sr,mx=a=>{let m=0;for(const v of a)if(v>m)m=v;return m};out.cliqueVsNotaDb=Math.round(20*Math.log10(Math.max(mx(env(x,2637,sr)),mx(env(x,2093,sr)))/mx(env(x,440,sr))));out.cliqueDepois=LP.click}
 // 2) camada 2: começa do começo com contagem; Mi 660; termina sozinha no fim
 $('lpRec').click();for(let i=0;i<50&&!LP.take;i++)await esp(20);T0=LP.take.Tb;const t2=[.7,1.9,3.6];t2.forEach(t=>nota(T0+t,660));await ate(T0+1);out.gravandoCamada=$('lpS').textContent+' | botão='+$('lpRec').textContent;
 while(LP.take)await esp(100);out.camada2=LP.layers.length+' | tam. igual='+(LP.layers[1].buf.length==LP.len)+' | erros='+erros(LP.layers[1].buf,660,t2).join(' ')+' | parou='+(LP.T0==null);
 // 3) tocar: para sozinho no fim
 $('lpPlay').click();await esp(1000);out.tocandoTxt=$('lpS').textContent;await esp(LP.len/LP.sr*1000);out.parouNoFim=(LP.T0==null)+' '+$('lpS').textContent;
 // 4) camada 3 parada aos 2 s: Lá 880 em 0,5 e 3,0 (esta não pode ficar)
 $('lpRec').click();for(let i=0;i<50&&!LP.take;i++)await esp(20);T0=LP.take.Tb;nota(T0+.5,880);nota(T0+3,880);await ate(T0+2);$('lpRec').click();out.cortouBotao=$('lpRec').textContent;while(LP.take)await esp(100);
 {const l=LP.layers[2],x=l.buf.getChannelData(0),sr=LP.sr,e=env(x,880,sr),mx=(a,b)=>{let m=0;for(let i=Math.round(a*sr);i<Math.round(b*sr);i++)m=Math.max(m,e[i]);return m};
  out.camada3=LP.layers.length+' | erro nota 0,5 s='+erros(l.buf,880,[.5]).join()+' | depois do corte / antes = '+(mx(2.1,LP.len/sr)/mx(.4,1)).toExponential(1)}
 // 5) exportar: uma passada só
 {const r=P.lpExporta();out.exporta=r.v+' passada, '+(r.y.length/r.sr).toFixed(2)+' s, igual ao tamanho='+(r.y.length==LP.len)}
 await esp(1200);const b=await idb();out.guardado=b.atual&&(b.atual.modo+' '+b.atual.c+' camadas '+b.atual.s+' s');out.sig=JSON.stringify(LP.layers.map(l=>Array.from(l.buf.getChannelData(0).filter((_,i)=>i%997==0)).map(v=>Math.round(v*1e4))));
 $('lp').close();await esp(300);return JSON.stringify(out)};
const FASE2=async function(D){/*COMUM*/
 await abre();out.voltou=LP.modo+' '+LP.layers.length+' camadas '+(LP.len/LP.sr).toFixed(2)+' s | botão modo='+$('lpMo').querySelector('[data-m=cont]').getAttribute('aria-pressed')+' travado='+$('lpMo').querySelector('button').disabled+' | '+$('lpM').textContent;
 out.erros1=erros(LP.layers[0].buf,440,[.3,1.1,2.4,3.3]).join(' ');out.erros2=erros(LP.layers[1].buf,660,[.7,1.9,3.6]).join(' ');
 out.sig=JSON.stringify(LP.layers.map(l=>Array.from(l.buf.getChannelData(0).filter((_,i)=>i%997==0)).map(v=>Math.round(v*1e4))));
 window.confirm=()=>true;$('lpClr').click();await esp(300);out.depoisApagar='camadas='+LP.layers.length+' modo continua='+LP.modo+' botão='+$('lpRec').textContent;
 const ms=LP.ms;$('lp').close();await esp(300);out.fechou='mic='+(ms.getTracks().every(t=>t.readyState==='ended'));return JSON.stringify(out)};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const res={};
 for(const[n,F]of[['fase 1',FASE1],['fase 2 (página recarregada)',FASE2]]){await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/'});await sleep(2500);
  const r=await cmd('Runtime.evaluate',{expression:`(${fonte(F)})(${ATRASO})`,awaitPromise:true,returnByValue:true});
  if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);console.log('==',n,'· atraso simulado',Math.round(ATRASO*1000),'ms');
  try{const o=JSON.parse(r.result.result.value);res[n]=o;for(const[k,x]of Object.entries(o))if(k!='sig')console.log(' '+k.padEnd(20),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}}
 const a=res['fase 1']?.sig,b=res['fase 2 (página recarregada)']?.sig;
 if(a&&b){const A=JSON.parse(a),B=JSON.parse(b);let mx=0;A.forEach((l,i)=>l.forEach((v,j)=>{mx=Math.max(mx,Math.abs(v-(B[i]?.[j]??1e9)))}));console.log(' som igual depois de recarregar: dif máx',mx/1e4)}
 if(errs.length)console.log('ERROS',errs);csp.relata();ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
