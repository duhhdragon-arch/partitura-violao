// Acrescentar nota e mudar duração na Melodia (14/12/2026). Na demo do piano com a IA: tocar num espaço vazio da pauta de
// cima abre "Nova nota" com o tempo do toque e a altura da linha (Sol4 na 2ª linha); Aplicar acrescenta (colorida);
// Cancelar não acrescenta; durações além da próxima nota ficam desligadas; mudar a duração e "+ Nota junto" numa nota;
// tocar na clave de fá cria nota grave nela (sf 1); tocar perto de uma nota que já existe abre ela; console e CSP limpos.
// Uso: node testes/teste26.js <pasta que contém partitura-violao/> <porta do Chrome headless> [captura.png]
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4];
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json','.bin':'application/octet-stream'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FASE=async function(){const P=window.__P,st=P.st,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};let falhas=0;
 const ok=(c,k,txt)=>{if(!c)falhas++;out[k]=(c?'ok    ':'FALHA ')+txt};
 $('tbF').click();await esp(200);if(st.ins!='piano'){P.setIns('piano');await esp(1500)}P.setMode('melodia');let k=0;while((!st.BP||P.BPS.busy)&&k++<600)await esp(100);await esp(300);
 ok(!!st.BP,'ia',`IA leu ${st.BP?st.BP.length:0} notas`);
 // clica no espaço vazio do compasso b, pauta s, no tempo pos, no passo diatônico k (linha de baixo = base)
 const toca=(b,s,pos,passo)=>{const h=document.querySelector(`.ehit[data-b="${b}"][data-s="${s}"]`),sv=h.ownerSVGElement,ct=sv.getScreenCTM();
  const x=+h.dataset.x+pos*+h.dataset.st,y=+h.dataset.y-(passo-+h.dataset.bs)*8/2,pt=new DOMPoint(x,y).matrixTransform(ct);
  const alvo=document.elementFromPoint(pt.x,pt.y);(alvo||h).dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:pt.x,clientY:pt.y}));return alvo};
 const cima=b=>st.A.bars[b].notes.filter(o=>o.sf!==1);
 // acha um meio tempo livre na pauta de cima do compasso 1 (tela de 1 compasso: pega o 1º com folga)
 let b=0,pos=-1;for(b=0;b<st.A.bars.length&&pos<0;b++){const ps=cima(b).map(o=>o.pos);for(let p=0;p<st.bpb;p+=.5)if(!ps.some(q=>Math.abs(q-p)<.25)){pos=p;break}}b--;
 if(pos<0){out.livre='sem espaço livre na demo';return JSON.stringify({...out,falhas:1})}
 const n0=st.A.bars[b].notes.length;
 toca(b,0,pos,32);await esp(150); // passo 32 = 2ª linha da clave de sol = Sol4 (Mi4 = 30)
 const lim=[...document.querySelectorAll('#nkD button')].map(x=>x.dataset.f+(x.disabled?'x':'')).join(' ');
 ok($('nk').open&&/^Nova nota/.test($('nkT').textContent)&&$('nkN').textContent=='G4'&&$('nkDel').hidden,'abre',`"${$('nkT').textContent}" nota ${$('nkN').textContent} (esperado G4) · apagar escondido=${$('nkDel').hidden} · durações ${lim}`);
 document.querySelector('#nk button[value="cancel"]').click();await esp(150);
 ok(st.A.bars[b].notes.length==n0,'cancela',`Cancelar: ${st.A.bars[b].notes.length} notas (antes ${n0})`);
 toca(b,0,pos,32);await esp(150);document.querySelector('#nkP [data-d="1"]').click();document.querySelector('#nk button[value="ok"]').click();await esp(200);
 const nv=st.A.bars[b].notes.find(o=>o.pos==pos&&o.sf!==1);
 ok(nv&&nv.m==68&&nv.ed&&st.A.bars[b].notes.length==n0+1&&st.ntSalvo,'aplica',`nova: pos ${nv&&nv.pos} m ${nv&&nv.m} (esperado 68, Sol♯4) dur ${nv&&nv.dur} ed=${nv&&nv.ed} guardada=${!!st.ntSalvo} · msg "${$('msg').textContent}"`);
 // abrir a nota nova pelo toque perto dela: abre a existente
 toca(b,0,pos,30);await esp(150);ok(/^Compasso/.test($('nkT').textContent)&&$('nkN').textContent=='G#4','abreExist',`tocar no mesmo tempo abre a nota: "${$('nkT').textContent}" ${$('nkN').textContent}`);
 // duração: a maior permitida; + nota junto
 const bt=[...document.querySelectorAll('#nkD button')].filter(x=>!x.disabled),mx=bt[bt.length-1];mx.click();$('nkAdd').click();await esp(50);
 const jun=$('nkN').textContent;document.querySelector('#nk button[value="ok"]').click();await esp(200);
 const nv2=st.A.bars[b].notes.find(o=>o.pos==pos&&o.sf!==1),prox=cima(b).filter(o=>o.pos>pos).map(o=>o.pos);
 const limEsp=Math.min(st.bpb,...prox)-pos;
 ok(nv2&&nv2.dur==+mx.dataset.f&&nv2.dur<=limEsp&&nv2.ms.join()=='68,72'&&jun=='C5','dura',`duração ${nv2&&nv2.dur} (até a próxima: ${limEsp}) · notas ${nv2&&nv2.ms} (esperado 68,72; nova junto ${jun})`);
 // clave de fá: passo 18 (linha de baixo) = Sol2
 const nf0=st.A.bars[b].notes.filter(o=>o.sf===1).length;let pf=-1;const pss=st.A.bars[b].notes.filter(o=>o.sf===1).map(o=>o.pos);for(let p=0;p<st.bpb;p+=.5)if(!pss.some(q=>Math.abs(q-p)<.25)){pf=p;break}
 if(pf>=0){toca(b,1,pf,18);await esp(150);const nmF=$('nkN').textContent;document.querySelector('#nk button[value="ok"]').click();await esp(200);
  const f=st.A.bars[b].notes.find(o=>o.sf===1&&o.pos==pf);ok(f&&f.m==43&&nmF=='G2','fa',`clave de fá: ${nmF} m ${f&&f.m} sf ${f&&f.sf}`)}else out.fa='sem espaço livre na clave de fá (pulado)';
 const cor=document.querySelectorAll('#score g[style*="--acc"]').length;ok(cor>=2,'cor',`${cor} notas coloridas na pauta`);
 // transposição não muda a altura guardada
 $('tU').click();await esp(150);const t1=st.A.bars[b].notes.find(o=>o.pos==pos&&o.sf!==1).ms.join();$('tD').click();await esp(150);ok(t1=='68,72','transp',`com +½ a nota guardada continua ${t1}`);
 return JSON.stringify({...out,falhas})};
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 await cmd('Emulation.setDeviceMetricsOverride',{width:1000,height:900,deviceScaleFactor:1,mobile:false});
 await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/?semvinheta'});await sleep(3000);
 const r=await cmd('Runtime.evaluate',{expression:`(${FASE.toString()})()`,awaitPromise:true,returnByValue:true});
 if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);
 let o={falhas:1};try{o=JSON.parse(r.result.result.value);for(const[k,x]of Object.entries(o))console.log(' '+k.padEnd(10),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}
 if(CAP){await cmd('Emulation.setDeviceMetricsOverride',{width:375,height:780,deviceScaleFactor:2,mobile:true});await sleep(600);
  await cmd('Runtime.evaluate',{expression:`document.querySelector('.nhit').dispatchEvent(new MouseEvent('click',{bubbles:true}))`});await sleep(500);
  const s=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(CAP,Buffer.from(s.result.data,'base64'));console.log(' captura em',CAP)}
 if(errs.length)console.log('ERROS',errs);csp.relata();console.log(o.falhas||errs.length?'FALHOU':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
