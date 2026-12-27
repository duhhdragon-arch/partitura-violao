// Violão e guitarra (25/12/2026): braço no treino de ouvido, acordes desenhados, tablatura na folha, escolha de corda,
// instrumento Guitarra, guardar e reabrir, dado adulterado, Novidades, largura, CSP limpa.
// Uso: node testes/teste38.js <pasta que contém partitura-violao/> <porta do Chrome headless> [pasta das capturas] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4],WEB=8790;
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const COMUM=`const U=window.__OU,OU=U.OU,P=window.__P,st=P.st,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),falhas=[],pc=m=>((m%12)+12)%12;
 const ok=(n,c,x='')=>{if(!c)falhas.push(n+' '+x)},casa=m=>document.querySelector('#ouK button[data-m="'+m+'"]'),COR=[40,45,50,55,59,64];
 const tab=()=>[...document.querySelectorAll('.tbn')].map(t=>t.textContent).join(' ');`;
const TREINO=async function(){/*COMUM*/
 $('tbO').click();await esp(100);$('ouEx').querySelector('[data-e=int]').click();
 ok('escolha à vista, teclado de padrão',!$('ouAj').hidden&&$('ouRe').offsetHeight>0&&U.ouIns()=='kbd'&&!!document.querySelector('#ouK .ouW'));
 $('ouRe').querySelector('[data-r=violao]').click();ok('guardou',localStorage.getItem('partitura.responder')=='violao');
 for(const[e,n]of[['int',0],['int',1],['int',2],['fra',0],['fra',1],['fra',2]]){$('ouEx').querySelector('[data-e='+e+']').click();$('ouNv').querySelector('[data-n="'+n+'"]').click();
  for(let i=0;i<60;i++){if(OU.n>=10&&OU.feito||OU.alvo&&!OU.feito){OU.alvo=null;OU.feito=false;OU.n=0}$('ouGo').click();const F=[...document.querySelectorAll('#ouK .ouF')];
   if(F.length!=30||OU.alvo.some(m=>!casa(m))||!document.querySelectorAll('#ouK .ref').length||[...document.querySelectorAll('#ouK .ref')].some(b=>+b.dataset.m!=OU.alvo[0])){ok('exercício cabe no braço '+e+n,false,OU.alvo.join());break}
   OU.alvo.slice(1).forEach(m=>casa(m).click());if(!OU.ok){ok('responder pelo braço '+e+n,false,OU.alvo.join()+' '+OU.resp.join());break}}}
 ok('cordas certas',[...document.querySelectorAll('#ouK .ouF')].every((b,i)=>+b.dataset.m==COR[5-Math.floor(i/5)]+i%5));
 // o LUGAR na tela: cada corda numa linha, cada casa numa coluna (a bolinha da casa 3 já empurrou os botões uma vez)
 const lugar=()=>{const F=[...document.querySelectorAll('#ouK .ouF')].map(b=>b.getBoundingClientRect());return F.length==30&&F.every((r,i)=>Math.abs(r.top-F[i-i%5].top)<1&&Math.abs(r.left-F[i%5].left)<1&&(i<5||r.top>F[i-5].top+20)&&(i%5==0||r.left>F[i-1].left+20))};
 OU.alvo=null;OU.feito=false;OU.n=0;$('ouGo').click();ok('casas no lugar',lugar());OU.alvo=[72,84];U.ouTeclas();ok('casas no lugar, mais acima no braço',lugar()&&!document.querySelector('#ouK .so')&&!!casa(OU.alvo[1]),OU.alvo.join());
 // Esbarrei
 $('ouEx').querySelector('[data-e=int]').click();$('ouNv').querySelector('[data-n="0"]').click();$('ouGo').click();OU.alvo=[60,64];OU.resp=[0];U.ouTeclas();casa(65).click();ok('Esbarrei aparece',!$('ouEsb').hidden&&OU.erros==1);$('ouEsbB').click();ok('Esbarrei desfaz',OU.erros==0);
 // trocar no meio: mesma pergunta no teclado e de volta
 $('ouAjB').click();$('ouRe').querySelector('[data-r=kbd]').click();ok('volta o teclado no meio',!!document.querySelector('#ouK .ouW')&&!$('ouK').classList.contains('br')&&!!casa(OU.alvo[0]));
 $('ouRe').querySelector('[data-r=guitarra]').click();ok('guitarra',document.querySelectorAll('#ouK .ouF').length==30&&!!casa(OU.alvo[0]));casa(64).click();ok('acertou na guitarra',OU.ok);
 $('ouEx').querySelector('[data-e=prog]').click();$('ouNv').querySelector('[data-n="2"]').click();$('ouGo').click();await esp(200);ok('acordes desenhados',document.querySelectorAll('#ouG svg').length==6);
 const c=OU.alvo.slice(1);c.forEach(g=>$('ouG').querySelector('[data-g="'+g+'"]').click());ok('progressão pelos desenhos',OU.ok);$('ouVolt').click();await esp(200);return falhas};
const FOLHA=async function(){/*COMUM*/
 $('tbF').click();ok('sem Tablatura no teclado',$('mT').hidden);
 $('iG').click();await esp(2500);ok('guitarra escolhida',st.ins=='guitarra'&&$('insN').textContent=='Guitarra'&&!$('mT').hidden&&/Guitarra/.test($('ttl').textContent)&&localStorage.getItem('partitura.ins')=='guitarra');
 ok('demo: acordes',st.A.bars.length==8&&st.A.bars.map(b=>b.ch[0]?.t?.r).join()=='0,9,5,7,0,9,5,7'&&st.A.bpm==96,JSON.stringify(st.A.bars.map(b=>b.ch))+st.A.bpm);ok('desenhos na guitarra',/na guitarra/.test($('chd').textContent));
 // notas conhecidas no lugar das da IA (o leitor tem os testes dele)
 P.BPS.busy=false;const poe=(l)=>{st.BP=null;st.A.bars.forEach((b,i)=>{b.notes=(l[i]||[]).map(([pos,ms])=>({pos,dur:1,m:Math.max(...ms),ms}))})};
 st.BP=[];$('mT').click();await esp(300);ok('botão Tablatura',st.tab&&st.mode=='melodia'&&$('mT').getAttribute('aria-pressed')=='true'&&$('mM').getAttribute('aria-pressed')=='false'&&localStorage.getItem('partitura.tab')=='1');
 poe([[[0,[48]],[1,[50]],[2,[52]],[3,[53]]],[[0,[45,52,57,60,64]]]]);$('tU').click();$('tD').click();
 ok('casas certas',tab()=='3 0 2 3 0 2 2 1 0',tab());ok('6 linhas por sistema',document.querySelectorAll('.tbl').length==6*document.querySelectorAll('#score svg').length);
 $('tU').click();ok('transposta',tab().startsWith('4 1 3 4'),tab());$('tD').click();
 // corda escolhida: Ré3 na 5ª corda, casa 5
 const n=document.querySelector('.nhit[data-tab][data-n="1"]');n.dispatchEvent(new MouseEvent('click',{bubbles:true}));ok('toque no número abre',$('nk').open&&!$('nkCw').hidden&&/4ª corda, casa 0|4ª corda/.test($('nkC').textContent),$('nkC').textContent);
 $('nkC').querySelector('[data-c="1"]').click();$('nk').close('ok');await esp(200);ok('corda trocada',tab().split(' ')[1]=='5'&&st.ntSalvo.nt[0][1].cd[50]==1&&!st.A.bars[0].notes[1].ed,tab());
 $('tU').click();ok('escolha segue na transposição',tab().split(' ')[1]=='6',tab());$('tD').click();
 document.querySelector('.nhit[data-tab][data-n="1"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));$('nkP').querySelector('[data-d="1"]').click();$('nk').close('ok');await esp(200);ok('mudar a altura solta a corda',!st.A.bars[0].notes[1].cd&&st.A.bars[0].notes[1].ed&&st.A.bars[0].notes[1].m==51);
 poe([[[0,[41]]]]);st.tr=-3;$('tU').click();ok('fora do braço avisa',!$('tabA').hidden&&/1 nota/.test($('tabA').textContent),$('tabA').textContent);st.tr=0;poe([[[0,[48]],[1,[50]]]]);$('tU').click();$('tD').click();ok('aviso some',$('tabA').hidden);
 $('mM').click();ok('Melodia tira a tablatura',!tab()&&st.mode=='melodia');$('mT').click();$('mC').click();ok('Cifra sem tablatura',!tab());
 $('mT').click();$('iVz').click();await esp(1500);ok('voz sem tablatura',$('mT').hidden&&!tab());$('iV').click();await esp(2500);ok('violão lembra a tablatura',!$('mT').hidden&&$('mT').getAttribute('aria-pressed')=='true');return falhas};
const VOLTA=async function(){/*COMUM*/
 ok('voltou no violão com a escolha guardada',st.ins=='violao'&&st.tab&&U.ouIns()=='guitarra');localStorage.setItem('partitura.responder','<img>');return falhas};
const ADULT=async function(){/*COMUM*/
 ok('valor estranho ignorado: segue o instrumento',U.ouIns()=='violao');localStorage.setItem('partitura.responder','violao');
 const N=await import('./js/novidades.js');ok('novidades',N.NOV_19.id=='2026-12-25'&&N.NOV_19.passos.length==3);for(const p of N.NOV_19.passos){p.fn();await esp(250);document.querySelectorAll('dialog[open]').forEach(d=>d.close())}return falhas};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0,ruim=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails){ruim++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}return r.result?.result?.value};
 const roda=async(n,F)=>{const f=await ev(`(${fonte(F)})()`);console.log(n,Array.isArray(f)&&!f.length?'ok':'FALHA '+JSON.stringify(f));if(!Array.isArray(f)||f.length)ruim++};
 const vai=async()=>{await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/?semvinheta`});for(let i=0;i<80;i++){await sleep(250);if(await ev("document.readyState=='complete'&&!!window.__OU&&!!window.__P?.st.A"))break}await sleep(1000)};
 await vai();await roda('treino no braço',TREINO);await roda('folha e tablatura',FOLHA);await vai();await roda('recarregada',VOLTA);await vai();await roda('adulterado e novidades',ADULT);
 const foto=async n=>{await sleep(400);const l=await ev('document.documentElement.scrollWidth-innerWidth');if(l>0){ruim++;console.log('FALHA passa da largura',n,l)}if(CAP){fs.mkdirSync(CAP,{recursive:true});const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(CAP,n+'.png'),Buffer.from(s.result.data,'base64'))}};
 for(const[w,h,n]of[[375,780,'pe'],[800,380,'deitado'],[1200,800,'pc']]){await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<1000});await vai();
  await ev("document.getElementById('tbO').click();document.querySelector('#ouEx [data-e=int]').click()");await foto(n+'-ajustes');await ev("document.getElementById('ouGo').click()");await foto(n+'-braco');await ev("document.getElementById('ouVolt').click()");await sleep(300);
  await ev("document.querySelector('#ouEx [data-e=prog]').click();document.querySelector('#ouNv [data-n=\"2\"]').click();document.getElementById('ouGo').click()");await foto(n+'-acordes');await ev("document.getElementById('ouVolt').click()");await sleep(300);
  await ev("document.getElementById('tbF').click();(()=>{const st=__P.st;st.BP=[];document.getElementById('mT').click();const L=[[48],[50],[52],[53],[55],[57],[59],[60],[62],[64],[65],[67]];st.A.bars.forEach((b,i)=>{b.notes=i%4==3?[{pos:0,dur:4,m:67,ms:[43,47,50,55,59,67]}]:[0,1,2,3].map(p=>({pos:p,dur:1,m:L[i%4*4+p][0],ms:L[i%4*4+p]}))});document.getElementById('tU').click();document.getElementById('tD').click();document.getElementById('msg').textContent='';document.getElementById('mT').scrollIntoView()})()");await foto(n+'-tablatura');
  await ev("document.querySelector('.nhit[data-tab]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");await foto(n+'-corda');await ev("document.getElementById('nk').close();document.getElementById('insB').click()");await foto(n+'-instrumentos');await ev("document.getElementById('insD').close()")}
 if(CAP){const p=await cmd('Page.printToPDF',{printBackground:true});fs.writeFileSync(path.join(CAP,'folha.pdf'),Buffer.from(p.result.data,'base64'))}
 if(errs.length){ruim++;console.log('ERROS',errs)}csp.relata();console.log(ruim?'COM FALHA':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(ruim?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
