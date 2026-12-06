// Looper: importar áudio (06/12/2026). Chrome headless (--mute-audio, microfone falso, PERFIL NOVO), microfone simulado
// como no teste7/teste16 (LP.fakeIn com atraso de ida e volta conhecido). Confere:
// 1) grava loop + 2 camadas, exporta as camadas separadas e o .zip; Apagar tudo; importa o .zip num looper vazio: 3 camadas,
//    loop do mesmo tamanho, cada camada = o WAV × um fator só (o mesmo nas 3), notas a 0 ms; exportar de novo dá os mesmos
//    WAV (um múltiplo constante, sem deslocamento: atraso 0 amostras);
// 2) as mesmas camadas importadas UMA POR UMA (a 1ª define o loop, as outras entram no loop existente): encaixe igual;
// 3) Adiantar 20 ms numa camada importada gira o som dentro da volta (exato); salvar e abrir de novo traz a importada com nome;
// 4) looper vazio + WAV sintético de 8 compassos a 90 bpm, gravado em 44,1 kHz (reamostra para a taxa do looper), escolhido
//    pelo <input type=file> de verdade (DOM.setFileInputFiles): loop de 8 compassos; com o app a 80 bpm: oferece "Usar 90 bpm
//    do arquivo" e o botão refaz o loop em 8 compassos a 90; arquivo de 10 s a 90 bpm: avisa que não bate e oferece 96 bpm;
// 5) arquivo inválido, acima de 60 MB, WAV de 11 min, .zip com "../", .txt, entrada comprimida e com 33 entradas: mensagem,
//    nada quebra; nome com HTML só como texto; 6) console sem erro e CSP limpa.
// Uso: node testes/teste17.js <pasta do app (a que tem index.html)> <porta do Chrome headless> [atraso ms, padrão 137] [captura.png]
// Serve a pasta sob /partitura-violao/ em 127.0.0.1 (o gancho window.__P só existe lá). Porta web 8783 (PORTA= muda).
// Arquivos temporários: numa pasta do sistema (os.tmpdir), apagada no fim.
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const root=path.resolve(process.argv[2]),port=+process.argv[3],ATRASO=+(process.argv[4]||137)/1000,WEB=+(process.env.PORTA||8783);
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(!u.startsWith('/partitura-violao/')){r.writeHead(404);return r.end()}
 let p=path.resolve(path.join(root,u.slice('/partitura-violao/'.length)));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}
 fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'teste17-'));
// WAV sintético (44,1 kHz, mono, 16 bits): um "tum" de 220 Hz em cada tempo, mais forte no 1
function wavSint(seg,bpm,nome){const sr=44100,n=Math.round(seg*sr),b=Buffer.alloc(44+2*n),bs=60/bpm;
 b.write('RIFF',0);b.writeUInt32LE(36+2*n,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(2*sr,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2*n,40);
 for(let i=0;i<n;i++){const t=i/sr,k=Math.floor(t/bs),u=t-k*bs,a=(k%4==0?.6:.35)*Math.exp(-u*12);b.writeInt16LE(Math.round(a*Math.sin(2*Math.PI*220*u)*32767),44+2*i)}
 const p=path.join(TMP,nome);fs.writeFileSync(p,b);return p}
const W8=wavSint(32*60/90,90,'base-8-compassos-90bpm.wav'),W10=wavSint(10,90,'base-10s.wav');
const COMUM=`const P=window.__P,LP=P.LP,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out=window.__out||(window.__out={});
 const L=await import('./js/looper.js'),G=await import('./js/guardar.js'),Dsp=await import('./js/dsp.js'),S=await import('./js/lpsalva.js');
 window.confirm=()=>true;
 const env=(x,f,sr)=>{const w=2*Math.PI*f/sr,W=Math.round(.004*sr),e=new Float32Array(x.length);let a=0,b=0;const I=[],Q=[];for(let i=0;i<x.length;i++){I[i]=x[i]*Math.cos(w*i);Q[i]=x[i]*Math.sin(w*i);a+=I[i];b+=Q[i];if(i>=W){a-=I[i-W];b-=Q[i-W]}e[i]=Math.hypot(a,b)}return e};
 const inicio=(x,f,sr,pos)=>{const e=env(x,f,sr),a=Math.max(0,pos-Math.round(.1*sr)),z=Math.min(x.length,pos+Math.round(.1*sr));let pk=0,pi=a;for(let i=a;i<z;i++)if(e[i]>pk){pk=e[i];pi=i}let i=pi;while(i>a&&e[i-1]>=pk/2)i--;return{i,pk}};
 const tom=(f,sr)=>{const p=Math.round(.2*sr),x=new Float32Array(p*2+Math.round(.35*sr));for(let i=0;i<x.length-2*p;i++){const t=i/sr,a=t<.005?.3*t/.005:.3*Math.pow(.001/.3,(t-.005)/.345);x[p+i]=a*Math.sin(2*Math.PI*f*t)}return inicio(x,f,sr,p).i-p};
 const errosX=(x,sr,f,tempos)=>{const bias=tom(f,sr);return tempos.map(t=>Math.round(((inicio(x,f,sr,Math.round(t*sr)).i-bias)/sr-t)*1000))};
 const bs=.5,T4=[0,1,2,3,4,5,6,7].map(i=>i*bs),C4=T4.map(t=>t+.5*bs),Q4=T4.map(t=>t+.25*bs),F=[440,660,880],TT=[T4,C4,Q4];
 const dec=async f=>(await new OfflineAudioContext(1,1,LP.sr).decodeAudioData(await f.arrayBuffer())).getChannelData(0);
 const bufs=()=>LP.layers.map(l=>l.buf.getChannelData(0));
 const limpa=()=>{$('lpClr').disabled=false;$('lpClr').click()};
 // y ≈ c·x: melhor c (mínimos quadrados), resto máximo e o deslocamento (amostras) de maior correlação perto de 0
 const comp=(x,y)=>{let xy=0,xx=0;for(let i=0;i<x.length;i++){xy+=x[i]*y[i];xx+=x[i]*x[i]}const c=xy/xx;let r=0,p=0;for(let i=0;i<x.length;i++){r=Math.max(r,Math.abs(y[i]-c*x[i]));p=Math.max(p,Math.abs(y[i]))}
  let bl=0,bv=-1;for(let l=-40;l<=40;l++){let s=0;for(let i=1000;i<x.length-1000;i+=7)s+=x[i]*y[i+l];if(s>bv){bv=s;bl=l}}return{c,r:r/p,lag:bl}};
 const msg=()=>$('lpM').textContent;`;
// Fase 1: grava, exporta separado, importa o .zip e uma por uma, Adiantar, salvar/abrir
const FASE1=async function(D){/*COMUM*/
 LP.voltou=true;LP.modo='loop';LP.fakeIn=ctx=>{const d=ctx.createDelay(2);d.delayTime.value=D;LP.out.connect(d);window.__mic=d;return d};
 $('lpBtn').click();for(let i=0;i<80&&!LP.ctx;i++)await esp(100);await esp(300);if(!LP.ctx)return JSON.stringify({erro:'sem contexto',msg:msg()});
 const nota=(t,f)=>{const c=LP.ctx,o=c.createOscillator(),g=c.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g);g.connect(window.__mic);o.start(t);o.stop(t+.4)};
 L.lpSetLat(Math.round(D*1000),'calibrado');LP.n=2;P.st.cnt.bpm=120;P.st.bpb=4;L.lpUI();out.botao='Importar ligado='+!$('lpImpB').disabled+' | texto='+$('lpImpB').textContent+' | input multiple='+$('lpImp').multiple+' zip='+/[.]zip/.test($('lpImp').accept)+' mp4='+/[.]mp4/.test($('lpImp').accept);
 // 1) loop + 2 camadas (como no teste16)
 await L.lpRec();for(let i=0;i<50&&LP.T0==null;i++)await esp(20);T4.forEach(t=>nota(LP.T0+t,440));while(LP.take)await esp(100);await esp(300);
 await L.lpRec();let Tb=LP.take.Tb;C4.forEach(t=>nota(Tb+t,660));while(LP.take)await esp(100);await esp(300);
 await L.lpRec();Tb=LP.take.Tb;Q4.forEach(t=>nota(Tb+t,880));while(LP.take)await esp(100);
 {const f=$('lpL').querySelectorAll('input[type=range]');f[1].value='50';f[1].dispatchEvent(new Event('input',{bubbles:true}));f[2].value='120';f[2].dispatchEvent(new Event('input',{bubbles:true}))}
 const n0=LP.len,A=L.lpCamadas(),Z=new File([await G.zipStore(A)],'Loop-120bpm-2compassos-camadas.zip',{type:'application/zip'}),W=[];for(const f of A)W.push(await dec(f));
 out.gravado=LP.layers.length+' camadas, loop '+n0+' amostras a '+LP.sr+' Hz | arquivos '+A.map(f=>f.name).join(' ');
 // 2) apaga tudo e importa o .zip
 limpa();out.apagou=LP.layers.length+' camadas';P.st.cnt.bpm=120;
 await L.lpImporta([Z]);let B=bufs(),k=LP.layers.map(l=>l.k);
 out.zipImportado=LP.layers.length+' camadas | loop '+LP.len+' (igual='+(LP.len==n0)+') | '+LP.n+' compassos a '+LP.bpm+' bpm | nomes '+LP.layers.map(l=>l.nome).join(', ')+' | fator '+k.map(v=>v.toFixed(4)).join(' ')+' | oferta='+LP.ofBpm+' | clique='+LP.click;
 out.zipMsg=msg();
 {let d=0;B.forEach((b,i)=>{for(let j=0;j<n0;j++)d=Math.max(d,Math.abs(b[j]-W[i][j]*k[i]))});out.zipCamadaIgualArquivo='dif máx '+d.toExponential(1)}
 out.zipNotas=F.map((f,i)=>f+'='+errosX(B[i],LP.sr,f,TT[i]).join(' ')).join(' | ');
 // exporta de novo: mesmo múltiplo nas 3, sem deslocamento
 {const A2=L.lpCamadas(),W2=[];for(const f of A2)W2.push(await dec(f));const cs=W2.map((w,i)=>comp(W[i],w));
  out.reexporta=cs.map((c,i)=>`camada ${i+1}: ×${c.c.toFixed(5)} resto ${c.r.toExponential(1)} desloc ${c.lag}`).join(' | ')+' | fator igual nas 3='+(Math.max(...cs.map(c=>c.c))/Math.min(...cs.map(c=>c.c))-1<1e-3)}
 // (o wav() do app corta para baixo ao passar a 16 bits: ~meio degrau a menos em média, que pesa mais na camada mais baixa;
 // por isso o fator de cada camada difere na 4ª casa e o resto chega a alguns degraus de 16 bits)
 // 3) uma por uma: a 1ª define o loop, as outras entram nele
 limpa();await L.lpImporta([A[0]]);const nA=LP.len;await L.lpImporta([A[1]]);out.umaMsg2=msg();await L.lpImporta([A[2]]);B=bufs();k=LP.layers.map(l=>l.k);
 {let d=0;B.forEach((b,i)=>{for(let j=0;j<n0;j++)d=Math.max(d,Math.abs(b[j]-W[i][j]*k[i]))});
  out.umaPorUma=LP.layers.length+' camadas | loop '+nA+' (igual='+(nA==n0)+') | dif máx '+d.toExponential(1)+' | notas '+F.map((f,i)=>f+'='+errosX(B[i],LP.sr,f,TT[i]).join(' ')).join(' | ')}
 // 4) Adiantar 20 ms a camada 2: gira dentro da volta, exato
 {const as=$('lpAs');as.value='1';as.dispatchEvent(new Event('change'));const b0=B[1].slice(),s=Math.round(.02*LP.sr);$('lpAd').click();const b1=bufs()[1];let d=0;for(let j=0;j<n0;j++)d=Math.max(d,Math.abs(b1[j]-b0[(j+s)%n0]));
  out.adiantar='adj='+LP.layers[1].adj+' | gira '+s+' amostras, dif '+d.toExponential(1)+' | texto '+$('lpAv').textContent+' | outras iguais='+(bufs()[0].every((v,j)=>v===B[0][j]))}
 // 5) salvar e abrir de novo (último loop)
 {const antes=bufs().map(b=>b.slice());await S.lpAutoJa();L.lpHalt();LP.layers=[];const ok=await S.lpRestaura('atual',true);const dep=bufs();let d=0;antes.forEach((b,i)=>{for(let j=0;j<n0;j++)d=Math.max(d,Math.abs(b[j]-dep[i][j]))});
  out.salvaAbre='abriu='+ok+' | '+LP.layers.length+' camadas | importadas='+LP.layers.map(l=>!!l.imp).join(',')+' | nomes '+LP.layers.map(l=>l.nome).join(', ')+' | adj '+LP.layers.map(l=>l.adj).join(',')+' | dif máx '+d.toExponential(1)}
 // 6) nome com HTML (arquivo de outra pessoa): só texto
 {const x=new Float32Array(LP.len);for(let i=0;i<4800;i++)x[i]=.3*Math.sin(i/5);const f=new File([Dsp.wav(x,LP.sr)],'<img src=x onerror="window.__xss=1">.wav');await L.lpImporta([f]);await esp(300);
  out.nomeHtml='img na lista='+!!$('lpL').querySelector('img')+' | xss='+!!window.__xss+' | texto="'+[...$('lpL').querySelectorAll('.lpNm')].pop()?.textContent+'" | opção="'+$('lpAs').options[$('lpAs').options.length-1].textContent+'"'}
 // 7) arquivos ruins (looper com camadas: nada pode mudar)
 const nAntes=LP.layers.length,ruim=async(nome,fs)=>{await L.lpImporta(fs);out[nome]=msg()+' | camadas '+LP.layers.length+(LP.layers.length==nAntes?' (iguais)':' MUDOU')};
 await ruim('invalido',[new File([new TextEncoder().encode('isto não é áudio '.repeat(3000))],'ruim.mp3')]);
 await ruim('grande',[new File([new Uint8Array(61*2**20)],'grande.wav')]);
 {const sr=8000,x=new Float32Array(11*60*sr);x[0]=.5;await ruim('longo11min',[new File([Dsp.wav(x,sr)],'longo.wav')])}
 // zip feito à mão a partir do zipStore: nomes trocados por "../../evil.wav" (mesmo tamanho), .txt, entrada "comprimida", CRC errado
 {const w=new File([Dsp.wav(new Float32Array(4800).map((_,i)=>.2*Math.sin(i/7)),LP.sr)],'AAAAAAAAAA.wav'),t=new File(['oi'],'leia.txt'),c=new File([Dsp.wav(new Float32Array(480),LP.sr)],'comprimido.wav');
  const z=new Uint8Array(await (await G.zipStore([w,t,c])).arrayBuffer()),te=new TextEncoder(),troca=(de,para)=>{const a=te.encode(de),b=te.encode(para);for(let i=0;i+a.length<=z.length;i++)if(a.every((v,j)=>z[i+j]==v))z.set(b,i)};
  troca('AAAAAAAAAA.wav','../../evil.wav');
  // método 8 (deflate) na entrada "comprimido.wav": no diretório central (offset +10) e no cabeçalho local (+8)
  const v=new DataView(z.buffer);for(let i=0;i+4<=z.length;i++){const s=v.getUint32(i,true);if(s===0x02014b50&&new TextDecoder().decode(z.subarray(i+46,i+46+14))=='comprimido.wav')v.setUint16(i+10,8,true)}
  await ruim('zipMalicioso',[new File([z],'camadas.zip')])}
 {const muitas=[];for(let i=0;i<33;i++)muitas.push(new File([Dsp.wav(new Float32Array(100),LP.sr)],'c'+i+'.wav'));await ruim('zip33',[new File([await G.zipStore(muitas)],'muitas.zip')])}
 {const w=new File([Dsp.wav(new Float32Array(4800).map((_,i)=>.2*Math.sin(i/7)),LP.sr)],'boa.wav');const z=new Uint8Array(await (await G.zipStore([w])).arrayBuffer());z[z.length-200]^=255; // estraga os dados: CRC não bate
  await ruim('zipCrc',[new File([z],'crc.zip')])}
 out.lpzipDireto=(()=>{try{L.lpZip(new Uint8Array([1,2,3]));return 'não recusou'}catch(e){return 'recusou: '+e.message}})();
 return 'ok'};
// Fase 2: looper vazio, arquivo escolhido pelo <input type=file> de verdade (o Node põe o arquivo)
const PREP=async function(bpm){/*COMUM*/limpa();P.st.cnt.bpm=bpm;P.st.bpb=4;L.lpUI();$('lpM').textContent='';return 'ok'};
const ESPERA=async function(nome){/*COMUM*/for(let i=0;i<100&&!LP.layers.length;i++)await esp(100);await esp(200);
 out[nome]=LP.layers.length+' camada | '+LP.n+' compassos a '+LP.bpm+' bpm | loop '+(LP.len/LP.sr).toFixed(3)+' s | taxa '+LP.sr+' | oferta='+LP.ofBpm+' | botão '+($('lpUb').hidden?'escondido':'"'+$('lpUb').textContent+'"')+' | nome '+(LP.layers[0]&&LP.layers[0].nome)+' | msg: '+msg();
 if(nome=='oferta80'){$('lpUb').click();await esp(200);out.usouBpm=LP.layers.length+' camada | '+LP.n+' compassos a '+LP.bpm+' bpm | app '+P.st.cnt.bpm+' | loop '+(LP.len/LP.sr).toFixed(3)+' s | botão '+($('lpUb').hidden?'escondido':'visível')+' | msg: '+msg()}
 return 'ok'};
const FIM=async function(){/*COMUM*/$('lp').close();await esp(400);out.fechou='microfone desligado='+!LP.ms;return JSON.stringify(out)};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}
  if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);if(d.method=='Runtime.consoleAPICalled'&&d.params.type=='error')errs.push(d.params.args.map(a=>a.value??a.description).join(' '))});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');await cmd('DOM.enable');const csp=await require('./csp.js')(ws,cmd);
 await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/`});await sleep(3000);
 let falhas=0;const roda=async(F,arg)=>{const r=await cmd('Runtime.evaluate',{expression:`(${fonte(F)})(${JSON.stringify(arg)})`,awaitPromise:true,returnByValue:true});
  if(r.result?.exceptionDetails){falhas++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}return r.result?.result?.value};
 const escolhe=async p=>{const doc=await cmd('DOM.getDocument',{depth:-1});const q=await cmd('DOM.querySelector',{nodeId:doc.result.root.nodeId,selector:'#lpImp'});await cmd('DOM.setFileInputFiles',{files:[p],nodeId:q.result.nodeId})};
 console.log('fase 1:',await roda(FASE1,ATRASO));
 for(const[nome,bpm,arq]of[['base90',90,W8],['oferta80',80,W8],['naoBate',90,W10]]){await roda(PREP,bpm);await escolhe(arq);await roda(ESPERA,nome)}
 if(process.argv[5]){ // captura da janela do looper em 375 px (celular), com a camada importada e o botão "Usar 96 bpm"
  await cmd('Emulation.setDeviceMetricsOverride',{width:375,height:1600,deviceScaleFactor:2,mobile:true});await sleep(500);
  const b=await cmd('Runtime.evaluate',{returnByValue:true,expression:`(()=>{const d=document.getElementById('lp');d.querySelector('#lpD').open=false;const b=d.getBoundingClientRect();return [b.x,b.y,b.width,Math.max(b.height,d.scrollHeight)]})()`});
  const[x,y,w,h]=b.result.result.value,s=await cmd('Page.captureScreenshot',{format:'png',clip:{x,y,width:w,height:h,scale:1},captureBeyondViewport:true});fs.writeFileSync(process.argv[5],Buffer.from(s.result.data,'base64'));console.log('captura',process.argv[5])}
 const o=JSON.parse(await roda(FIM));for(const[k,x]of Object.entries(o))console.log(' '+k.padEnd(22),x);
 const ok=(c,txt)=>{if(!c){falhas++;console.log('FALHOU:',txt)}};
 ok(/^Importar ligado=true \| texto=Importar áudio \| input multiple=true zip=true mp4=true$/.test(o.botao||''),'botão e input');
 ok(/^3 camadas \| loop \d+ \(igual=true\) \| 2 compassos a 120 bpm \| nomes Loop-120bpm-2compassos-camada-1, Loop-120bpm-2compassos-camada-2, Loop-120bpm-2compassos-camada-3 \| fator (\S+) \1 \1 \| oferta=null/.test(o.zipImportado||''),'zip: 3 camadas, mesmo loop, um fator só');
 ok(+(o.zipCamadaIgualArquivo||'x').match(/dif máx (\S+)/)?.[1]<1e-6,'zip: camada = arquivo × fator');
 ok(/^440=(0 ){7}0 \| 660=(0 ){7}0 \| 880=(0 ){7}0$/.test(o.zipNotas||''),'zip: notas a 0 ms');
 ok(/(desloc 0.*){3}fator igual nas 3=true$/.test(o.reexporta||'')&&(o.reexporta.match(/resto (\S+)/g)||[]).every(s=>+s.slice(6)<1e-3),'reexportar: mesmo múltiplo, sem deslocamento');
 ok(/^3 camadas \| loop \d+ \(igual=true\) \| dif máx (\S+) \| notas 440=(0 ){7}0 \| 660=(0 ){7}0 \| 880=(0 ){7}0$/.test(o.umaPorUma||'')&&+o.umaPorUma.match(/dif máx (\S+)/)[1]<1e-6,'uma por uma');
 ok(/^adj=20 \| gira \d+ amostras, dif 0\.0e\+0 \| texto adiantada 20 ms \| outras iguais=true$/.test(o.adiantar||''),'adiantar gira');
 ok(/^abriu=true \| 3 camadas \| importadas=true,true,true \| nomes .*camada-1, .*camada-2, .*camada-3 \| adj 0,20,0 \| dif máx (\S+)/.test(o.salvaAbre||'')&&+o.salvaAbre.match(/dif máx (\S+)/)[1]<2e-4,'salvar e abrir');
 ok(/^img na lista=false \| xss=false \| texto="<img src=x onerror="window.__xss=1">" \| opção="4 · <img/.test(o.nomeHtml||''),'nome com HTML só texto');
 for(const[k,re]of[['invalido',/^Nada importado\. “ruim” não é um áudio .* \| camadas 4 \(iguais\)$/],['grande',/^Nada importado\. “grande” passa de 60 MB\. \| camadas 4 \(iguais\)$/],['longo11min',/^Nada importado\. “longo” passa de 10 minutos\. \| camadas 4 \(iguais\)$/],
  ['zipMalicioso',/^Nada importado\. “camadas” é um \.zip comprimido.* \| camadas 4 \(iguais\)$/],['zip33',/^Nada importado\. “muitas” tem mais de 32 arquivos\. \| camadas 4 \(iguais\)$/],['zipCrc',/^Nada importado\. “crc” está danificado \(os dados não conferem\)\. \| camadas 4 \(iguais\)$/]])ok(re.test(o[k]||''),k);
 ok(/^1 camada \| 8 compassos a 90 bpm \| loop 21\.333 s .*oferta=null \| botão escondido \| nome base-8-compassos-90bpm \| msg: Base de 8 compassos a 90 bpm/.test(o.base90||'')&&!/não bate/.test(o.base90),'WAV de 8 compassos: loop de 8 compassos');
 ok(/^1 camada \| 7 compassos a 80 bpm .*oferta=90 \| botão "Usar 90 bpm do arquivo"/.test(o.oferta80||''),'a 80 bpm oferece 90');
 ok(/^1 camada \| 8 compassos a 90 bpm \| app 90 \| loop 21\.333 s \| botão escondido/.test(o.usouBpm||''),'usar 90 bpm do arquivo');
 ok(/^1 camada \| 4 compassos a 90 bpm .*oferta=96 .*não bate com compassos inteiros a 90 bpm \(faltam 6%/.test(o.naoBate||''),'10 s a 90 bpm: avisa e oferece 96');
 ok(o.fechou=='microfone desligado=true','fechar');
 if(errs.length){falhas++;console.log('ERROS',errs)}else console.log('Console: sem erros');falhas+=csp.relata();console.log(falhas?`FALHAS: ${falhas}`:'TUDO OK');
 try{fs.rmSync(TMP,{recursive:true,force:true})}catch{}ws.close();srv.close();srv.closeAllConnections();process.exit(falhas?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
