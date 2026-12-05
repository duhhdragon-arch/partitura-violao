// Looper: volume por camada (faders), último loop guardado e projetos (05/12/2026). Chrome headless com microfone simulado.
// Confere: fader muda o ganho e a exportação; recarregar a página e abrir o looper traz o loop de volta, no tempo exato,
// mesmo com outro atraso salvo; projeto salvo com nome (HTML no nome aparece como texto); abrir, apagar; Apagar tudo esquece o último.
// Uso: node testes/teste11.js <pasta que contém partitura-violao/> <porta do Chrome headless> [atraso em ms, padrão 137]
// Chrome: o mesmo do teste7 (--mute-audio, microfone falso), com PERFIL NOVO (começa sem loop guardado).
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
 await abre();if(!LP.ctx)return JSON.stringify({erro:'sem contexto',msg:$('lpM').textContent});
 LP.modo='loop'; // o teste13 deixa o modo contínua guardado no perfil
 out.semLoopGuardado=LP.layers.length===0;out.sr=LP.sr;
 P.LP.lat=null;const {lpSetLat}=await import('./js/looper.js');lpSetLat(Math.round(D*1000),'calibrado'); // atraso exato (a calibração tem teste próprio)
 LP.n=2;P.st.cnt.bpm=120;P.st.bpb=4;$('lpRec').click();for(let i=0;i<50&&LP.T0==null;i++)await esp(20);
 const T0=LP.T0;for(let i=0;i<8;i++)nota(T0+i*bs,440);while(!LP.layers.length&&LP.take)await esp(100);
 await esp(300);$('lpRec').click();for(let i=0;i<50&&!LP.take;i++)await esp(20);const Tb=LP.take.Tb;for(let i=0;i<8;i++)nota(Tb+(i+.5)*bs,660);while(LP.take)await esp(100);
 out.camadas=LP.layers.length;out.erros1=erros(LP.layers[0].buf,440,T4).join(' ');out.erros2=erros(LP.layers[1].buf,660,C4).join(' ');
 // fader da camada 2 em 50%
 const f=$('lpL').querySelectorAll('input[type=range]');out.faders=f.length;f[1].value='50';f[1].dispatchEvent(new Event('input',{bubbles:true}));await esp(150);
 out.vol2=LP.layers[1].vol+' ganho='+LP.layers[1].gn.gain.value.toFixed(3)+' texto='+f[1].previousElementSibling.textContent;
 // exportação: só a camada 2 ligada → arquivo = camada 2 × 0,9 × 0,5
 $('lpL').querySelector('button[data-i="0"]').click();const r=P.lpExporta(),so=LP.layers[1].buf.getChannelData(0);let d=0;for(let i=0;i<LP.len;i+=7)d=Math.max(d,Math.abs(r.y[i]-so[i]*.9*.5));
 out.exportaComVolume=d<1e-5;$('lpL').querySelector('button[data-i="0"]').click();await esp(150);
 out.gainVoltou=LP.layers[0].gn.gain.value>.99?'ok':LP.layers[0].gn.gain.value;
 await esp(1200);let b=await idb();out.ultimoGuardado=b.atual?b.atual.c+' camadas':'não';
 // projeto com HTML no nome: tem que aparecer como texto
 window.confirm=()=>true;$('lpPjB').click();await esp(300);out.nomeSugerido=$('lpPjN').value;
 $('lpPjN').value='Ensaio <img src=x onerror=alert(1)>';$('lpPjG').click();await esp(800);
 out.titulo=$('lpT').textContent;out.semImgInjetada=!document.querySelector('#lp img, #lpPj img');
 b=await idb();out.projetos=b.lista.map(m=>m.nome).join(' | ');out.atualLembraProjeto=b.atual&&b.atual.proj?b.atual.proj.nome:'-';
 out.sig=JSON.stringify(LP.layers.map(l=>Array.from(l.buf.getChannelData(0).filter((_,i)=>i%997==0)).map(v=>Math.round(v*1e4))));
 $('lp').close();await esp(300);
 // outro atraso salvo (como trocar de fone): ao voltar, o loop tem que soar igual
 localStorage.setItem('partitura.lat',JSON.stringify({ms:Math.round(D*1000)+40,src:'calibrado'}));return JSON.stringify(out)};
const FASE2=async function(D){/*COMUM*/
 await abre();out.lat=LP.lat;out.voltou=LP.layers.length+' camadas | '+$('lpM').textContent;out.titulo=$('lpT').textContent;
 if(!LP.layers.length)return JSON.stringify(out);
 out.erros1=erros(LP.layers[0].buf,440,T4).join(' ');out.erros2=erros(LP.layers[1].buf,660,C4).join(' ');out.vol2=LP.layers[1].vol;
 out.fader2=$('lpL').querySelectorAll('input[type=range]')[1].value;out.clique=LP.click;
 out.sig=JSON.stringify(LP.layers.map(l=>Array.from(l.buf.getChannelData(0).filter((_,i)=>i%997==0)).map(v=>Math.round(v*1e4))));
 $('lpPlay').click();await esp(400);out.tocando=LP.T0!=null;$('lpPlay').click();
 // Apagar tudo esquece o último, mas o projeto fica
 window.confirm=()=>true;$('lpClr').click();await esp(1200);let b=await idb();out.depoisApagar='atual='+(b.atual?'sim':'não')+' projetos='+b.lista.length+' titulo='+$('lpT').textContent;
 // abrir o projeto pela lista
 $('lpPjB').click();await esp(400);out.salvarEscondido=$('lpPjS').hidden;const bt=document.querySelector('#lpPjL .gvO');out.itemLista=bt?bt.textContent:'-';bt&&bt.click();await esp(800);
 out.abriuProjeto=LP.layers.length+' | '+$('lpM').textContent+' | erros2='+erros(LP.layers[1].buf,660,C4).join(' ');
 // apagar uma camada do meio pelo ✕ (05/12/2026): grava a 3ª (Lá 880 nos tempos), apaga a 2ª; a 1ª e a 3ª não mudam
 {const sig=l=>Array.from(l.buf.getChannelData(0).filter((_,i)=>i%499==0)).join();const s1=sig(LP.layers[0]);
  $('lpPlay').click();await esp(300);$('lpRec').click();for(let i=0;i<50&&!LP.take;i++)await esp(20);const Tb=LP.take.Tb;for(let i=0;i<8;i++)nota(Tb+i*bs,880);while(LP.take)await esp(100);
  const l3=LP.layers[2],s3=l3&&sig(l3);window.confirm=()=>true;const x=$('lpL').querySelectorAll('button[data-x]');out.botoesApagar=x.length;x[1].click();await esp(1200);
  const b=await idb();out.apagouDoMeio=LP.layers.length+' camadas | 1ª igual='+(sig(LP.layers[0])==s1)+' | 3ª virou 2ª igual='+(LP.layers[1]===l3&&sig(LP.layers[1])==s3)+' | erros 880='+erros(LP.layers[1].buf,880,T4).join(' ')+' | tocando='+(LP.T0!=null)+' | faders='+$('lpL').querySelectorAll('input').length+' | guardado='+(b.atual&&b.atual.c)+' | '+$('lpM').textContent;
  $('lpPlay').click()}
 // apagar o projeto
 $('lpPjB').click();await esp(400);document.querySelector('#lpPjL .gvI button:last-child').click();await esp(600);b=await idb();out.depoisApagarProjeto=b.lista.length+' titulo='+$('lpT').textContent;$('lpPj').close();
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
