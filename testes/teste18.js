// Looper, gravação contínua SEM metrônomo (12/12/2026, pedido do tio: "na gravação contínua, opção com e sem metrônomo").
// Confere: a escolha só aparece na Contínua; "Sem" começa quase na hora (sem contagem), não toca clique nem bateria (nada de
// 2093/2637 Hz na camada), notas de todas as camadas no tempo exato; a escolha trava com camada, vai no último loop guardado,
// no projeto salvo (lista mostra "sem metrônomo") e no nome do arquivo; recarregar volta igual; "Com" volta a contar e clicar.
// Uso: node testes/teste18.js <pasta que contém partitura-violao/> <porta do Chrome headless> [atraso em ms, padrão 137] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],ATRASO=+(process.argv[4]||137)/1000;
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const COMUM=`const P=window.__P,LP=P.LP,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};
 LP.fakeIn=ctx=>{const d=ctx.createDelay(2);d.delayTime.value=D;LP.out.connect(d);window.__mic=d;return d};
 const nota=(t,f)=>{const c=LP.ctx,o=c.createOscillator(),g=c.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g);g.connect(window.__mic);o.start(t);o.stop(t+.4)};
 const env=(x,f,sr)=>{const w=2*Math.PI*f/sr,W=Math.round(.004*sr),e=new Float32Array(x.length);let a=0,b=0;const I=[],Q=[];for(let i=0;i<x.length;i++){I[i]=x[i]*Math.cos(w*i);Q[i]=x[i]*Math.sin(w*i);a+=I[i];b+=Q[i];if(i>=W){a-=I[i-W];b-=Q[i-W]}e[i]=Math.hypot(a,b)/W}return e};
 const inicio=(x,f,sr,pos)=>{const e=env(x,f,sr),a=Math.max(0,pos-Math.round(.1*sr)),z=Math.min(x.length,pos+Math.round(.1*sr));let pk=0,pi=a;for(let i=a;i<z;i++)if(e[i]>pk){pk=e[i];pi=i}let i=pi;while(i>a&&e[i-1]>=pk/2)i--;return{i,pk}};
 const tom=(f,sr)=>{const p=Math.round(.2*sr),x=new Float32Array(p*2+Math.round(.35*sr));for(let i=0;i<x.length-2*p;i++){const t=i/sr,a=t<.005?.3*t/.005:.3*Math.pow(.001/.3,(t-.005)/.345);x[p+i]=a*Math.sin(2*Math.PI*f*t)}return inicio(x,f,sr,p).i-p};
 const erros=(buf,f,tempos)=>{const x=buf.getChannelData(0),sr=buf.sampleRate,bias=tom(f,sr);return tempos.map(t=>Math.round(((inicio(x,f,sr,Math.round(t*sr)).i-bias)/sr-t)*1000))};
 const mx=a=>{let m=0;for(const v of a)if(v>m)m=v;return m};
 const cliqueDb=(buf,fn)=>{const x=buf.getChannelData(0),sr=buf.sampleRate;return Math.round(20*Math.log10(Math.max(mx(env(x,2637,sr)),mx(env(x,2093,sr)),1e-9)/mx(env(x,fn,sr))))};
 const sem=()=>$('lpMt').querySelector('[data-t=sem]'),com=()=>$('lpMt').querySelector('[data-t=com]');
 const abre=async()=>{$('lpBtn').click();for(let i=0;i<80&&!(LP.ctx&&LP.voltou);i++)await esp(100);await esp(300)};
 const ate=async t=>{await esp(Math.max(0,(t-LP.ctx.currentTime)*1000))};
 const grava=async()=>{const t=LP.ctx.currentTime;$('lpRec').click();for(let i=0;i<100&&!LP.take;i++)await esp(20);return{T0:LP.take.Tb,espera:LP.take.Tb-t}};`;
const FASE1=async function(D){/*COMUM*/
 await abre();if(!LP.ctx)return JSON.stringify({erro:'sem contexto'});
 const {lpSetLat}=await import('./js/looper.js');lpSetLat(Math.round(D*1000),'calibrado');P.st.cnt.bpm=120;P.st.bpb=4;
 $('lpMo').querySelector('[data-m=loop]').click();out.noLoop='escolha escondida='+$('lpMtg').hidden;
 $('lpMo').querySelector('[data-m=cont]').click();out.naContinua='escolha escondida='+$('lpMtg').hidden+' com='+com().getAttribute('aria-pressed')+' sem='+sem().getAttribute('aria-pressed');
 sem().click();out.escolheuSem='livre='+LP.livre+' sem='+sem().getAttribute('aria-pressed')+' guardado='+localStorage.getItem('partitura.lpLivre')+' | '+$('lpMoD').textContent.slice(0,40)+'… | '+$('lpTmI').textContent;
 if($('lpBat').getAttribute('aria-pressed')!='true')$('lpBat').click();out.bateriaLigada=$('lpBat').getAttribute('aria-pressed');
 // 1) 1ª gravação sem metrônomo: começa na hora, notas irregulares, Parar aos 3,6 s
 let g=await grava();out.espera1=g.espera.toFixed(2)+' s';const t1=[.2,.9,2.1,3.0];t1.forEach(t=>nota(g.T0+t,440));await ate(g.T0+.5);out.gravando=$('lpS').textContent;
 await ate(g.T0+3.6);const tk1=LP.take;$('lpRec').click();while(LP.take)await esp(100);
 out.camada1=LP.layers.length+' | '+(LP.len/LP.sr).toFixed(2)+' s | erros='+erros(LP.layers[0].buf,440,t1).join(' ')+' | 2,1-2,6 kHz/nota='+cliqueDb(LP.layers[0].buf,440)+' dB (só o ataque da nota) | bateria='+!!tk1.bat+' clique='+!!tk1.clk;
 out.travado='sem='+sem().disabled+' com='+com().disabled;
 // 2) camada 2: também sem contagem, toca a 1ª do começo
 g=await grava();out.espera2=g.espera.toFixed(2)+' s';const t2=[.6,1.7,2.8];t2.forEach(t=>nota(g.T0+t,660));while(LP.take)await esp(100);
 out.camada2=LP.layers.length+' | erros='+erros(LP.layers[1].buf,660,t2).join(' ')+' | clique/nota='+cliqueDb(LP.layers[1].buf,660)+' dB';
 {const S=await import('./js/lpsalva.js');out.nomes=S.lpNome()+' | '+S.lpBase();await S.lpGuarda('teste-livre','Teste livre');const L=await S.lpLista();const m=L.find(x=>x.id=='teste-livre');out.projeto=m&&('livre='+m.livre+' modo='+m.modo)}
 out.sig=JSON.stringify(LP.layers.map(l=>Array.from(l.buf.getChannelData(0).filter((_,i)=>i%997==0)).map(v=>Math.round(v*1e4))));
 await esp(1200);$('lp').close();await esp(300);return JSON.stringify(out)};
const FASE2=async function(D){/*COMUM*/
 await abre();out.voltou='camadas='+LP.layers.length+' livre='+LP.livre+' sem='+sem().getAttribute('aria-pressed')+' travado='+sem().disabled;
 out.sig=JSON.stringify(LP.layers.map(l=>Array.from(l.buf.getChannelData(0).filter((_,i)=>i%997==0)).map(v=>Math.round(v*1e4))));
 $('lpPjB').click();await esp(400);out.listaProjetos=[...document.querySelectorAll('#lpPjL small')].map(s=>s.textContent).find(t=>/contínua/.test(t))||'';$('lpPj').close();await esp(200);
 window.confirm=()=>true;$('lpClr').click();await esp(300);P.st.cnt.bpm=120;out.depoisApagar='camadas='+LP.layers.length+' sem='+sem().getAttribute('aria-pressed')+' liberado='+!sem().disabled;
 // 3) "Com": volta a contar 1 compasso e o clique marca o tempo (a bateria fica desligada para testar o clique)
 if($('lpBat').getAttribute('aria-pressed')=='true')$('lpBat').click();com().click();out.escolheuCom='livre='+LP.livre+' guardado='+localStorage.getItem('partitura.lpLivre')+' clique='+LP.click;
 const g=await grava();out.espera3=g.espera.toFixed(2)+' s (contagem a 120 bpm: ~2,3 s)';const t3=[.3,1.2];t3.forEach(t=>nota(g.T0+t,440));await ate(g.T0+2.2);const tk=LP.take;$('lpRec').click();while(LP.take)await esp(100);
 out.comMetronomo='erros='+erros(LP.layers[0].buf,440,t3).join(' ')+' | clique tocou='+!!tk.clk;
 const ms=LP.ms;$('lp').close();await esp(300);out.fechou='mic='+(ms.getTracks().every(t=>t.readyState==='ended'));return JSON.stringify(out)};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const res={};
 for(const[n,F]of[['fase 1',FASE1],['fase 2 (página recarregada)',FASE2]]){await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/?semvinheta'});await sleep(2500);
  const r=await cmd('Runtime.evaluate',{expression:`(${fonte(F)})(${ATRASO})`,awaitPromise:true,returnByValue:true});
  if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);console.log('==',n,'· atraso simulado',Math.round(ATRASO*1000),'ms');
  try{const o=JSON.parse(r.result.result.value);res[n]=o;for(const[k,x]of Object.entries(o))if(k!='sig')console.log(' '+k.padEnd(16),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}}
 const a=res['fase 1']?.sig,b=res['fase 2 (página recarregada)']?.sig;
 if(a&&b){const A=JSON.parse(a),B=JSON.parse(b);let m=0;A.forEach((l,i)=>l.forEach((v,j)=>{m=Math.max(m,Math.abs(v-(B[i]?.[j]??1e9)))}));console.log(' som igual depois de recarregar: dif máx',m/1e4)}
 if(errs.length)console.log('ERROS',errs);csp.relata();ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
