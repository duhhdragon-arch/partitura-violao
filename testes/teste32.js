// Duas telas da aba Ouvido (20/12/2026): escolher × treinar. Confere: o que aparece em cada momento; cartão abre sem começar, com os
// Ajustes à vista; Voltar do celular, seta, voltar e entrar rápido, histórico do navegador sem crescer; rodada pela metade
// continua; nível guardado por exercício (dado antigo e adulterado); semana e melhor no cartão; treino do dia pausa na escolha;
// toque duplo de verdade não pula o resultado; nada passa da largura; CSP limpa.
// Uso: node testes/teste32.js <pasta que contém partitura-violao/> <porta do Chrome headless> [pasta das capturas] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4],WEB=8786;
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
 const vis=id=>{const e=$(id);return !e.hidden&&e.getClientRects().length>0},ini=()=>vis('ouI')&&!vis('ouT')&&!vis('ouTop')&&OU.tela=='ini',tre=()=>vis('ouT')&&vis('ouTop')&&!vis('ouI')&&OU.tela=='tre',card=e=>$('ouEx').querySelector('[data-e='+e+']');
 const volta=async()=>{history.back();await esp(250)};
 $('tbO').click();await esp(200);ok('abre na escolha',ini()&&vis('ouDia')&&!vis('ouFo'));ok('título só na escolha',document.querySelector('#ouCd>h2').getClientRects().length>0);
 // cartão abre o treino sem começar, com Ajustes aberto; começar recolhe
 const h0=history.length;card('prog').click();ok('abre o treino',tre()&&!OU.alvo&&!OU.toca&&$('ouTt').textContent=='Progressões'&&document.activeElement==$('ouTt'));
 ok('título da escolha some',!document.querySelector('#ouCd>h2').getClientRects().length);ok('ajustes à vista antes',vis('ouNv')&&vis('ouRt'));ok('antes de começar',vis('ouGo')&&!vis('ouPl')&&!vis('ouSl')&&!vis('ouG')&&!vis('ouA')&&vis('ouH'));
 $('ouGo').click();ok('começou limpo',!vis('ouAj')&&vis('ouG')&&!vis('ouK')&&!vis('ouGo')&&vis('ouA')&&vis('ouPl')&&!vis('ouH')&&$('ouAjB').getAttribute('aria-expanded')=='false');
 $('ouAjB').click();ok('ajustes abrem no meio',vis('ouAj')&&!!OU.alvo&&OU.n==1);$('ouAjB').click();
 $('ouG').querySelector('button').focus();certo();ok('acertou: Próximo no lugar dos botões',vis('ouGo')&&!vis('ouG')&&!vis('ouDel')&&/Próximo/.test($('ouGo').textContent)&&document.activeElement==$('ouGo'));ok('barra',$('ouBr').style.width=='10%',$('ouBr').style.width);
 // voltar pelo celular no meio, continuar pelo mesmo cartão
 $('ouGo').click();ok('toca',!!OU.toca);const al=OU.alvo;await volta();ok('Voltar do celular',ini()&&!OU.toca&&document.activeElement==card('prog'));ok('diz continuar',/continuar, 2 de 10/.test($('ouI_prog').textContent),$('ouI_prog').textContent);
 card('prog').click();ok('continua',tre()&&OU.alvo===al&&OU.n==2);await esp(100);$('ouVolt').click();card('int').click();await esp(300);ok('voltar e entrar rápido fica no treino',tre()&&OU.ex=='int'&&OU.n==0);await volta();ok('e o Voltar ainda funciona',ini());
 for(let k=0;k<5;k++){card('fra').click();$('ouVolt').click();await esp(120)}ok('histórico do navegador não cresce',history.length<=h0+1,history.length-h0);
 // nível por exercício
 nivel('int',2);nivel('fra',1);nivel('prog',0);U.ouTela('ini');ok('nível de cada um',['int','fra','prog'].map(e=>$('ouI_'+e).textContent).join()=='Difícil,Médio,Fácil');card('int').click();ok('volta no nível',OU.nv==2&&$('ouNv').querySelector('[data-n="2"]').getAttribute('aria-pressed')=='true');ok('guardou',JSON.stringify(ls().nvs)=='{"int":2,"fra":1,"prog":0}',JSON.stringify(ls().nvs));
 // rodada completa: cartão de fim no lugar do Próximo, com o resultado; não recomeça sozinha
 fecha();ok('cartão de fim',vis('ouFi')&&!vis('ouGo')&&!vis('ouPl')&&vis('ouSl')&&vis('ouH')&&$('ouFiP').textContent=='100%'&&/10 acertos em 10/.test($('ouFiA').textContent)&&/Primeira rodada/.test($('ouFiC').textContent)&&!vis('ouFiG')&&document.activeElement==$('ouFiH'),$('ouFiC').textContent);
 await esp(900);ok('espera',vis('ouFi')&&OU.n==10);$('ouFiN').click();ok('nova rodada',!vis('ouFi')&&vis('ouPl')&&OU.n==1&&OU.tt==0);
 erra();erra();fecha();ok('compara',$('ouFiP').textContent=='83%'&&/17 pontos abaixo da rodada anterior \(100%\)\. O seu melhor é 100%/.test($('ouFiC').textContent)&&$('ouFiG').children.length==2&&$('ouFiG').lastChild.classList.contains('ouAg')&&$('ouFiG').firstChild.querySelector('i').offsetHeight>$('ouFiG').lastChild.querySelector('i').offsetHeight,$('ouFiC').textContent);
 $('ouFiN').click();fecha();ok('igualou',/17 pontos acima.*Igualou o seu melhor/.test($('ouFiC').textContent),$('ouFiC').textContent);
 $('ouNv').querySelector('[data-n="0"]').click();ok('trocar nível tira o cartão',!vis('ouFi')&&vis('ouGo'));$('ouNv').querySelector('[data-n="2"]').click();fecha();$('ouFiO').click();ok('outro treino',ini()&&!vis('ouFi'));
 ok('melhor no cartão',$('ouP_int').textContent=='100%');ok('semana',$('ouSem').children.length==7&&$('ouSem').lastChild.querySelector('.on')&&$('ouDs').textContent=='1'&&$('ouDsT').textContent=='dia de treino');
 // treino do dia: pausa na escolha, Continuar, Encerrar
 $('ouDiaB').click();ok('dia no treino',tre()&&vis('ouDia')&&$('ouDiaB').textContent=='Encerrar'&&!vis('ouAjB'));certo();$('ouVolt').click();const m=U.ouDiaMs();await esp(1100);ok('parado na escolha',ini()&&!!OU.dia&&U.ouDiaMs()==m&&$('ouDiaB').textContent=='Continuar');
 $('ouDiaB').click();await esp(1100);ok('continuou',tre()&&!!OU.dia&&OU.n==1&&U.ouDiaMs()<m-300);$('ouDiaB').click();ok('encerrou na escolha',ini()&&!OU.dia);
 return falhas};
const F2=async function(){/*COMUM*/
 $('tbO').click();await esp(200);ok('recarregou: escolha',OU.tela=='ini'&&!$('ouI').hidden&&$('ouT').hidden);ok('níveis voltam',JSON.stringify(OU.nvs)=='{"int":2,"fra":1,"prog":0}',JSON.stringify(OU.nvs));
 const bom=localStorage.getItem('partitura.ouvido'),le=o=>{localStorage.setItem('partitura.ouvido',JSON.stringify(o));U.ouLe();localStorage.setItem('partitura.ouvido',bom);return JSON.stringify(OU.nvs)};
 let v=le({ex:'int',nv:1,h:[{d:'2026-12-01',e:'prog',n:2,a:1,t:2},{d:'2026-12-02',e:'prog',n:0,a:1,t:2,f:'3>4'}]});ok('dado antigo: nível da última rodada',v=='{"int":1,"fra":0,"prog":2}',v);
 v=le({nvs:{int:'<img src=x onerror=alert(1)>',fra:7,prog:null,__proto__:1}});ok('adulterado',v=='{"int":0,"fra":0,"prog":0}',v);v=le({nvs:'x'});ok('adulterado 2',v=='{"int":0,"fra":0,"prog":0}',v);U.ouLe();
 return falhas};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0,ruim=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails){ruim++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}return r.result?.result?.value};
 const roda=async(n,F)=>{const f=await ev(`(${fonte(F)})()`);console.log(n,Array.isArray(f)&&!f.length?'ok':'FALHA '+JSON.stringify(f));if(!Array.isArray(f)||f.length)ruim++};
 const vai=async()=>{await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/?semvinheta`});for(let i=0;i<80;i++){await sleep(250);if(await ev("document.readyState=='complete'&&!!window.__OU"))break}await sleep(1000)}; // espera o app ficar pronto (tempo fixo falhava com o PC ocupado)
 await vai();await roda('duas telas',F1);
 // toque duplo de verdade: o 2º toque não pode apertar o Próximo que entrou no lugar da tecla
 await cmd('Emulation.setDeviceMetricsOverride',{width:375,height:780,deviceScaleFactor:1,mobile:true});
 const p=await ev("(async()=>{const O=__OU.OU,q=s=>document.querySelector(s);q('#ouEx [data-e=prog]').click();q('#ouNv [data-n=\"0\"]').click();q('#ouGo').click();O.alvo=[0,3,0,4];O.resp=[0,3,0];await new Promise(r=>setTimeout(r,500));const b=q('#ouG [data-g=\"4\"]');b.scrollIntoView({block:'center'});const c=b.getBoundingClientRect();return[c.x+c.width/2,c.y+c.height/2]})()");
 const toque=async()=>{for(const type of['mousePressed','mouseReleased'])await cmd('Input.dispatchMouseEvent',{type,x:p[0],y:p[1],button:'left',clickCount:1})};
 await toque();const g=await ev("(()=>{const c=document.getElementById('ouGo').getBoundingClientRect();return[c.x+c.width/2,c.y+c.height/2]})()");p[0]=g[0];p[1]=g[1];await toque();const d=await ev("[__OU.OU.n,__OU.OU.feito,__OU.OU.ok,document.elementFromPoint("+p+")?.id].join()");await sleep(450);await toque();const d2=await ev("[__OU.OU.n,__OU.OU.feito].join()");
 if(d!='1,true,true,ouGo'||d2!='2,false'){ruim++;console.log('FALHA toque duplo',d,'|',d2)}else console.log('toque duplo ok');
 if(CAP){fs.mkdirSync(CAP,{recursive:true});const q="const O=__OU.OU,U=__OU,$=id=>document.getElementById(id),dia=n=>U.ouMenos(U.ouHoje(),n);";
  await ev("(()=>{"+q+"U.PL.ds=[6,5,3,2,1].map(dia);U.PL.fg=dia(4);U.PL.dia=dia(1);U.PL.seq=5;U.PL.ap={int0:92,fra0:78,prog0:91};O.nvs={int:0,fra:0,prog:0};O.ex='int';O.nv=0;O.alvo=null;O.foco=null;O.n=0;U.ouTela('ini')})()");
  const passo={'1-escolher':"U.ouTela('ini')",'2-antes':"U.ouTela('ini');O.alvo=null;$('ouEx').querySelector('[data-e=prog]').click()",'3-respondendo':"if(O.tela!='tre'||O.ex!='prog'){U.ouTela('ini');O.alvo=null;$('ouEx').querySelector('[data-e=prog]').click()}O.n=2;O.ac=2;O.tt=3;O.alvo=null;$('ouGo').click();O.alvo=[0,4,5,3];O.ton=0;O.resp=[0];U.ouNota(4)",'4-acertou':"U.ouNota(5);U.ouNota(3)",'5-frase':"U.ouTela('ini');O.alvo=null;$('ouEx').querySelector('[data-e=fra]').click();$('ouGo').click();U.ouNota(((O.alvo[1]%12)+12)%12)",'6-dia':"U.ouTela('ini');$('ouDiaB').click()"};
  for(const[w,h,mob,tema]of[[375,780,true,'light'],[375,780,true,'dark'],[1024,860,false,'light']]){await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:tema}]});await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:mob});
   for(const[n,x]of Object.entries(passo)){await ev("(()=>{"+q+x+";scrollTo(0,0)})()");await sleep(350);const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(CAP,w+'-'+tema+'-'+n+'.png'),Buffer.from(s.result.data,'base64'));
    const l=await ev("document.documentElement.scrollWidth-innerWidth");if(l>0){ruim++;console.log('FALHA passa da largura',w,n,l)}}await ev("__OU.OU.dia&&document.getElementById('ouDiaB').click()")}
  await ev("localStorage.setItem('partitura.ouvido',JSON.stringify({nvs:{int:2,fra:1,prog:0},ex:'int',nv:2}))")}
 else await ev("document.querySelector('#ouNv [data-n=\"0\"]').click()");
 await vai();await roda('página recarregada',F2);
 if(errs.length){ruim++;console.log('ERROS',errs)}csp.relata();console.log(ruim?'COM FALHA':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(ruim?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
