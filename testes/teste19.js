// Treino de ouvido (12/12/2026; placar por aproveitamento e teclado de 2 oitavas em 12/12/2026). Confere: sorteio (3000 por exercício e nível: intervalos do nível, faixa, frases sem nota
// repetida seguida, dentro da escala, saltos do nível); aba nova e microfone desligado ao sair dela; pontos 10/7/4/2, 4º erro
// mostra a resposta, toca de novo e vale 0; rodada de 10, recorde e dias seguidos guardados e de volta depois de recarregar;
// placar adulterado no localStorage não entra; resposta pelo microfone (simulado: notas de piano sintéticas direto no
// analisador), com a nota tocada durante o som do próprio app ignorada; capturas 375 e 1024 px.
// Uso: node testes/teste19.js <pasta que contém partitura-violao/> <porta do Chrome headless> [pasta das capturas] (perfil novo)
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4];
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const COMUM=`const U=window.__OU,OU=U.OU,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};
 const pc=m=>((m%12)+12)%12,tecla=m=>document.querySelector('#ouK button[data-m="'+m+'"]'),toca=ms=>ms.forEach(m=>{const b=tecla(m);if(!b)throw new Error('tecla fora da janela: '+m+' alvo='+OU.alvo);b.click()}),viz=m=>tecla(m+1)?m+1:m-1,
  placar=()=>$('ouAc').textContent+' · '+$('ouPc').textContent+' '+$('ouRc').textContent;
 const slots=()=>[...document.querySelectorAll('#ouSl .ouS')].map(s=>s.className.replace('ouS','').trim()||'vazio').join(',');`;
const FASE1=async function(){/*COMUM*/
 // 1) sorteio
 const MAI=[0,2,4,5,7,9,11],G={};
 for(const ex of['int','fra'])for(const nv of[0,1,2]){let ruim=0,ints=new Set(),lens=new Set(),mxs=0,mn=999,mx=0;
  for(let k=0;k<3000;k++){const a=U.ouSorteia(ex,nv);a.forEach(m=>{mn=Math.min(mn,m);mx=Math.max(mx,m)});lens.add(a.length);
   OU.ex=ex;OU.alvo=a;U.ouTeclas();if(a.some(m=>!tecla(m)))ruim++;if(document.querySelectorAll('#ouK .ouW').length!=15||document.querySelectorAll('#ouK .ouB').length!=10)ruim++;if(!tecla(a[0]).classList.contains('ref'))ruim++;
   if(ex=='int'){const d=a[1]-a[0];ints.add(d);if(nv==0&&![2,4,5,7,12].includes(d))ruim++;if(nv<2&&d<=0)ruim++;if(Math.abs(d)<1||Math.abs(d)>12)ruim++}
   else{for(let i=1;i<a.length;i++){if(a[i]==a[i-1])ruim++}
    const ok=[...Array(12).keys()].some(t=>a.every(m=>MAI.includes(((m-t)%12+12)%12)));if(!ok)ruim++;
    const t=a.map(m=>m),st=Math.max(...a.slice(1).map((m,i)=>Math.abs(m-a[i])));mxs=Math.max(mxs,st)}}
  G[ex+nv]='ruins='+ruim+' tamanhos='+[...lens].sort().join('/')+' faixa='+mn+'–'+mx+(ex=='int'?' intervalos='+[...ints].sort((x,y)=>x-y).join(','):' maior salto='+mxs+' st')}
 out.sorteio=JSON.stringify(G);OU.alvo=null;OU.ex='int';
 // 2) aba
 $('tbO').click();await esp(200);out.aba='painel visível='+!$('pOuvido').hidden+' aba='+sessionStorage.getItem('partitura.aba')+' | '+$('ouNvI').textContent;
 // 3) acerto de primeira
 OU.ex='int';OU.nv=0;$('ouGo').click();await esp(100);out.inicio='n='+OU.n+' alvo='+OU.alvo.length+' notas | slots='+slots()+' | botão='+$('ouGo').textContent+' tocando='+!!OU.toca;
 toca(OU.alvo);await esp(50);out.acerto='placar='+placar()+' (1 de 1 · 100%) | '+$('ouM').textContent+' | slots='+slots();
 // 4) 2 erros e acerto: vale 4 (a 1ª nota já vem dada; tocá-la de novo é ignorado)
 $('ouGo').click();await esp(50);{const a=OU.alvo,e=[viz(a[1])];toca(e);out.erro1=$('ouM').textContent;toca(e);toca([a[0],a[1]])}out.terceira='placar='+placar()+' (2 de 4 · 50%) | '+$('ouM').textContent;
 // 5) apagar nota (frase de 4: toca 2 erradas, apaga 1, completa certo)
 OU.ex='fra';$('ouGo').click();await esp(50);{const a=OU.alvo,w=[...document.querySelectorAll('#ouK .ouW')].map(b=>+b.dataset.m).find(m=>pc(m)!=pc(a[0])&&pc(m)!=pc(a[1]));toca([w]);out.apagar1='resp='+OU.resp.length+' apagar ativo='+!$('ouDel').disabled;$('ouDel').click();out.apagar='resp depois='+OU.resp.length;toca(a.slice(1))}OU.ex='int';
 // 6) 4 erros: mostra a resposta, toca de novo, 0 pontos
 $('ouGo').click();await esp(50);{const a=OU.alvo,e=[viz(a[1])],p0=OU.tt,c0=OU.ac;for(let i=0;i<4;i++)toca(e);OU.toca=null;await esp(900);
  out.quatroErros='tentativas +'+(OU.tt-p0)+' acertos +'+(OU.ac-c0)+' feito='+OU.feito+' slots='+slots()+' tocou de novo='+!!OU.toca+' | '+$('ouM').textContent}
 // 7) completa a rodada (6 de primeira)
 // oitava pela tela: tocar a própria 1ª tecla não conta; a de cima, sim
 $('ouGo').click();await esp(20);OU.alvo=[60,72];OU.resp=[0];U.ouTeclas();toca([60]);out.oitavaTela='resp depois da 1ª tecla='+OU.resp.length;toca([72]);out.oitavaTela+=' ok='+OU.ok;
 for(let i=0;i<5;i++){$('ouGo').click();await esp(20);toca(OU.alvo)}
 out.rodada='n='+OU.n+' placar='+placar()+' (9 de 15 · 60%) botão='+$('ouGo').textContent+' dias='+$('ouDs').textContent+' | '+$('ouFiA').textContent+' · '+$('ouFiC').textContent;
 out.guardado=localStorage.getItem('partitura.ouvido');
 // 8) frases, nível difícil: troca recomeça a rodada
 $('ouEx').querySelector('[data-e=fra]').click();$('ouNv').querySelector('[data-n="2"]').click();out.troca='n='+OU.n+' placar='+placar()+' | '+$('ouNvI').textContent;
 $('ouGo').click();await esp(50);out.frase=OU.alvo.length+' notas, slots='+slots();toca(OU.alvo);out.fraseAcerto='placar='+placar();
 // 9) progressões: sorteio, botões por nível, nomes no tom, acerto pelos botões
 {let ruim=0;for(const nv of[0,1,2]){const P=[[0,3,4],[0,1,3,4,5],[0,1,2,3,4,5]][nv];for(let k=0;k<2000;k++){const g=U.ouSorteia('prog',nv);if(g.length!=4||g[0]!==0||g.some(x=>!P.includes(x))||g.some((x,i)=>i&&x===g[i-1]))ruim++}}out.sorteioProg='ruins='+ruim}
 $('ouEx').querySelector('[data-e=prog]').click();$('ouNv').querySelector('[data-n="0"]').click();$('ouGo').click();await esp(50);
 const gb=()=>[...document.querySelectorAll('#ouG button')].map(b=>b.textContent).join(' ');
 out.prog='tom='+$('ouTom').textContent+' | botões='+gb()+' | teclas escondidas='+$('ouK').hidden+' | slots='+slots();
 const tg=gs=>gs.forEach(g=>document.querySelector('#ouG button[data-g="'+g+'"]').click());
 tg(OU.alvo.slice(1));out.progAcerto='placar='+placar()+' | '+$('ouM').textContent;
 OU.ton=10;out.nomesSib=[0,1,2,3,4,5].map(g=>U.ouAcNome(g)).join(' ')+' | Mi: '+[0,1,2,3,4,5].map(g=>U.ouAcNome(g,4)).join(' ');
 $('ouNv').querySelector('[data-n="2"]').click();$('ouGo').click();await esp(50);out.progDificil='botões='+gb();
 return JSON.stringify(out)};
const FASE2=async function(){/*COMUM*/
 out.voltou='aba='+(!$('pOuvido').hidden)+' ex='+OU.ex+' nv='+OU.nv+' | recorde int0='+JSON.parse(localStorage.getItem('partitura.ouvido')).ap.int0+' tela='+placar()+' dias='+$('ouDs').textContent;
 // placar adulterado
 const bom=localStorage.getItem('partitura.ouvido');localStorage.setItem('partitura.ouvido',JSON.stringify({rec:{int0:50},ap:{int0:'<img src=x onerror=alert(1)>',fra2:99999,x:5,int1:37.6},dia:'ontem',seq:-3,ex:'zzz',nv:7}));
 const L=U.ouLe();out.adulterado=JSON.stringify(L)+' ex='+OU.ex+' nv='+OU.nv;localStorage.setItem('partitura.ouvido',bom);
 // microfone simulado
 OU.fakeIn=ctx=>{const g=ctx.createGain();window.__mic=g;return g};
 const nota=(m,t,d=.45,v=.4)=>{const c=OU.ctx,f=440*2**((m-69)/12),g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.01,t+d);g.connect(window.__mic);
  [1,.5,.3,.15].forEach((a,h)=>{const o=c.createOscillator(),k=c.createGain();o.frequency.value=f*(h+1);k.gain.value=a;o.connect(k);k.connect(g);o.start(t);o.stop(t+d+.05)})};
 OU.ex='int';OU.nv=1;$('ouMic').click();for(let i=0;i<50&&!OU.mic;i++)await esp(50);out.micLigou='mic='+OU.mic+' botão='+$('ouMicT').textContent+' pressed='+$('ouMic').getAttribute('aria-pressed');
 if(!OU.mic){out.micFalhou=$('ouM').textContent+' | ctx='+!!OU.ctx;return JSON.stringify(out)}
 $('ouGo').click();await esp(30);const a=OU.alvo;
 // durante o som do app: nota errada que tem de ser ignorada
 nota(a[0]+1,OU.ctx.currentTime+.05);await esp(700);out.surdo='notas aceitas durante o som do app='+(OU.resp.length-1)+' (a 1ª já vem dada)';
 await esp(Math.max(0,OU.surdo-performance.now())+100);
 const t=OU.ctx.currentTime+.05;nota(a[0],t);nota(a[1],t+.55);await esp(1500);
 out.micResposta='resp='+OU.resp.join(',')+' alvo='+a.map(pc).join(',')+' placar='+placar()+' | '+$('ouM').textContent;
 // frase pelo microfone (5 notas)
 if(!OU.feito)out.aviso='o intervalo anterior não terminou';OU.feito=true;OU.ex='fra';OU.nv=2;$('ouGo').click();await esp(30);const b=OU.alvo;await esp(Math.max(0,OU.surdo-performance.now())+100);
 {const t0=OU.ctx.currentTime+.05;b.forEach((m,i)=>nota(m+(i%2?12:0),t0+i*.5))}await esp(3200); // notas alternadas uma oitava acima: também vale
 out.micFrase='resp='+OU.resp.join(',')+' alvo='+b.map(pc).join(',')+' | '+$('ouM').textContent;
 // intervalo de oitava (Dó4 → Dó5): a mesma nota, uma oitava acima, tem de contar como a 2ª
 OU.ex='int';$('ouGo').click();await esp(30);OU.alvo=[60,72];OU.resp=[0];await esp(Math.max(0,OU.surdo-performance.now())+100);
 {const t0=OU.ctx.currentTime+.05;nota(60,t0);nota(72,t0+.6)}await esp(1600);
 out.micOitava='resp='+OU.resp.join(',')+' feito='+OU.feito+' | '+$('ouM').textContent;
 // garante a sequência certa entre os passos
 if(!OU.feito){OU.resp=[];}
 // progressões pelo microfone: 12 tons, nível difícil (6 acordes possíveis), acorde de piano com baixo na 2ª oitava e
 // tríade invertida entre G3 e F#4 (outra posição que a do app), 1,1 s cada
 {OU.feito=true;$('ouEx').querySelector('[data-e=prog]').click();$('ouNv').querySelector('[data-n="2"]').click();let ok=0,tot=0;const det=[];
  const acorde=(g,t)=>{if(!U.OU_GR[g])throw new Error('grau '+g+' alvo='+JSON.stringify(OU.alvo)+' ex='+OU.ex+' feito='+OU.feito+' n='+OU.n);const r=(OU.ton+U.OU_GR[g].iv)%12,tr=[0,U.OU_GR[g].mi?3:4,7].map(i=>{const p=(r+i)%12;return 55+((p-7+12)%12)});nota(36+r,t,1.05,.25);tr.forEach(m=>nota(m,t,1.05,.15))};
  out.antesProg='ex='+OU.ex+' nv='+OU.nv+' alvo='+JSON.stringify(OU.alvo)+' feito='+OU.feito;if(OU.ex!='prog')return JSON.stringify(out);
  // OU.n=0: a rodada acabaria no 10º (e o microfone desliga no fim da rodada)
  for(let k=0;k<12;k++){OU.n=0;$('ouGo').click();await esp(30);OU.ton=k;OU.resp=[0];const b=OU.alvo;if(k)$('ouOuv').click(); /* 1ª inteira; nas outras, Parar: não espera 12 s de som cada */ await esp(Math.max(0,OU.surdo-performance.now())+100);
   const t0=OU.ctx.currentTime+.05;b.slice(1).forEach((g,i)=>acorde(g,t0+i*1.1));await esp(3700);tot++;
   if(OU.ok)ok++;else det.push('tom '+k+': '+b.join('')+' → '+OU.resp.join(''));if(!OU.feito)OU.feito=true}
  out.micProg=ok+' de '+tot+' certos'+(det.length?' | '+det.join('; '):'')}
 // sair da aba desliga o microfone
 const ms=OU.ms;$('tbT').click();await esp(300);out.saiu='mic='+OU.mic+' trilhas encerradas='+ms.getTracks().every(t=>t.readyState==='ended');
 $('tbO').click();await esp(200);return JSON.stringify(out)};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 for(const[n,F]of[['fase 1',FASE1],['fase 2 (página recarregada)',FASE2]]){await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/?semvinheta'});for(let i=0;i<80;i++){await sleep(250);if((await cmd("Runtime.evaluate",{expression:"document.readyState=='complete'&&!!window.__OU",returnByValue:true})).result?.result?.value)break}await sleep(1000);
  const r=await cmd('Runtime.evaluate',{expression:`(${fonte(F)})()`,awaitPromise:true,returnByValue:true});
  if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);console.log('==',n);
  try{const o=JSON.parse(r.result.result.value);for(const[k,x]of Object.entries(o))console.log(' '+k.padEnd(13),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}}
 if(CAP){fs.mkdirSync(CAP,{recursive:true});
  await cmd('Runtime.evaluate',{expression:`(async()=>{const U=window.__OU,$=id=>document.getElementById(id);$('ouEx').querySelector('[data-e=prog]').click();$('ouNv').querySelector('[data-n="1"]').click();$('ouGo').click();await new Promise(r=>setTimeout(r,80));document.querySelector('#ouG button[data-g="'+U.OU.alvo[1]+'"]').click();U.OU.toca=null})()`,awaitPromise:true});
  for(const[w,h,mob,nm]of[[375,780,true,'ouvido-375.png'],[1024,900,false,'ouvido-1024.png']]){await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:mob});await sleep(500);
   const s=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(CAP,nm),Buffer.from(s.result.data,'base64'))}
  for(const esc of[true]){await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});await cmd('Emulation.setDeviceMetricsOverride',{width:375,height:780,deviceScaleFactor:1,mobile:true});await sleep(400);
   const s=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(CAP,'ouvido-375-escuro.png'),Buffer.from(s.result.data,'base64'))}
  console.log(' capturas em',CAP)}
 if(errs.length)console.log('ERROS',errs);csp.relata();ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
