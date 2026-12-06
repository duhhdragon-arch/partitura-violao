// Afinador por instrumento (06/12/2026). Chrome headless (--mute-audio, microfone falso, perfil novo). Confere:
// 1) linha de cordas: violão (E2…E4), baixo (E1 A1 D2 G2), voz e teclado sem linha; 2) destaque da corda mais perto com
// buffer sintético (seno + 2º harmônico) passado direto a tunLe, sem microfone; 3) B0 (31 Hz) fica fora do YIN;
// 4) "Mostrar onde fica" da Novidade escolhe o Baixo e abre o afinador; 5) console e CSP.
// Uso: node testes/teste15.js <pasta do app (a que tem index.html)> <porta do Chrome headless> [captura.png]
// O servidor serve a pasta sob /partitura-violao/ em 127.0.0.1 (o gancho window.__P só existe lá).
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],WEB=+(process.env.PORTA||8773),PNG=process.argv[4];
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(!u.startsWith('/partitura-violao/')){r.writeHead(404);return r.end()}
 let p=path.resolve(path.join(root,u.slice('/partitura-violao/'.length)));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}
 fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TESTE=async function(){const P=window.__P,st=P.st,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};
 const linha=()=>$('tnStr').hidden?'(escondida)':[...$('tnStr').children].map(x=>x.textContent+(x.className?'['+x.className+']':'')).join(' ')+' · '+$('tnStr').getAttribute('aria-label');
 const seno=(f,sr=48000)=>{const b=new Float32Array(4096);for(let i=0;i<b.length;i++)b[i]=.3*Math.sin(2*Math.PI*f*i/sr)+.06*Math.sin(4*Math.PI*f*i/sr);return b};
 const le=f=>{for(let k=0;k<6;k++)P.tunLe(seno(f),48000);return `${$('tnN').textContent}${$('tnO').textContent} "${$('tnS').textContent}" · ${linha()}`};
 const abre=async()=>{$('tunBtn').click();await esp(1200)},fecha=async()=>{$('tun').close();await esp(200)}; // fechar desliga o microfone falso
 out.inicio=`ins=${st.ins} · ${linha()}`;
 P.setIns('violao');await abre();out.violao=linha();await fecha();out.violaoA2=le(110);out.violaoE2=le(82.41);
 const {NOV,NOV_0}=await import('./js/novidades.js');out.novidade=`${NOV.id} "${NOV.passos[0].t}" · anterior ${NOV_0.id}`;
 NOV.passos[0].fn();await esp(1500);out.mostrarOndeFica=`ins=${st.ins} aba=${$('pTreino').hidden?'?':'Estúdio'} afinador aberto=${$('tun').open} · ${linha()}`;
 await fecha();out.baixoE1=le(41.2);out.baixoE1menos20=le(41.2*Math.pow(2,-20/1200));out.baixoA1=le(55);out.baixoG2=le(98);
 $('tnN').textContent='–';$('tnO').textContent='';document.querySelectorAll('#tnStr span').forEach(x=>x.className='');
 out.B0_31Hz=le(30.87)+' (esperado: "–", sem leitura: abaixo dos 38 Hz do YIN)';
 await abre();out.baixoDeNovo=linha();await fecha();le(41.2);$('tun').showModal(); // aberto e com o E1 aceso, para a captura
 return JSON.stringify(out)};
const FIM=async function(){const $=id=>document.getElementById(id),P=window.__P,out={},esp=ms=>new Promise(r=>setTimeout(r,ms));
 $('tun').close();for(const k of ['voz','piano','violao']){P.setIns(k);$('tunBtn').click();await esp(800);
  out[k]=$('tnStr').hidden?'linha escondida':[...$('tnStr').children].map(x=>x.textContent).join(' ');$('tun').close();await esp(200)}
 return JSON.stringify(out)};
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}
  if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);if(d.method=='Runtime.consoleAPICalled'&&d.params.type=='error')errs.push(d.params.args.map(a=>a.value??a.description).join(' '))});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 await cmd('Emulation.setDeviceMetricsOverride',{width:480,height:800,deviceScaleFactor:1,mobile:true});
 await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/`});await sleep(3000);
 const roda=async f=>{const r=await cmd('Runtime.evaluate',{expression:`(${f.toString()})()`,awaitPromise:true,returnByValue:true});
  if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);
  try{for(const[k,x]of Object.entries(JSON.parse(r.result.result.value)))console.log(' '+k.padEnd(18),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}};
 await roda(TESTE);await sleep(300);if(PNG){const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(PNG,Buffer.from(s.result.data,'base64'))}
 await roda(FIM);
 console.log(errs.length?'ERROS '+JSON.stringify(errs):'Console: sem erros');csp.relata();ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
