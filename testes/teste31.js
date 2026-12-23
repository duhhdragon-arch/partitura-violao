// Treino do dia (20/12/2026). Confere: 5 min pelo relógio, pausa fora da aba e volta; ordem 3 intervalos, 2 frases, 2 progressões, no
// nível escolhido em cada um; par trocado entra na 1ª volta e não na 2ª; no zero, termina o exercício aberto, conta o dia e
// devolve exercício e nível; Encerrar não conta; dias seguidos com folga semanal; um acerto solto não conta, a rodada completa
// conta; calendário; dados antigos viram calendário; dado adulterado; recarregar no meio; CSP limpa.
// Uso: node testes/teste31.js <pasta que contém partitura-violao/> <porta do Chrome headless> [pasta das capturas] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4],WEB=8785;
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
 const dia=()=>OU.dia,hoje=U.ouHoje();$('tbO').click();await esp(200);
 // par trocado nas progressões (nível fácil) e uma rodada completa de frases no médio; escolhido no fim: intervalos, difícil
 nivel('prog',0);for(let i=0;i<3;i++)exerc([0,4,0,4],[[3,0,4],[4,0,4]]);ok('um acerto solto não conta o dia',U.PL.dia=='',U.PL.dia);
 nivel('fra',1);fecha();ok('rodada completa conta',U.PL.dia==hoje&&U.PL.seq==1&&U.PL.ds.join()==hoje);U.PL.dia='';U.PL.seq=0;U.PL.ds=[];
 nivel('int',2);ok('no treino, sem convite',$('ouDia').hidden);U.ouTela('ini');ok('convite',!$('ouDia').hidden&&$('ouFo').hidden&&$('ouDiaB').textContent=='Começar');$('ouDiaB').click();
 ok('começou',!!dia()&&OU.n==1&&/· (5:00|4:59)/.test($('ouDiaT').textContent)&&$('ouDiaB').textContent=='Encerrar'&&$('ouNd').hidden,$('ouDiaT').textContent);
 const v=[];for(let k=0;k<14;k++){v.push(OU.ex+OU.nv+(OU.foco?'*':''));if(OU.ex=='prog'&&OU.foco)ok('par na mistura',[...$('ouG').children].map(b=>b.dataset.g).join()=='0,3,4');certo();ok('fez '+k,OU.feito&&!!dia()&&OU.n==k+1);if(k<13)$('ouGo').click()}
 ok('ordem',v.join(' ')=='int2 int2 int2 fra1 fra1 prog0* prog0* int2 int2 int2 fra1 fra1 prog0 prog0',v.join(' '));
 ok('guarda o de antes',ls().ex=='int'&&ls().nv==2,ls().ex+ls().nv);ok('ainda não contou',U.PL.dia=='');
 // pausa ao trocar de aba
 $('tbT').click();const m0=U.ouDiaMs();await esp(1300);ok('pausa fora da aba',U.ouDiaMs()==m0&&dia().t==null,m0-U.ouDiaMs());$('tbO').click();ok('saiu da parte: volta na escolha, com Continuar',OU.tela=='ini'&&$('ouDiaB').textContent=='Continuar');$('ouDiaB').click();await esp(1300);ok('volta a correr',U.ouDiaMs()<m0-300&&U.ouDiaMs()>m0-1600,m0-U.ouDiaMs());
 // fim do tempo com exercício aberto: termina, conta e devolve
 $('ouGo').click();dia().ms=300000;U.ouDiaTic();ok('último',!!dia()&&!OU.feito&&/é o último/.test($('ouDiaT').textContent));const h0=U.PL.h.length;certo();
 ok('fim',!dia()&&OU.ex=='int'&&OU.nv==2&&!OU.foco&&!OU.alvo&&OU.tela=='ini'&&!$('ouRes').hidden&&/Treino do dia feito: 15 acertos em 15/.test($('ouRes').textContent),$('ouRes').textContent);
 ok('depois do dia, convite do par',!$('ouFo').hidden&&/IV e V/.test($('ouFoT').textContent)&&!$('ouDia').hidden,$('ouFoT').textContent);ok('contou',U.PL.dia==hoje&&U.PL.seq==1&&U.PL.h.length==h0&&/feito/.test($('ouDiaT').textContent)&&!$('ouNd').hidden);
 // fim entre um exercício e outro (pelo relógio) e Encerrar
 U.PL.dia='';$('ouDiaB').click();certo();dia().ms=300000;await esp(700);ok('fim pelo relógio',!dia()&&U.PL.dia==hoje);
 U.PL.dia='';$('ouDiaB').click();$('ouDiaB').click();ok('encerrar não conta',!dia()&&U.PL.dia==''&&OU.ex=='int'&&OU.nv==2);
 $('ouDiaB').click();certo();$('ouGo').click();$('ouEx').querySelector('[data-e=fra]').click();ok('trocar exercício sai',!dia()&&OU.ex=='fra');
 // dias seguidos e folga
 const caso=(d,fg,seq)=>{U.PL.dia=U.ouMenos(hoje,d);U.PL.fg=fg==null?'':U.ouMenos(hoje,fg);U.PL.seq=seq;const v=U.ouSeq();U.ouContaDia();return v+'>'+U.PL.seq+(U.PL.fg==U.ouMenos(hoje,1)?'f':'')};
 const r=[caso(0,null,5),caso(1,null,5),caso(2,null,5),caso(2,4,5),caso(2,8,5),caso(3,null,5),caso(-3,null,5)].join(' ');ok('sequência',r=='5>5 5>6 5>6f 0>1 5>6f 0>1 0>1',r);
 // calendário
 U.PL.ds=[U.ouMenos(hoje,45),U.ouMenos(hoje,29),U.ouMenos(hoje,3),U.ouMenos(hoje,2),hoje];U.PL.fg=U.ouMenos(hoje,1);U.PL.dia=hoje;U.PL.seq=3;$('ouEx').querySelector('[data-e=int]').click();
 const c=[...$('ouCal').children];ok('calendário',c.length==30&&c.map((x,i)=>x.classList.contains('on')?i:'').join(' ').trim().split(/ +/).join()=='0,26,27,29'&&c[28].className=='fg'&&/^4 de 30/.test($('ouCalT').textContent),$('ouCalT').textContent);
 nivel('prog',1);$('ouDiaB').click();certo();
 return falhas};
const F2=async function(){/*COMUM*/
 const hoje=U.ouHoje();$('tbO').click();await esp(200);ok('recarregou no meio: volta ao de antes',!OU.dia&&OU.ex=='prog'&&OU.nv==1,OU.ex+OU.nv);ok('calendário volta',U.PL.ds.length==5&&U.PL.fg==U.ouMenos(hoje,1));
 const bom=localStorage.getItem('partitura.ouvido'),le=o=>{localStorage.setItem('partitura.ouvido',JSON.stringify(o));const l=U.ouLe();localStorage.setItem('partitura.ouvido',bom);return l};
 const v=le({dia:'2026-12-18',seq:3});ok('dado antigo vira calendário',v.ds.join()=='2026-12-16,2026-12-17,2026-12-18',v.ds.join());
 const x=le({dia:'2026-99-99',fg:'<b>',seq:3,ds:['2026-12-01','2026-12-01','<img src=x onerror=alert(1)>',7,null,'2026-13-40','2026-11-30']});ok('adulterado',x.dia==''&&x.fg==''&&x.ds.join()=='2026-11-30,2026-12-01',JSON.stringify(x));
 ok('lista gigante',le({ds:Array(5000).fill(hoje)}).ds.length==1);const N=await import('./js/novidades.js');N.NOV_10.passos.forEach(p=>p.fn());ok('novidades',N.NOV_10.passos.length==3&&!$('pOuvido').hidden);
 return falhas};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0,ruim=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails){ruim++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}return r.result?.result?.value};
 const roda=async(n,F)=>{const f=await ev(`(${fonte(F)})()`);console.log(n,Array.isArray(f)&&!f.length?'ok':'FALHA '+JSON.stringify(f));if(!Array.isArray(f)||f.length)ruim++};
 const vai=async()=>{await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/?semvinheta`});for(let i=0;i<80;i++){await sleep(250);if(await ev("document.readyState=='complete'&&!!window.__OU"))break}await sleep(1000)}; // espera o app ficar pronto (tempo fixo falhava com o PC ocupado)
 await vai();await roda('treino do dia',F1);
 if(CAP){fs.mkdirSync(CAP,{recursive:true});
  for(const[w,h,mob,tema,on,alvo,nm]of[[375,780,true,'light',0,'ouDia','dia-convite'],[375,780,true,'light',0,'ouHD','dia-calendario'],[375,780,true,'dark',1,'ouDia','dia-andando-escuro']]){await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:tema}]});
   await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:mob});await ev(`(()=>{if(!!window.__OU.OU.dia!=${!!on})document.getElementById('ouDiaB').click();document.getElementById('ouHD').open=!${on};document.getElementById('${alvo}').scrollIntoView({block:'${alvo=='ouHD'?'start':'center'}'})})()`);await sleep(400);
   const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(CAP,nm+'.png'),Buffer.from(s.result.data,'base64'))}}
 await vai();await roda('página recarregada',F2);
 if(errs.length){ruim++;console.log('ERROS',errs)}csp.relata();console.log(ruim?'COM FALHA':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(ruim?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
