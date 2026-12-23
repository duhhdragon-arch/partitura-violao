// Abrir arquivo MIDI no Chrome (23/12/2026). Pelo <input type=file> de verdade (DOM.setFileInputFiles), com perfil novo:
// 1) um .mid de duas mãos (C–Am–F–G, 96 bpm, formato 0 como o do Corda Viva) abre na Partitura: título = nome do arquivo,
//    subtítulo diz "arquivo MIDI", 8 compassos, acordes certos, e na Melodia as alturas são as do arquivo, SEM baixar a IA
//    (nenhum pedido a bp/); "Gravações" mostra "· MIDI";
// 2) recarregar a página reabre a última gravação com as notas exatas (guardadas no IndexedDB), ainda sem a IA;
// 3) .mid estragado: mensagem e a folha fica como estava; arquivo sem notas: mensagem; nome com HTML só como texto;
// 4) "Mostrar onde fica" da Novidade abre os Ajustes no Abrir arquivo; console e CSP limpos.
// Uso: node testes/teste34.js <pasta do app> <porta do Chrome headless>   (Chrome mudo e com perfil novo; porta web 8787)
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const root=path.resolve(process.argv[2]),port=+process.argv[3],WEB=+(process.env.PORTA||8787);
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const pedidos=[];
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);pedidos.push(u);if(!u.startsWith('/partitura-violao/')){r.writeHead(404);return r.end()}
 let p=path.resolve(path.join(root,u.slice('/partitura-violao/'.length)));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}
 fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// ---- o arquivo: duas mãos, como no teste33 ----
const vlq=n=>{const b=[n&127];while(n>>=7)b.unshift(128|(n&127));return b},u32=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255];
const faixa=ev=>{ev.sort((a,b)=>a.t-b.t);let t=0;const o=[];for(const e of ev){o.push(...vlq(e.t-t),...e.d);t=e.t}return[...o,0,0xff,0x2f,0]};
const smf=bytes=>Buffer.from([0x4d,0x54,0x68,0x64,...u32(6),0,0,0,1,1,0xe0,0x4d,0x54,0x72,0x6b,...u32(bytes.length),...bytes]);
const b=60/96,PROG=[[48,55,[64,67,72,67]],[45,52,[69,72,76,72]],[41,48,[69,72,77,72]],[43,50,[67,71,74,71]]],ev=[{t:0,d:[0xff,0x51,3,0x07,0xa1,0x20]},{t:0,d:[0xc0,0]}],esp=[];
let s=7;const rnd=()=>(s=(s*1664525+1013904223)>>>0)/4294967296,j=()=>(rnd()-.5)*.03,tq=x=>Math.round(x*960);
for(let c=0;c<8;c++){const[ba,qu,mel]=PROG[c%4],c0=.3+c*4*b;
 for(const h of[0,2])for(const m of[ba,qu]){const t0=c0+h*b+j();ev.push({t:tq(t0),d:[0x90,m,70]},{t:tq(t0+1.9*b),d:[0x80,m,0]});esp.push(m)}
 mel.forEach((m,k)=>{const t0=c0+k*b+j();ev.push({t:tq(t0),d:[0x90,m,85+Math.round(rnd()*30)]},{t:tq(t0+.9*b),d:[0x80,m,0]});esp.push(m)})}
const pasta=fs.mkdtempSync(path.join(os.tmpdir(),'of-midi-'));
const BOM=path.join(pasta,'corda-viva-2026-12-23-1530.mid');fs.writeFileSync(BOM,smf(faixa(ev)));
const RUIM=path.join(pasta,'estragado.mid');fs.writeFileSync(RUIM,smf(faixa(ev)).subarray(0,60));
const VAZIO=path.join(pasta,'so-bateria.mid');fs.writeFileSync(VAZIO,smf(faixa([{t:0,d:[0x99,36,100]},{t:100,d:[0x89,36,0]}])));
const HTML=path.join(pasta,'<img src=x onerror=alert(1)>.mid');let comHtml=true;try{fs.copyFileSync(BOM,HTML)}catch{comHtml=false} // Windows não aceita < > no nome

const ESPERA=async function(arg){const P=window.__P,st=P.st,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms));if(arg.re)arg.re=new RegExp(arg.re);
 for(let k=0;k<150;k++){if(arg.ate==='nova'?st.A&&$('ttl').textContent===arg.ttl&&!/Analisando/.test($('msg').textContent):arg.ate==='msg'?arg.re.test($('msg').textContent):false)break;
  await esp(100)}
 const nomes=st.A.bars.map(bar=>{const t=bar.ch[0]&&bar.ch[0].t;return t?['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'][t.r]+(t.qi===1?'m':t.qi===0?'':'?'+t.qi):'—'});
 const msg=$('msg').textContent; // trocar para a Melodia limpa a mensagem (normal do app)
 if(arg.melodia&&st.mode!=='melodia'){P.setMode('melodia');await esp(800)}
 const folha=st.A.bars.flatMap(bar=>bar.notes.flatMap(n=>n.ms||[n.m])).sort((p,q)=>p-q);
 return {ttl:$('ttl').textContent,sub:$('subM').textContent,msg,bars:st.A.bars.length,acordes:nomes.join(' '),bp:st.BP?st.BP.length:0,
  folha:folha.join(),ia:!!window.BasicPitch||!!document.querySelector('script[src*="bp/"]'),img:!!document.querySelector('#ttl img, #ttl *'),aba:document.body.dataset.aba}};
const fonte=F=>F.toString();
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}
  if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);if(d.method=='Runtime.consoleAPICalled'&&d.params.type=='error')errs.push(d.params.args.map(a=>a.value||a.description).join(' '))});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');await cmd('DOM.enable');const csp=await require('./csp.js')(ws,cmd);
 let falhas=0;const ok=(c,txt)=>{if(!c)falhas++;console.log(c?'ok   ':'FALHA',txt)};
 const roda=async(F,arg)=>{const r=await cmd('Runtime.evaluate',{expression:`(${fonte(F)})(${JSON.stringify(arg,(k,v)=>v instanceof RegExp?v.source:v)})`,awaitPromise:true,returnByValue:true});
  if(r.result?.exceptionDetails){falhas++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}return r.result?.result?.value};
 const escolhe=async p=>{const doc=await cmd('DOM.getDocument',{depth:-1});const q=await cmd('DOM.querySelector',{nodeId:doc.result.root.nodeId,selector:'#f'});await cmd('DOM.setFileInputFiles',{files:[p],nodeId:q.result.nodeId})};
 await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/?semvinheta`});await sleep(3500);
 await roda(async()=>{const P=window.__P;P.setIns('auto');await new Promise(r=>setTimeout(r,500))}); // na Cifra: a Melodia só abre depois do MIDI
 pedidos.length=0;
 const ref=[...esp].sort((p,q)=>p-q).join();
 console.log('Abrir o .mid:');
 await escolhe(BOM);let r=await roda(ESPERA,{ate:'nova',ttl:'corda-viva-2026-12-23-1530',melodia:true});
 ok(r.ttl==='corda-viva-2026-12-23-1530'&&/arquivo MIDI/.test(r.sub)&&r.aba==='folha',`título "${r.ttl}", subtítulo "${r.sub}", aba ${r.aba}`);
 ok(/64 notas lidas do arquivo MIDI/.test(r.msg),`mensagem: ${r.msg}`);
 ok(r.bars===8&&r.acordes==='C Am F G C Am F G',`${r.bars} compassos: ${r.acordes}`);
 ok(r.bp===64&&r.folha===ref,`Melodia com as 64 notas do arquivo (${r.folha.split(',').length})`);
 ok(!r.ia&&!pedidos.some(u=>u.includes('/bp/')),'a IA não foi baixada (nenhum pedido a bp/)');
 const lista=await roda(async()=>{document.getElementById('ajB').click();await new Promise(r=>setTimeout(r,200));document.getElementById('gvBtn').click();await new Promise(r=>setTimeout(r,700));
  const t=document.getElementById('gvL').textContent;document.getElementById('gv').close();return t});
 ok(/· MIDI/.test(lista||''),'"Gravações" marca o arquivo como MIDI');
 console.log('Recarregar:');
 pedidos.length=0;await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/?semvinheta`});await sleep(3500);
 r=await roda(ESPERA,{ate:'nova',ttl:'corda-viva-2026-12-23-1530',melodia:true});
 ok(r.bp===64&&r.folha===ref&&r.acordes==='C Am F G C Am F G',`reabriu com as notas exatas (${r.bp}) e os acordes`);
 ok(!r.ia&&!pedidos.some(u=>u.includes('/bp/')),'ainda sem baixar a IA');
 console.log('Arquivos ruins:');
 await escolhe(RUIM);r=await roda(ESPERA,{ate:'msg',re:'Não consegui ler esse arquivo MIDI'});
 ok(/Não consegui ler esse arquivo MIDI/.test(r.msg)&&r.ttl==='corda-viva-2026-12-23-1530'&&r.bp===64,`estragado: "${r.msg}" e a folha ficou`);
 await escolhe(VAZIO);r=await roda(ESPERA,{ate:'msg',re:'não tem notas'});
 ok(/não tem notas/.test(r.msg)&&r.ttl==='corda-viva-2026-12-23-1530',`só bateria: "${r.msg}"`);
 if(comHtml){await escolhe(HTML);r=await roda(ESPERA,{ate:'nova',ttl:'<img src=x onerror=alert(1)>'});ok(r.ttl==='<img src=x onerror=alert(1)>'&&!r.img,'nome com HTML só como texto')}
 else console.log('info  nome com < > não cabe num arquivo do Windows: o título passa por textContent (conferido no código)');
 console.log('Novidade:');
 r=await roda(async()=>{const N=await import('./js/novidades.js');N.NOV_15.passos[0].fn();await new Promise(r=>setTimeout(r,500));
  return {t:N.NOV_15.passos[0].t,id:N.NOV_15.id,aberta:document.getElementById('ajD').open,foco:document.activeElement&&document.activeElement.id}});
 ok(r.id==='2026-12-23b'&&r.t==='Abrir arquivo MIDI'&&r.aberta&&r.foco==='f',`"Mostrar onde fica" abre os Ajustes no Abrir arquivo (${JSON.stringify(r)})`);
 ok(!errs.length,'console sem erro'+(errs.length?': '+errs.join(' | '):''));
 if(csp.relata())falhas++;
 fs.rmSync(pasta,{recursive:true,force:true});
 console.log(falhas?`${falhas} FALHA(S)`:'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(falhas?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
