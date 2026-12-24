// Temas (23/12/2026): os 5 botões do Sobre, contraste (WCAG AA, 4,5:1) no app e na folha com cada instrumento, folha sempre clara,
// impressão clara, escolha guardada, Automático segue o aparelho, valor adulterado ignorado, "Mostrar onde fica", largura, CSP limpa.
// Uso: node testes/teste35.js <pasta que contém partitura-violao/> <porta do Chrome headless> [pasta das capturas] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4],WEB=8788;
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let falhas=0;const ok=(c,m)=>{console.log((c?'  ok   ':'  FALHA ')+m);if(!c)falhas++};
// roda na página: contraste de cada par, resolvendo o light-dark() num elemento de prova dentro do app e dentro da folha
const CONTRASTE=()=>{const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
 const rgb=c=>{cv.fillStyle=c;cv.fillRect(0,0,1,1);return[...cv.getImageData(0,0,1,1).data].slice(0,3)},l=c=>{const[r,g,b]=rgb(c).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
 const P=[['ink','bg'],['ink','paper'],['ink','soft'],['ink','accbg'],['mute','bg'],['mute','paper'],['mute','soft'],['acc','bg'],['acc','paper'],['acc','accbg'],['accon','acc']],ruins=[];let menor=99;
 const antes=document.documentElement.dataset.ins;
 for(const ins of['kbd','vio','voz','baixo']){document.documentElement.dataset.ins=ins;
  for(const[onde,pai]of[['app',document.body],['folha',document.querySelector('.sheet')]]){const e=document.createElement('i');pai.append(e);
   for(const[a,b]of P){e.style.cssText=`color:var(--${a});background:var(--${b})`;const s=getComputedStyle(e),x=l(s.color),y=l(s.backgroundColor),c=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);menor=Math.min(menor,c);if(c<4.5)ruins.push(`${ins} ${onde} ${a}/${b} ${c.toFixed(2)}`)}e.remove()}}
 document.documentElement.dataset.ins=antes;return{menor,ruins}};
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)errs.push(r.result.exceptionDetails.exception?.description);return r.result?.result?.value};
 const vai=async()=>{await ev('try{sessionStorage.clear()}catch(e){}');await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/?semvinheta`});for(let i=0;i<80;i++){await sleep(250);if(await ev("document.readyState=='complete'&&!!window.__OU"))break}await sleep(900)};
 const midia=(tema,media='')=>cmd('Emulation.setEmulatedMedia',{media,features:[{name:'prefers-color-scheme',value:tema}]}),tela=(w,h,m)=>cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:m});
 const fundo=()=>ev("getComputedStyle(document.body).backgroundColor"),folha=()=>ev("getComputedStyle(document.querySelector('.sheet')).backgroundColor"),PAPEL='rgb(255, 253, 248)',CLARO='rgb(243, 241, 234)',ESC='rgb(15, 17, 21)';
 const clica=v=>ev(`document.querySelector('#tema [value=${v}]').click()`);
 await tela(375,780,true);await midia('light');await vai();
 ok(await ev("document.documentElement.dataset.tema")=='auto'&&await fundo()==CLARO,'sem escolha: Automático, aparelho claro → claro');
 await midia('dark');await sleep(200);ok(await fundo()==ESC&&await ev("document.querySelector('meta[name=theme-color]').content")==ESC,'aparelho vira escuro → muda sozinho, com a barra do celular');
 for(const[v,cor]of[['claro',CLARO],['escuro',ESC],['madeira','rgb(31, 20, 13)'],['neon','rgb(14, 10, 31)']]){console.log(v+':');
  await midia(v=='claro'?'dark':'light');await clica(v);await vai(); // aparelho no contrário, para provar que a escolha ganha
  ok(await fundo()==cor&&await ev("document.querySelector('#tema [aria-pressed=true]').value")==v,'guardado depois de recarregar');
  const c=await ev(`(${CONTRASTE})()`);ok(c&&!c.ruins.length,`contraste ≥ 4,5 (menor ${c?.menor.toFixed(2)}) ${c?.ruins.join(' | ')}`);
  ok(await folha()==PAPEL,'folha em papel claro');
  await midia('dark','print');await sleep(150);ok(await fundo()=='rgb(255, 255, 255)'&&await ev("getComputedStyle(document.querySelector('.sheet')).color")=='rgb(23, 22, 26)','impressão: fundo branco e tinta escura');await midia('light');
  for(const[w,h,m]of[[375,780,true],[1100,860,false]]){await tela(w,h,m);for(const[n,x]of[['menu',''],['sobre',"document.getElementById('tbS').click()"],['folha',"document.getElementById('tbF').click()"],['estudio',"document.getElementById('tbT').click()"],['ouvido',"document.getElementById('tbO').click()"]]){
   if(n!='menu')await ev(x);await sleep(300);const l=await ev("document.documentElement.scrollWidth-innerWidth");if(l>0)ok(false,`passa da largura ${w} ${n} ${l}`);
   if(CAP){fs.mkdirSync(CAP,{recursive:true});const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(CAP,`${v}-${w}-${n}.png`),Buffer.from(s.result.data,'base64'))}}await vai()}
  await tela(375,780,true)}
 console.log('resto:');
 ok(await ev("[...document.querySelectorAll('#tema button')].every(b=>{document.getElementById('tbS').click();return b.getBoundingClientRect().height>=44})"),'botões com 44 px ou mais');
 ok(await ev("[...document.querySelectorAll('#tema button')].every(b=>b.scrollWidth<=b.clientWidth)")&&await ev("innerWidth")==375,'nome do tema cabe no botão (375 px)');
 await ev("document.getElementById('tbF').click()");
 const n=await ev("import('./js/novidades.js').then(async N=>{N.NOV_16.passos[0].fn();await new Promise(r=>setTimeout(r,300));return N.NOV_16.passos.length+'|'+document.activeElement.value+'|'+!document.getElementById('pSobre').hidden})");ok(n=='1|neon|true','"Mostrar onde fica" abre o Sobre no tema em uso ('+n+')');
 await ev(`localStorage.setItem('partitura.tema','"><img src=x onerror=alert(1)>')`);await vai();ok(await ev("document.documentElement.dataset.tema")=='auto','valor adulterado: volta ao Automático');
 ok(!errs.length,'console sem erro '+errs.join(' | '));if(csp.relata())falhas++;
 console.log(falhas?falhas+' FALHA(S)':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(falhas?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
