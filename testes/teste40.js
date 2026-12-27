// Teclado pelo cabo (MIDI, 27/12/2026) no Chrome, com um teclado SIMULADO (navigator.requestMIDIAccess trocado antes da
// página carregar) que toca em tempo real, seguindo o clique ouvido. Não substitui testar com um teclado de verdade.
// Confere: permissão negada; sem teclado não grava nem cai no microfone; gravação com metrônomo e só com contagem (notas,
// compassos, acordes, nada do microfone nem da IA); portas fechadas depois; cabo solto no meio; cancelar; recarregar;
// nome com HTML; "Mostrar onde fica"; console e CSP.
// Uso: node testes/teste40.js <pasta do app> <porta do Chrome headless>  (mudo, perfil novo, microfone falso; porta web 8791)
const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(process.argv[2]),port=+process.argv[3],WEB=+(process.env.PORTA||8791);
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'},pedidos=[];
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);pedidos.push(u);let p=path.resolve(path.join(root,u));if(!p.startsWith(root)){r.writeHead(403);return r.end()}
 try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FALSO=`(()=>{const F=window.__F={mic:0,op:[],neg:localStorage.getItem('t.neg')==='1'};
 const p=F.p={id:'k1',type:'input',name:'CK61 <img src=x onerror=alert(1)>',state:'connected',connection:'closed',onmidimessage:null,async open(){this.connection='open';return this},async close(){this.connection='closed';return this}};
 const acc=F.acc={inputs:new Map(),outputs:new Map(),onstatechange:null};if(localStorage.getItem('t.sem')!=='1')acc.inputs.set(p.id,p);
 navigator.requestMIDIAccess=async o=>{F.op.push(o);if(F.neg)throw new DOMException('nao','NotAllowedError');return acc};
 const q=navigator.permissions.query.bind(navigator.permissions);navigator.permissions.query=d=>d.name==='midi'?Promise.resolve({state:localStorage.getItem('t.ok')==='1'?'granted':'prompt'}):q(d);
 const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=c=>{F.mic++;return g(c)};
 F.liga=on=>{p.state=on?'connected':'disconnected';if(acc.onstatechange)acc.onstatechange({port:p})}})()`;
// Toca C Am F G, duas mãos, com a hora de cada tecla no relógio de performance.now(), como faz o navegador
const TOCA=async function({bpm,comp,met,corta,cancela}){const $=i=>document.getElementById(i),P=window.__P,F=window.__F,esp=ms=>new Promise(r=>setTimeout(r,ms));
 P.st.cnt.on=true;P.st.cnt.met=met;P.st.cnt.bpm=bpm;F.mic=0;$('rec').click();for(let i=0;i<50&&!(P.R.on&&P.R.mv);i++)await esp(20);await esp(300);if(!P.R.on)return{nao:$('msg').textContent};
 const R=P.R,sp=60/bpm;let of=-1e9;for(let i=0;i<30;i++){of=Math.max(of,R.ctx.currentTime-performance.now()/1000);await esp(7)}
 const lat=R.ctx.outputLatency||R.ctx.baseLatency||0,t0=R.cEnd+lat-of,ev=[],esp1=[],PR=[[48,[64,67,72,67]],[45,[69,72,76,72]],[41,[69,72,77,72]],[43,[67,71,74,71]]];
 const nt=(t,d,m,c)=>{ev.push([t,0x90,m,90],[t+d,0x80,m,0]);if(c!==0)esp1.push(m)};let s=5;const j=()=>((s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff-.5)*.03;
 nt(t0-2*sp,.1,60,0); // tecla durante a contagem: não entra
 for(let c=0;c<comp;c++){const[b,me]=PR[c%4],c0=t0+c*4*sp;for(const h of[0,2])for(const m of[b,b+7])nt(c0+h*sp+j(),1.9*sp,m);me.forEach((m,k)=>nt(c0+k*sp+j(),k%2?.05:.9*sp,m))}
 ev.sort((a,b)=>a[0]-b[0]);const aberta=F.p.connection,env=[];let vivo=new Set();
 for(const e of ev){const w=e[0]*1000-performance.now();if(w>4)await esp(w);if(corta&&env.length>=corta)break;if(cancela&&env.length>=cancela)break;
  env.push(e);if(F.p.onmidimessage)F.p.onmidimessage({data:new Uint8Array(e.slice(1)),timeStamp:e[0]*1000});vivo.add($('lvC').textContent)}
 let msgC='';if(corta){F.liga(false);await esp(100);msgC=$('msg').textContent;F.liga(true)}
 await esp(150);const ttl=$('ttl').textContent;$(cancela?'recX':'rec').click();for(let i=0;i<100;i++){await esp(100);if(cancela||/Pronto|curta|Nenhuma/.test($('msg').textContent))break}
 const msg=$('msg').textContent;if(!cancela){P.setMode('melodia');await esp(600)}
 const A=P.st.A,nomes=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
 return{aberta,depois:F.p.connection,ouvinte:!!F.p.onmidimessage,mic:F.mic,sysex:F.op.map(o=>o&&o.sysex),msg,msgC,ttl,ttl2:$('ttl').textContent,sub:$('subM').textContent,live:$('live').hidden,vivo:[...vivo].join(' '),
  bars:A.bars.length,bpm:A.bpm,ac:A.bars.map(b=>b.ch[0]&&b.ch[0].t?nomes[b.ch[0].t.r]+(b.ch[0].t.qi==1?'m':b.ch[0].t.qi?'?':''):'-').join(' '),
  folha:A.bars.flatMap(b=>b.notes.flatMap(n=>n.ms)).sort((a,b)=>a-b).join(),ref:esp1.sort((a,b)=>a-b).join(),pos:[...new Set(A.bars.flatMap(b=>b.notes.map(n=>n.pos)))].sort().join(),bp:P.st.BP?P.st.BP.length:0,ia:!!window.BasicPitch,lat}};
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json(),ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}
  if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);if(d.method=='Runtime.consoleAPICalled'&&d.params.type=='error')errs.push(d.params.args.map(a=>a.value||a.description).join(' '))});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);await cmd('Page.addScriptToEvaluateOnNewDocument',{source:FALSO});
 let falhas=0;const ok=(c,x)=>{if(!c)falhas++;console.log(c?'ok   ':'FALHA',x)};
 const roda=async(F,a)=>{const r=await cmd('Runtime.evaluate',{expression:`(${F})(${JSON.stringify(a||null)})`,awaitPromise:true,returnByValue:true,userGesture:true});if(r.result?.exceptionDetails){falhas++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}return r.result?.result?.value};
 const abre=async f=>{if(f)await roda(f);await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/?semvinheta`});await sleep(3000)};
 const escolhe=()=>roda(async()=>{const $=i=>document.getElementById(i),s=$('inSel');s.value='midi';s.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,300));return{v:s.value,md:$('inMd').hidden?'':$('inMd').textContent,msg:$('msg').textContent,img:!!document.querySelector('#inSel img,#inMd *,#msg *'),aj:$('ajR').textContent}});
 await abre();let r=await roda(()=>({n:window.__F.op.length,op:[...document.getElementById('inSel').options].map(o=>o.value)}));
 ok(r.n===0&&r.op.includes('midi'),'a opção existe e nada pede permissão ao abrir');
 console.log('Permissão negada:');await abre(()=>localStorage.setItem('t.neg','1'));r=await escolhe();ok(r.v!=='midi'&&/bloqueado/.test(r.msg)&&/bloqueado/.test(r.md),r.md);
 console.log('Sem teclado:');await abre(()=>{localStorage.removeItem('t.neg');localStorage.setItem('t.sem','1')});r=await escolhe();ok(r.v==='midi'&&/Nenhum teclado/.test(r.md),r.md);
 r=await roda(TOCA,{bpm:120,comp:1,met:true});ok(/Nenhum teclado/.test(r.nao||''),'Gravar avisa e não começa: '+r.nao);r=await roda(()=>window.__F.mic);ok(r===0,'não caiu no microfone');
 console.log('Metrônomo a 120:');await abre(()=>localStorage.removeItem('t.sem'));r=await escolhe();ok(/Conectado: CK61/.test(r.md)&&!r.img,'nome do teclado só como texto: '+r.md);
 pedidos.length=0;const confere=(r,q,sub)=>{ok(r.folha===r.ref&&r.bp===64,`${q}: ${r.folha.split(',').length} de ${r.ref.split(',').length} notas na folha`);ok(r.bars===8&&r.ac==='C Am F G C Am F G'&&r.pos==='0,1,2,3',`${r.bars} compassos, ${r.ac}, tempos ${r.pos}, ${r.bpm.toFixed(1)} bpm (atraso informado ${Math.round(r.lat*1000)} ms)`);
  ok(sub.test(r.sub)&&/64 notas/.test(r.msg),r.sub+' | '+r.msg)};
 r=await roda(TOCA,{bpm:120,comp:8,met:true});confere(r,'metrônomo',/teclado pelo cabo.*metrônomo a 120/);
 ok(r.mic===0&&!r.ia&&!pedidos.some(u=>u.includes('/bp/')),'microfone não ligou e a IA não foi baixada');ok(r.sysex.every(x=>x===false),'pedido sem sysex');
 ok(r.aberta==='open'&&r.depois==='closed'&&!r.ouvinte&&r.live,'porta aberta só durante a gravação');ok(/\b(C|Am|F|G)\b/.test(r.vivo),'acordes ao vivo: '+r.vivo);
 console.log('Só contagem a 96:');r=await roda(TOCA,{bpm:96,comp:8,met:false});confere(r,'contagem',/contagem a 96/);
 r=await roda(async()=>{document.getElementById('ajB').click();document.getElementById('gvBtn').click();await new Promise(r=>setTimeout(r,600));const t=document.getElementById('gvL').textContent;document.getElementById('gv').close();return t});ok(/· MIDI/.test(r),'"Gravações" marca MIDI');
 console.log('Cabo solto e cancelar:');r=await roda(TOCA,{bpm:120,comp:8,met:true,corta:40});ok(/desligou do cabo/.test(r.msgC)&&/Pronto/.test(r.msg)&&r.bp>=18,`${r.msgC} | ficaram ${r.bp} notas`);
 r=await roda(TOCA,{bpm:120,comp:8,met:true,cancela:12});ok(/cancelada/.test(r.msg)&&r.ttl===r.ttl2&&r.depois==='closed',r.msg);
 console.log('Recarregar:');await abre(()=>localStorage.setItem('t.ok','1'));r=await roda(()=>({v:document.getElementById('inSel').value,md:document.getElementById('inMd').textContent,aj:document.getElementById('ajR').textContent}));ok(r.v==='midi'&&/Conectado/.test(r.md),'lembra a escolha e reconecta: '+r.aj);
 console.log('Microfone de novo:');r=await roda(async()=>{const $=i=>document.getElementById(i),e=ms=>new Promise(r=>setTimeout(r,ms)),s=$('inSel');s.value='';s.dispatchEvent(new Event('change'));$('rec').click();await e(1500);const m=$('msg').textContent;$('recX').click();return{m,mic:window.__F.mic,h:$('inMd').hidden}});
 ok(r.mic===1&&r.h&&/está no cabo/.test(r.m),r.m);
 r=await roda(async()=>{const N=await import('./js/novidades.js');N.NOV.passos[0].fn();await new Promise(r=>setTimeout(r,300));return N.NOV.id+' '+document.getElementById('ajD').open+' '+document.activeElement.id});ok(r==='2026-12-27 true inSel','"Mostrar onde fica": '+r);
 if(process.argv[4]){await roda(async()=>{const s=document.getElementById('inSel');s.value='midi';s.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,400))});await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});await sleep(500);const c=await cmd('Page.captureScreenshot');fs.writeFileSync(process.argv[4],Buffer.from(c.result.data,'base64'))}
 ok(!errs.length,'console sem erro '+errs.join(' | '));if(csp.relata())falhas++;
 console.log(falhas?`${falhas} FALHA(S)`:'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(falhas?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
