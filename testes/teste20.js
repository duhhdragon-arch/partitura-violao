// Treino de ouvido, histórico e padrões de erro (13/12/2026). Confere: leitura do intervalo respondido (ouLeIv, direção
// trocada); trocas repetidas viram frase de padrão (intervalo, progressão com dica, frase com saltos × vizinhas, direção
// trocada no nível difícil); pouca resposta não gera padrão; rodadas completas entram no histórico (barras, lista, estrela
// no melhor, média das últimas); de volta depois de recarregar; dado adulterado (__proto__, HTML na data, números
// absurdos) não entra; Apagar histórico mantém recordes e dias; CSP limpa.
// Uso: node testes/teste20.js <pasta que contém partitura-violao/> <porta do Chrome headless> [pasta das capturas] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4];
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const COMUM=`const U=window.__OU,OU=U.OU,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={},pc=m=>((m%12)+12)%12;
 const txt=id=>[...$(id).children].map(e=>e.textContent).join(' | ');
 // um exercício com alvo escolhido; resp = respostas (classe de altura ou grau) de uma tentativa
 const exerc=(alvo,tents,ton=0)=>{$('ouGo').click();OU.toca=null;OU.alvo=alvo;OU.ton=ton;OU.resp=[OU.ex=='prog'?alvo[0]:pc(alvo[0])];for(const t of tents)for(const c of t)U.ouNota(c)};
 const certo=()=>{$('ouGo').click();OU.toca=null;OU.alvo.slice(1).forEach(m=>U.ouNota(OU.ex=='prog'?m:pc(m)))};
 const nivel=(e,n)=>{$('ouEx').querySelector('[data-e='+e+']').click();$('ouNv').querySelector('[data-n="'+n+'"]').click()};`;
const FASE1=async function(){/*COMUM*/
 $('tbO').click();await esp(200);
 out.leIv=[[7,7],[5,7],[-7,7],[-7,5],[2,10],[-2,2],[3,9],[12,0],[-12,0],[3,4],[-5,7,1]].map(([e,d,u])=>e+'/'+d+'→'+U.ouLeIv(e,d,u)).join(' ')+'  (esperado 7 7 -5 -7 -2 2 9 12 -12 4 7)';
 // pouca resposta: nenhum padrão
 nivel('int',0);exerc([60,65],[[7]]);out.poucos=txt('ouPd');
 // 4ª respondida como 5ª, mais 2 vezes (3 no total), depois acerta
 exerc([62,67],[[9],[pc(67)]]);exerc([57,62],[[pc(64)],[pc(62)]]);
 out.int4x5=txt('ouPd');
 // completa a rodada (o resto certo) e mais uma rodada perfeita
 while(OU.n<10||!OU.feito)certo();out.rodada1=$('ouHgT').textContent+' | barras='+$('ouHg').children.length+' | '+txt('ouHl');
 certo();while(OU.n<10||!OU.feito)certo();
 // uma 3ª rodada com 2 erros de 4 tentativas e uma 4ª perfeita: aparece a média das últimas
 certo();for(let i=0;i<2;i++){exerc([60,64],[[pc(65)],[pc(65)],[pc(65)],[pc(65)]])}while(OU.n<10||!OU.feito)certo();certo();while(OU.n<10||!OU.feito)certo();
 out.historico=$('ouHgT').textContent+' | barras='+[...$('ouHg').children].map(b=>b.title+(b.classList.contains('ouMel')?'*':'')).join(', ')+' | '+$('ouHtd').textContent+' | lista: '+txt('ouHl');
 out.padroesInt=txt('ouPd');
 // nível difícil: direção trocada (5ª descendo respondida como 5ª subindo) 3 vezes
 nivel('int',2);for(let i=0;i<3;i++)exerc([64,57],[[pc(71)],[pc(57)]]);out.direcao=txt('ouPd')+'  [5ª descendo respondida com a nota da 5ª subindo = mesma nota da 4ª descendo]';
 // progressões: ii respondido como IV 3 vezes
 nivel('prog',1);for(let i=0;i<3;i++)exerc([0,1,4,0],[[3,4,0],[1,4,0]]);out.prog=txt('ouPd');
 // frases: saltos errados, vizinhas certas (8 frases)
 nivel('fra',1);for(let i=0;i<8;i++)exerc([60,62,64,69,65],[[pc(62),pc(64),pc(67),pc(65)],[pc(62),pc(64),pc(69),pc(65)]]);out.frase=txt('ouPd');
 for(let i=0;i<3;i++)exerc([64,62,60,62,64],[[pc(66),pc(60),pc(62),pc(64)],[pc(62),pc(60),pc(62),pc(64)]]);out.fraseDir=txt('ouPd');
 const g=JSON.parse(localStorage.getItem('partitura.ouvido'));out.guardado=localStorage.getItem('partitura.ouvido').length+' bytes, exercícios com erro guardado: '+Object.keys(g.er).join(',')+' (int,prog,fra)';
 return JSON.stringify(out)};
const FASE2=async function(){/*COMUM*/
 $('tbO').click();await esp(200);nivel('int',0);
 out.voltou=$('ouHgT').textContent+' | barras='+$('ouHg').children.length+' | padrões: '+txt('ouPd');
 const bom=localStorage.getItem('partitura.ouvido'),o=JSON.parse(bom);
 const ruim=JSON.parse(JSON.stringify(o));ruim.h.push({d:'<img src=x onerror=alert(1)>',e:'int',n:0,a:5,t:9},{d:'2026-12-13',e:'int',n:0,a:50,t:9},{d:'2026-12-13',e:'zzz',n:0,a:1,t:2},{d:'2026-12-13',e:'int',n:9,a:1,t:2});
 ruim.er.int.c['<b>x</b>']=5;ruim.er.int.c['5>7']=-3;ruim.er.int.i['7']=[9,3];ruim.er.int.x.dir='abc';ruim.er.int.x.toString=[1,1];ruim.er.zzz={c:{'1>2':4}};
 const txtRuim=JSON.stringify(ruim).replace('"er":{','"er":{"__proto__":{"c":{"1>2":9}},');
 localStorage.setItem('partitura.ouvido',txtRuim);const L=U.ouLe();
 out.adulterado='rodadas '+o.h.length+' → '+L.h.length+' | chaves int.c='+Object.keys(L.er.int.c).join(',')+' | int.i[7]='+JSON.stringify(L.er.int.i['7'])+' | x='+JSON.stringify(L.er.int.x)+' | exercícios='+Object.keys(L.er).join(',')+' | proto limpo='+(({}).c===undefined);
 localStorage.setItem('partitura.ouvido',bom);
 // apagar histórico
 window.confirm=()=>true;$('ouH').open=true;$('ouHz').click();const d=JSON.parse(localStorage.getItem('partitura.ouvido'));
 out.apagou='h='+d.h.length+' er='+Object.keys(d.er).length+' recorde int0='+d.ap.int0+' dias='+d.seq+' | botão desligado='+$('ouHz').disabled+' | '+$('ouHgT').textContent;
 return JSON.stringify(out)};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const roda=async(n,F)=>{const r=await cmd('Runtime.evaluate',{expression:`(${fonte(F)})()`,awaitPromise:true,returnByValue:true});
  if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);console.log('==',n);
  try{const o=JSON.parse(r.result.result.value);for(const[k,x]of Object.entries(o))console.log(' '+k.padEnd(13),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}};
 const vai=async()=>{await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/?semvinheta'});await sleep(2500)};
 await vai();await roda('fase 1',FASE1);
 if(CAP){fs.mkdirSync(CAP,{recursive:true});await vai();
  await cmd('Runtime.evaluate',{expression:`(async()=>{const $=id=>document.getElementById(id);$('tbO').click();$('ouEx').querySelector('[data-e=int]').click();$('ouNv').querySelector('[data-n="0"]').click();$('ouH').open=true;await new Promise(r=>setTimeout(r,100));$('ouH').scrollIntoView()})()`,awaitPromise:true});
  for(const[w,h,mob,nm,esc]of[[375,780,true,'hist-375.png'],[1024,900,false,'hist-1024.png'],[375,780,true,'hist-375-escuro.png',1]]){if(esc)await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
   await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:mob});await sleep(500);
   await cmd('Runtime.evaluate',{expression:`document.getElementById('ouH').scrollIntoView()`});await sleep(200);
   const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(CAP,nm),Buffer.from(s.result.data,'base64'))}
  await cmd('Emulation.setEmulatedMedia',{features:[]});console.log(' capturas em',CAP)}
 await vai();await roda('fase 2 (página recarregada)',FASE2);
 if(errs.length)console.log('ERROS',errs);csp.relata();ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
