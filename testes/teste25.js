// Tipos de acorde novos na tela (14/12/2026): a janela de correção tem sus4, 9, dim e o Baixo (C/E); o nome aparece na
// pauta e no quadro "Acordes desta música" (teclas começando no baixo), o cartão toca, o MIDI leva o marcador e o baixo
// trocado no canal dos acordes; o MusicXML leva a cifra com o baixo; no violão o cartão mostra a forma; console e CSP limpos.
// Uso: node testes/teste25.js <pasta que contém partitura-violao/> <porta do Chrome headless> [captura.png]
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4];
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FASE=async function(){const P=window.__P,st=P.st,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};let falhas=0;
 const ok=(c,k,txt)=>{if(!c)falhas++;out[k]=(c?'ok    ':'FALHA ')+txt};
 $('tbF').click();await esp(200);
 const abre=(b,p)=>{const h=document.querySelector(`.hit[data-b="${b}"][data-p="${p}"]`);h.dispatchEvent(new MouseEvent('click',{bubbles:true}))};
 abre(1,0);await esp(100);
 const tipos=[...document.querySelectorAll('#pkQ button')].map(b=>b.textContent).join(',');
 ok($('pk').open&&tipos=='Maior,Menor,7,m7,sus4,9,dim'&&$('pkB').options.length==13&&$('pkB').value=='','janela',`aberta=${$('pk').open} tipos=${tipos} baixo: ${$('pkB').options.length} opções, valor "${$('pkB').value}"`);
 document.querySelector('#pkQ [data-q="4"]').click();await esp(50);const n1=$('pkN').textContent;
 $('pkB').value='4';$('pkB').dispatchEvent(new Event('change'));await esp(50);const n2=$('pkN').textContent;
 $('pkB').value='9';$('pkB').dispatchEvent(new Event('change'));await esp(50);const n3=$('pkN').textContent,v3=$('pkB').value;
 $('pkB').value='4';$('pkB').dispatchEvent(new Event('change'));await esp(50);
 ok(n1=='Asus4'&&n2=='Asus4/E'&&n3=='Asus4'&&v3=='','nome',`sus4: ${n1} · baixo Mi: ${n2} · baixo = tônica: ${n3} (seletor volta a "${v3}")`);
 document.querySelector('#pk button[value="ok"]').click();await esp(200);
 const t=st.A.bars[1].ch[0].t,pauta=[...document.querySelectorAll('#score text')].map(x=>x.textContent).filter(s=>/sus4/.test(s));
 ok(t.r==9&&t.qi==4&&t.bx==4&&pauta.includes('Asus4/E'),'aplicado',`guardado r=${t.r} qi=${t.qi} bx=${t.bx} · na pauta: ${pauta.join(',')}`);
 // 9 e dim em outros compassos
 abre(2,0);await esp(80);document.querySelector('#pkQ [data-q="5"]').click();document.querySelector('#pk button[value="ok"]').click();await esp(150);
 abre(3,0);await esp(80);[...document.querySelectorAll('#pkR button')].find(b=>b.textContent=='B').click();document.querySelector('#pkQ [data-q="6"]').click();document.querySelector('#pk button[value="ok"]').click();await esp(150);
 const cards=[...document.querySelectorAll('#chd .cc')].map(c=>c.querySelector('b').textContent);
 const cE=[...document.querySelectorAll('#chd .cc')].find(c=>c.querySelector('b').textContent=='Asus4/E');
 const teclas=cE?[...cE.querySelectorAll('circle.kon')].length:0,info=cE?cE.querySelector('small').textContent:'';
 ok(cards.includes('Asus4/E')&&cards.includes('F9')&&cards.includes('Bdim')&&teclas==3&&/baixo E/.test(info),'cartões',`${cards.join(' ')} · Asus4/E: ${teclas} teclas, "${info}"`);
 // o cartão toca (baixo E no grave)
 let tocou=null;const k0=P.kb;try{cE.click()}catch(e){tocou='erro '+e}await esp(100);ok(!tocou,'toca','cartão tocou sem erro');
 // MIDI: marcador e baixo
 let blob=null;const cou=URL.createObjectURL;URL.createObjectURL=b=>{blob=b;return cou.call(URL,b)};
 $('midi').click();await esp(200);const by=new Uint8Array(await blob.arrayBuffer());URL.createObjectURL=cou;
 const txt=new TextDecoder().decode(by),temM=['Asus4/E','F9','Bdim'].every(s=>txt.includes(s));
 // nota 40 (Mi2) ligada no canal 3 (0x92)
 let baixoE=false;for(let i=0;i+2<by.length;i++)if(by[i]==0x92&&by[i+1]==40&&by[i+2]>0){baixoE=true;break}
 ok(temM&&baixoE,'midi',`marcadores Asus4/E, F9, Bdim: ${temM} · baixo Mi2 no canal dos acordes: ${baixoE}`);
 // MusicXML: arquivo .musicxml com a cifra Asus4/E (kind sus4, baixo E)
 {let bl=null;const c2=URL.createObjectURL;URL.createObjectURL=b=>{bl=b;return c2.call(URL,b)};$('mxml').click();await esp(200);URL.createObjectURL=c2;
  const x=bl?await bl.text():'',ac=/<root-step>A<\/root-step><\/root><kind text="sus4">suspended-fourth<\/kind><bass><bass-step>E<\/bass-step>/.test(x);
  ok(x.startsWith('<?xml')&&ac&&/MuseScore/.test($('msg').textContent),'musicxml',`${x.length} caracteres, Asus4/E como cifra: ${ac} · msg: ${$('msg').textContent}`)}
 // transpor +2: B/F#? (Asus4/E → Bsus4/F#)
 $('tU').click();await esp(50);$('tU').click();await esp(150);
 const pT=[...document.querySelectorAll('#score text')].map(x=>x.textContent).filter(s=>/sus4/.test(s));
 ok(pT.includes('Bsus4/F#'),'transpor',`+1 tom: ${pT.join(',')}`);$('tD').click();$('tD').click();await esp(150);
 // violão: cartão com a forma
 P.setIns('violao');await esp(1500);
 return JSON.stringify({...out,falhas})};
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/?semvinheta'});await sleep(3000);
 const r=await cmd('Runtime.evaluate',{expression:`(${FASE.toString()})()`,awaitPromise:true,returnByValue:true});
 if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);
 let o={falhas:1};try{o=JSON.parse(r.result.result.value);for(const[k,x]of Object.entries(o))console.log(' '+k.padEnd(10),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}
 // violão: algum cartão desenhou o diagrama (depois da reanálise da demo, os acordes podem mudar; basta ter svg de violão)
 const v=await cmd('Runtime.evaluate',{expression:`document.querySelectorAll('#chd svg[aria-label="Posição no violão"]').length`,returnByValue:true});console.log(' violão    ',v.result.result.value,'diagramas');
 if(CAP){await cmd('Emulation.setDeviceMetricsOverride',{width:375,height:780,deviceScaleFactor:2,mobile:true});await cmd('Runtime.evaluate',{expression:`window.__P.setIns('piano')`});await sleep(1500);
  await cmd('Runtime.evaluate',{expression:`document.querySelector('.hit[data-b="1"][data-p="0"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));document.querySelector('#pkQ [data-q="4"]').click();document.getElementById('pkB').value='4';document.getElementById('pkB').dispatchEvent(new Event('change'))`});await sleep(500);
  const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(CAP,Buffer.from(s.result.data,'base64'));console.log(' captura em',CAP)}
 if(errs.length)console.log('ERROS',errs);csp.relata();console.log(o.falhas||errs.length||!v.result.result.value?'FALHOU':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
