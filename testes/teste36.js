// Músicas de referência dos intervalos (24/12/2026). Confere: 24 sugestões; no erro, a mensagem diz o que foi tocado e não o
// certo; no fim, a música do certo; de primeira, nada; trocar, guardar, recarregar, voltar à sugestão; HTML só como texto; dado
// adulterado; só em Intervalos; Novidades; largura; CSP limpa.
// Uso: node testes/teste36.js <pasta que contém partitura-violao/> <porta do Chrome headless> [pasta das capturas] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4],WEB=8789;
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const COMUM=`const U=window.__OU,OU=U.OU,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),falhas=[],pc=m=>((m%12)+12)%12;
 const ok=(n,c,x='')=>{if(!c)falhas.push(n+' '+x)},ls=()=>JSON.parse(localStorage.getItem('partitura.ouvido'));
 const cod=i=>OU.ex=='prog'?OU.alvo[i]:pc(OU.alvo[i]),certo=()=>{const c=OU.alvo.map((_,i)=>cod(i));for(let i=1;i<c.length;i++)U.ouNota(c[i])};
 const erra=()=>{for(let i=1;i<OU.alvo.length;i++)U.ouNota(OU.ex=='prog'?(OU.alvo[i]==OU.foco?.a?OU.foco.b:OU.foco?.a??3):pc(OU.alvo[i]+1))};
 const nivel=(e,n)=>{$('ouEx').querySelector('[data-e='+e+']').click();$('ouNv').querySelector('[data-n="'+n+'"]').click()};
 const exerc=(alvo,tents)=>{$('ouGo').click();OU.alvo=alvo;OU.resp=[cod(0)];for(const t of tents)for(const c of t)U.ouNota(c)};
 const fecha=()=>{while(!(OU.n>=10&&OU.feito)){if(!OU.alvo||OU.feito)$('ouGo').click();certo()}};
 const lis=()=>[...$('ouPd').children].map(l=>l.firstChild.textContent),bts=()=>document.querySelectorAll('#ouPd .ouFb').length;`;
const F1=async function(){/*COMUM*/
 $('tbO').click();await esp(200);nivel('int',0);
 ok('24 sugestões',Object.keys(U.OU_MUS).length==24&&Object.values(U.OU_MUS).every(s=>s&&U.ouMuV(s)==s));
 ok('botão nos Ajustes',!$('ouMuB').hidden&&!$('ouAj').hidden);ok('sem dica ao abrir',$('ouDc').hidden);
 exerc([60,65],[[7]]);let m=$('ouM').textContent;ok('erro diz o tocado',/5ª justa: “Brilha/.test(m)&&/Tentativa 2 de 4/.test(m),m);ok('não entrega o certo',!/4ª|Hino/.test(m)&&$('ouDc').hidden,m);
 U.ouNota(5);ok('fim mostra o certo',!$('ouDc').hidden&&/4ª justa: Hino Nacional/.test($('ouDcT').textContent),$('ouDcT').textContent);
 exerc([60,64],[[4]]);ok('de primeira, nada',$('ouDc').hidden);
 exerc([60,67],[[5],[5],[5],[5]]);ok('4º erro',OU.feito&&!OU.ok&&/5ª justa: “Brilha/.test($('ouDcT').textContent)&&!$('ouDc').hidden);
 $('ouDcB').click();ok('abre no intervalo certo',$('muD').open&&document.activeElement.dataset.k=='7');ok('12 + 12',document.querySelectorAll('#muS input').length==12&&document.querySelectorAll('#muDe input').length==12);
 const c=document.activeElement,poe=(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};poe(c,'<img src=x onerror=window.XSS=1>');
 $('muD').querySelector('[data-fecha]').click();await esp(100);ok('minha música, como texto',!$('muD').open&&/<img src=x/.test($('ouDcT').textContent)&&!$('ouDc').querySelector('img')&&!window.XSS,$('ouDcT').textContent);
 ok('guardou',ls().mu?.['7']?.startsWith('<img'),JSON.stringify(ls().mu)+document.activeElement.outerHTML.slice(0,80));
 $('ouMuB').click();poe(document.querySelector('[data-k="7"]'),'  ');poe(document.querySelector('[data-k="5"]'),'Minha música da 4ª');$('muD').close();await esp(100);
 ok('vazio volta à sugestão',!('7' in ls().mu)&&/Brilha/.test($('ouDcT').textContent));
 exerc([60,67],[[5]]);ok('minha música no erro',/4ª justa: Minha música da 4ª\./.test($('ouM').textContent),$('ouM').textContent);
 // difícil: descendo e trítono
 nivel('int',2);exerc([67,62],[[1],[2]]);ok('descendo',/4ª justa descendo: “Pequena/.test($('ouDcT').textContent),$('ouDcT').textContent);
 exerc([60,66],[[7],[6]]);ok('do trítono',/do trítono: abertura/.test($('ouDcT').textContent),$('ouDcT').textContent);exerc([60,67],[[6]]);ok('um trítono',/tocou um trítono:/.test($('ouM').textContent),$('ouM').textContent);
 nivel('fra',0);ok('frases sem dica nem botão',$('ouDc').hidden&&$('ouMuB').hidden);nivel('prog',0);exerc([0,4,0,4],[[3,0,4]]);ok('progressões iguais',/Ainda não: 2 de 3 acordes certos/.test($('ouM').textContent),$('ouM').textContent);nivel('int',0);
 return falhas};
const F2=async function(){/*COMUM*/
 ok('voltou depois de recarregar',ls().mu['5']=='Minha música da 4ª'&&U.ouLe().mu['5']=='Minha música da 4ª');
 const bom=localStorage.getItem('partitura.ouvido'),o=JSON.parse(bom);o.mu={'0':'a','13':'b','-13':'c','x':'d','3':7,'4':{a:1},'2':'a\u202eb\nc','6':'y'.repeat(500),'constructor':'z'};
 localStorage.setItem('partitura.ouvido',JSON.stringify(o).replace('"mu":{','"mu":{"__proto__":"p",'));const L=U.ouLe().mu;ok('adulterado',Object.keys(L).sort().join()=='2,6'&&L['2']=='a b c'&&L['6'].length==60,JSON.stringify(L));localStorage.setItem('partitura.ouvido',bom);
 const N=await import('./js/novidades.js');N.NOV_18.passos.forEach(p=>p.fn());ok('novidade abre a lista',N.NOV_18.id=='2026-12-24b'&&$('muD').open&&document.activeElement.dataset.k=='5');$('muD').close();
 $('tbO').click();nivel('int',0);exerc([60,65],[[7]]);return falhas};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0,ruim=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails){ruim++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}return r.result?.result?.value};
 const roda=async(n,F)=>{const f=await ev(`(${fonte(F)})()`);console.log(n,Array.isArray(f)&&!f.length?'ok':'FALHA '+JSON.stringify(f));if(!Array.isArray(f)||f.length)ruim++};
 const vai=async()=>{await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/?semvinheta`});for(let i=0;i<80;i++){await sleep(250);if(await ev("document.readyState=='complete'&&!!window.__OU"))break}await sleep(1000)}; // espera o app ficar pronto (tempo fixo falhava com o PC ocupado)
 await vai();await roda('músicas de referência',F1);
 await vai();await roda('página recarregada',F2);
 const foto=async n=>{await sleep(350);const l=await ev('document.documentElement.scrollWidth-innerWidth');if(l>0){ruim++;console.log('FALHA passa da largura',n,l)}if(CAP){fs.mkdirSync(CAP,{recursive:true});const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(CAP,n+'.png'),Buffer.from(s.result.data,'base64'))}};
 for(const[w,h,n]of[[375,780,'pe'],[800,380,'deitado']]){await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true});await ev("document.getElementById('ouDcB')&&(()=>{const O=window.__OU.OU;document.getElementById('ouGo').click();O.alvo=[60,65];O.resp=[0];window.__OU.ouTeclas();document.getElementById('msg').textContent='';window.K0=document.getElementById('ouK').getBoundingClientRect().bottom;window.__OU.ouNota(7)})()");await foto(n+'-erro');
  if(h<500){const b=await ev("document.getElementById('ouK').getBoundingClientRect().bottom");const b0=await ev('K0');console.log('teclado deitado, fundo:',b0,'antes do erro,',b,'depois');if(b>Math.max(h,b0+2)){ruim++;console.log('FALHA teclado empurrado')}}
  await ev('window.__OU.ouNota(5)');await foto(n+'-fim');await ev("document.getElementById('ouDcB').click()");await foto(n+'-lista');await ev("document.getElementById('muD').close()")}
 if(errs.length){ruim++;console.log('ERROS',errs)}csp.relata();console.log(ruim?'COM FALHA':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(ruim?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
