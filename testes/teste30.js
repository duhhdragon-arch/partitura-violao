// Treino dos erros (20/12/2026). Confere: 91% com IV e V trocados mostra o convite e o botão; dicas diferentes nos dois
// sentidos (IV→V, V→IV, 4ª→5ª, 5ª→4ª); no treino, 2000 sorteios por par só com o I e os dois graus, os dois sempre presentes e
// nunca igual ao anterior; botões = os 3 acordes; rodada abaixo de 80% continua; com 80% ou mais sai, limpa a troca, marca no
// histórico e não mexe no recorde nem nas barras; intervalos; sair e trocar de nível; dado adulterado; recarregar; CSP limpa.
// Uso: node testes/teste30.js <pasta que contém partitura-violao/> <porta do Chrome headless> [pasta das capturas] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4],WEB=8784;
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
 $('tbO').click();await esp(200);nivel('prog',0);ok('sem trocas não convida',$('ouFo').hidden);
 // os dois sentidos: V respondido como IV e IV como V, 3 vezes cada
 for(let i=0;i<3;i++){exerc([0,4,0,4],[[3,0,4],[4,0,4]]);exerc([0,3,0,3],[[4,0,3],[3,0,3]])}
 ok('no meio da rodada não convida',$('ouFo').hidden);
 const d=lis();ok('duas frases',d.length>=2&&/IV, você costuma responder V /.test(d.join())&&/V, você costuma responder IV /.test(d.join()),d.join(' | '));
 const dica=s=>d.find(x=>x.startsWith(s))?.split('vezes).')[1];ok('dicas diferentes',dica('Quando é o IV,')&&dica('Quando é o V,')&&dica('Quando é o IV,')!=dica('Quando é o V,'));ok('um botão só',bts()==1,bts());
 fecha();const rec=ls().ap.prog0;ok('convite no fim da rodada',!$('ouFo').hidden&&/IV e V/.test($('ouFoT').textContent),$('ouFoT').textContent);
 $('ouFoB').click();ok('entrou',OU.foco&&OU.foco.a==3&&OU.foco.b==4&&OU.n==1&&!!OU.alvo);
 ok('botões I IV V',[...$('ouG').children].map(b=>b.dataset.g).join()=='0,3,4');ok('meta na tela',$('ouRc').textContent=='meta 80%');
 for(const[a,b]of[[3,4],[1,3],[0,5],[0,4],[2,4],[1,5]]){OU.foco={a,b};let ant=null;const vis=new Set();for(let k=0;k<2000;k++){OU.ant=ant;const g=U.ouSorteia('prog',0);vis.add(g.join(''));
   if(g.length!=4||g[0]!=0||!g.includes(a)||!g.includes(b)||new Set(g).size>3||g.some((x,i)=>i&&x==g[i-1])||ant&&g.join()==ant.join()){ok('sorteio '+a+b,false,g.join());break}ant=g}ok('variedade '+a+b,vis.size>=6,vis.size)}
 OU.foco={a:3,b:4};const er0=JSON.stringify(ls().er);
 // rodada ruim: erra uma vez em cada (10 de 20)
 while(!(OU.n>=10&&OU.feito)){if(OU.feito)$('ouGo').click();erra();certo()}
 ok('50% continua',!!OU.foco&&/continua com esses dois/.test($('ouFiC').textContent)&&$('ouFiG').hidden,$('ouFiC').textContent);ok('não conta na estatística',JSON.stringify(ls().er)==er0);
 // rodada boa: 2 erros (10 de 12 = 83%)
 $('ouGo').click();ok('rodada nova zera',OU.n==1&&OU.tt==0);erra();erra();certo();while(!(OU.n>=10&&OU.feito)){if(OU.feito)$('ouGo').click();certo()}
 ok('83% sai',!OU.foco&&/33 pontos acima .*Parabéns/.test($('ouFiC').textContent)&&$('ouFiG').children.length==2,$('ouFiC').textContent);ok('troca limpa',!ls().er.prog.c['3>4']&&!ls().er.prog.c['4>3']&&$('ouFo').hidden);
 ok('recorde igual',ls().ap.prog0===rec,ls().ap.prog0+' '+rec);ok('histórico marcado',ls().h.slice(-2).every(x=>x.f=='3>4'));ok('fora das barras',$('ouHg').children.length==1,$('ouHg').children.length);
 ok('lista diz treino',/Treino IV × V/.test($('ouHl').textContent),$('ouHl').textContent);
 $('ouGo').click();ok('volta ao normal',!OU.foco&&OU.n==1);
 // intervalos: 4ª respondida como 5ª (e o contrário), botão da lista, sair, trocar de nível
 nivel('int',0);for(let i=0;i<3;i++){exerc([60,65],[[7],[5]]);exerc([60,67],[[5],[7]])}
 const q=lis();ok('dicas 4ª/5ª',q[0]&&q[1]&&q[0].split('vezes).')[1]!=q[1].split('vezes).')[1],q.join('|'));$('ouH').open=true;document.querySelector('#ouPd .ouFb').click();
 ok('foco 5 7',OU.foco&&OU.foco.a==5&&OU.foco.b==7);const s=new Set();for(let k=0;k<500;k++){const a=U.ouSorteia('int',0);s.add(a[1]-a[0])}ok('só 4ª e 5ª',[...s].sort().join()=='5,7',[...s].join());
 ok('pergunta',/4ª justa ou 5ª justa/.test($('ouM').textContent),$('ouM').textContent);
 $('ouFoB').click();ok('sair',!OU.foco&&!OU.alvo&&!$('ouFo').hidden);$('ouFoB').click();ok('entra de novo',!!OU.foco);$('ouNv').querySelector('[data-n="1"]').click();ok('nível sai do treino',!OU.foco&&OU.nv==1);
 nivel('fra',0);ok('frases sem treino',$('ouFo').hidden);nivel('int',0);
 return falhas};
const F2=async function(){/*COMUM*/
 $('tbO').click();await esp(200);nivel('int',0);ok('recarregou: convite volta, treino não',!OU.foco&&!$('ouFo').hidden);nivel('prog',0);ok('lista do treino volta',/Treino IV × V/.test($('ouHl').textContent));
 const bom=localStorage.getItem('partitura.ouvido'),o=JSON.parse(bom),n=o.h.length;
 for(const f of['<img src=x onerror=alert(1)>','3>3','9>1','__proto__',5,null,['3>4']])o.h.push({d:'2026-12-20',e:'prog',n:0,a:1,t:2,f});o.h.push({d:'2026-12-20',e:'int',n:0,a:1,t:2,f:'5>-7'},{d:'2026-12-20',e:'fra',n:0,a:1,t:2,f:'1>2'},{d:'2026-12-20',e:'int',n:0,a:1,t:2,f:'5>99'});
 o.er.int.c={'5>-7':9,'0>5':9,'5>77':9};localStorage.setItem('partitura.ouvido',JSON.stringify(o));const L=U.ouLe();ok('adulterado fora',L.h.length==n,L.h.length+' '+n);localStorage.setItem('partitura.ouvido',bom);
 ok('ouPar',!U.ouPar('int','5>-7')&&!U.ouPar('int','0>5')&&!U.ouPar('int','5>77')&&!!U.ouPar('int','-5>-7'));
 ok('sem botão do Repertório',!$('save')&&!$('sv'));const N=await import('./js/novidades.js');N.NOV_10.passos[0].fn();ok('novidade abre a aba',!$('pOuvido').hidden);
 return falhas};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0,ruim=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails){ruim++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}return r.result?.result?.value};
 const roda=async(n,F)=>{const f=await ev(`(${fonte(F)})()`);console.log(n,Array.isArray(f)&&!f.length?'ok':'FALHA '+JSON.stringify(f));if(!Array.isArray(f)||f.length)ruim++};
 const vai=async()=>{await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/?semvinheta`});for(let i=0;i<80;i++){await sleep(250);if(await ev("document.readyState=='complete'&&!!window.__OU"))break}await sleep(1000)}; // espera o app ficar pronto (tempo fixo falhava com o PC ocupado)
 await vai();await roda('treino dos erros',F1);
 if(CAP){fs.mkdirSync(CAP,{recursive:true});
  for(const[w,h,mob,tema,foco,nm]of[[375,780,true,'light',0,'convite-375'],[375,780,true,'dark',1,'treino-375-escuro'],[1024,900,false,'light',1,'treino-1024']]){await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:tema}]});
   await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:mob});await ev(`(()=>{const b=document.getElementById('ouFoB'),em=!!window.__OU.OU.foco;if(em!=${!!foco})b.click();document.getElementById('ouH').open=!${foco};scrollTo(0,0)})()`);await sleep(400);
   for(const alvo of foco?['ouFo']:['ouFo','ouH']){await ev(`document.getElementById('${alvo}').scrollIntoView({block:'${alvo=='ouH'?'start':'center'}'})`);await sleep(150);const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(CAP,nm+(alvo=='ouH'?'-lista':'')+'.png'),Buffer.from(s.result.data,'base64'))}}}
 await vai();await roda('página recarregada',F2);
 if(errs.length){ruim++;console.log('ERROS',errs)}csp.relata();console.log(ruim?'COM FALHA':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(ruim?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
