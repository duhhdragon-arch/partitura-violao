// Looper: pedal (teclas de um pedal Bluetooth de virar página) e exportar camadas separadas (06/12/2026). Chrome headless
// com microfone simulado (o mesmo do teste7). As teclas vão pelo DevTools (Input.dispatchKeyEvent): são teclas "de verdade"
// para a página, com o efeito padrão do navegador (Esc fecha a janela, espaço/Enter apertam o botão com foco).
// Confere: Page Down/setas gravam loop e camadas, Page Up toca/para, tecla segurada não repete, nada acontece com o foco num
// campo de texto nem com a janela de Projetos por cima, "Aprender pedal" guarda as teclas (Enter/espaço não apertam o botão
// com foco), voltar ao padrão, Esc cancela o aprender e fecha a janela; camadas separadas: um WAV por camada ligada, todos
// do tamanho do loop, cada nota no instante esperado (0 ms), camada = buf × ganho do mix × fader, soma das camadas = mix da
// exportação normal; o .zip baixado no computador abre (tar) e tem os mesmos WAV; no "celular" (UA trocado, compartilhar
// simulado) vão todos pelo compartilhar, e sem ele cai no .zip; nome do projeto passa pelo nomeArq.
// Uso: node testes/teste16.js <pasta que contém partitura-violao/> <porta do Chrome headless> [atraso em ms, padrão 137]
// Chrome com PERFIL NOVO (começa sem loop guardado), --mute-audio e microfone falso. Servidor web na porta 8782 (PORTA= muda).
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),zlib=require('zlib'),{execFileSync}=require('child_process');
const root=path.resolve(process.argv[2]),port=+process.argv[3],ATRASO=+(process.argv[4]||137)/1000,WEB=+(process.env.PORTA||8782);
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const BAIXA=fs.mkdtempSync(path.join(os.tmpdir(),'teste16-'));
// Teclas: o que o Chrome precisa para gerar o evento como um teclado (o pedal é um teclado)
const TECLAS={PageDown:['PageDown',34],PageUp:['PageUp',33],ArrowRight:['ArrowRight',39],ArrowLeft:['ArrowLeft',37],ArrowDown:['ArrowDown',40],ArrowUp:['ArrowUp',38],Escape:['Escape',27],Enter:['Enter',13,'\r'],' ':['Space',32,' '],a:['KeyA',65,'a']};
const COMUM=`const P=window.__P,LP=P.LP,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};
 LP.fakeIn=ctx=>{const d=ctx.createDelay(2);d.delayTime.value=D;LP.out.connect(d);window.__mic=d;return d};
 const nota=(t,f)=>{const c=LP.ctx,o=c.createOscillator(),g=c.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g);g.connect(window.__mic);o.start(t);o.stop(t+.4)};
 const env=(x,f,sr)=>{const w=2*Math.PI*f/sr,W=Math.round(.004*sr),e=new Float32Array(x.length);let a=0,b=0;const I=[],Q=[];for(let i=0;i<x.length;i++){I[i]=x[i]*Math.cos(w*i);Q[i]=x[i]*Math.sin(w*i);a+=I[i];b+=Q[i];if(i>=W){a-=I[i-W];b-=Q[i-W]}e[i]=Math.hypot(a,b)}return e};
 const inicio=(x,f,sr,pos)=>{const e=env(x,f,sr),a=Math.max(0,pos-Math.round(.1*sr)),z=Math.min(x.length,pos+Math.round(.1*sr));let pk=0,pi=a;for(let i=a;i<z;i++)if(e[i]>pk){pk=e[i];pi=i}let i=pi;while(i>a&&e[i-1]>=pk/2)i--;return{i,pk}};
 const tom=(f,sr)=>{const p=Math.round(.2*sr),x=new Float32Array(p*2+Math.round(.35*sr));for(let i=0;i<x.length-2*p;i++){const t=i/sr,a=t<.005?.3*t/.005:.3*Math.pow(.001/.3,(t-.005)/.345);x[p+i]=a*Math.sin(2*Math.PI*f*t)}return inicio(x,f,sr,p).i-p};
 const errosX=(x,sr,f,tempos)=>{const bias=tom(f,sr);return tempos.map(t=>Math.round(((inicio(x,f,sr,Math.round(t*sr)).i-bias)/sr-t)*1000))};
 const erros=(buf,f,tempos)=>errosX(buf.getChannelData(0),buf.sampleRate,f,tempos);
 const bs=.5,T4=[0,1,2,3,4,5,6,7].map(i=>i*bs),C4=T4.map(t=>t+.5*bs),Q4=T4.map(t=>t+.25*bs);
 const abre=async()=>{$('lpBtn').click();for(let i=0;i<80&&!(LP.ctx&&LP.voltou);i++)await esp(100);await esp(300)};
 // aperta uma tecla "de verdade" (o Node manda pelo DevTools) e espera o app reagir
 const tecla=async(k,rep)=>{__tecla(JSON.stringify({k,rep:!!rep}));await esp(250)};
 const aviso=()=>$('lpPdA').textContent;
 const leWav=async f=>{const v=new DataView(await f.arrayBuffer()),n=v.getUint32(40,true)/2,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=v.getInt16(44+2*i,true)/32767;return{x,sr:v.getUint32(24,true),nome:f.name}};`;
const FASE1=async function(D){/*COMUM*/
 LP.voltou=true;LP.modo='loop';await abre();if(!LP.ctx)return JSON.stringify({erro:'sem contexto',msg:$('lpM').textContent});
 const L=await import('./js/looper.js');L.lpSetLat(Math.round(D*1000),'calibrado');LP.n=2;P.st.cnt.bpm=120;P.st.bpb=4;L.lpUI();
 out.padrao=$('lpPdD').textContent+' | botão='+$('lpPd').textContent+' | voltar ao padrão escondido='+$('lpPdP').hidden;
 // 1) Page Down grava o loop (Lá 440 nos tempos); ↓ e → gravam as camadas (Mi 660 nos contratempos, Lá 880 nas semicolcheias)
 await tecla('PageDown');out.gravouLoop='take='+!!LP.take+' | aviso='+aviso();for(let i=0;i<50&&LP.T0==null;i++)await esp(20);
 let T0=LP.T0;T4.forEach(t=>nota(T0+t,440));while(LP.take)await esp(100);await esp(300);
 await tecla('ArrowDown');out.camada2='take='+!!LP.take+' | aviso='+aviso();let Tb=LP.take&&LP.take.Tb;C4.forEach(t=>nota(Tb+t,660));while(LP.take)await esp(100);await esp(300);
 await tecla('ArrowRight');Tb=LP.take&&LP.take.Tb;out.camada3='take='+!!LP.take+' | aviso='+aviso();Q4.forEach(t=>nota(Tb+t,880));while(LP.take)await esp(100);
 out.camadas=LP.layers.length+' | erros 440='+erros(LP.layers[0].buf,440,T4).join(' ')+' | 660='+erros(LP.layers[1].buf,660,C4).join(' ')+' | 880='+erros(LP.layers[2].buf,880,Q4).join(' ');
 // 2) tocar/parar: Page Up para; segurado (repetição do teclado) não faz nada; Page Up toca; ← para
 await tecla('PageUp');out.parou='tocando='+(LP.T0!=null)+' | aviso='+aviso();await tecla('PageUp',true);out.repeticaoIgnorada='tocando='+(LP.T0!=null);
 await tecla('PageUp');out.tocou='tocando='+(LP.T0!=null)+' | aviso='+aviso();await tecla('ArrowLeft');out.setaParou='tocando='+(LP.T0!=null);
 // 3) campo de texto: na janela de Projetos (nome do projeto) e num campo de texto dentro do looper, o pedal não age
 $('lpPjB').click();await esp(300);$('lpPjN').value='';$('lpPjN').focus();$('lpPdA').textContent='';
 await tecla('PageDown');await tecla('PageUp');await tecla('a');out.campoNome='take='+!!LP.take+' tocando='+(LP.T0!=null)+' aviso="'+aviso()+'" campo="'+$('lpPjN').value+'"';$('lpPj').close();await esp(200);
 {const i=document.createElement('input');i.type='text';$('lpM').after(i);i.focus();let prev=null;i.addEventListener('keydown',e=>{prev=e.defaultPrevented});
  await tecla('PageDown');out.campoTexto='take='+!!LP.take+' tocando='+(LP.T0!=null)+' tecla chegou ao campo sem bloqueio='+(prev===false);i.remove()}
 // 4) faders: camada 2 em 50%, camada 3 em 120%
 {const f=$('lpL').querySelectorAll('input[type=range]');f[1].value='50';f[1].dispatchEvent(new Event('input',{bubbles:true}));f[2].value='120';f[2].dispatchEvent(new Event('input',{bubbles:true}))}
 // 5) camadas separadas
 {const A=L.lpCamadas(),W=[];for(const f of A)W.push(await leWav(f));const n=LP.len,sr=LP.sr,r=P.lpExporta(),ps=L.lpPistas(),g=.9/Math.sqrt(3);
  out.arquivos=W.map(w=>w.nome).join(' | ');out.tamanhos=W.map(w=>w.x.length).join(' ')+' (loop '+n+') taxa '+W.map(w=>w.sr).join(' ')+' | todos iguais ao loop='+W.every(w=>w.x.length==n&&w.sr==sr);
  out.alinhadas='440='+errosX(W[0].x,sr,440,T4).join(' ')+' | 660='+errosX(W[1].x,sr,660,C4).join(' ')+' | 880='+errosX(W[2].x,sr,880,Q4).join(' ');
  let dv=0;[1,.5,1.2].forEach((v,k)=>{const d=LP.layers[k].buf.getChannelData(0);for(let i=0;i<n;i++)dv=Math.max(dv,Math.abs(W[k].x[i]-d[i]*g*v*ps.q))});out.camadaVezesVolume='dif máx '+dv.toExponential(1)+' (q='+ps.q.toFixed(3)+')';
  let ds=0,df=0;for(let i=0;i<n;i++){ds=Math.max(ds,Math.abs(W[0].x[i]+W[1].x[i]+W[2].x[i]-r.y[i]));df=Math.max(df,Math.abs(ps.ps.reduce((s,p)=>s+p.y[i],0)*ps.q-r.y[i]))}
  let dv2=0;for(let i=0;i<n;i++)dv2=Math.max(dv2,Math.abs(r.y[i]-r.y[n+i]));out.somaIgualMix='WAV 16 bits: dif máx '+ds.toExponential(1)+' | em ponto flutuante: '+df.toExponential(1)+' | mix '+r.v+' voltas, 2ª volta = 1ª: '+dv2.toExponential(1);
  // camada silenciada fica de fora (e a numeração continua a da tira)
  $('lpL').querySelector('button[data-i="1"]').click();const B=L.lpCamadas();out.semSilenciada=B.map(f=>f.name.replace(/^.*-camada-/,'camada-')).join(' ');$('lpL').querySelector('button[data-i="1"]').click();
  // nome do projeto passa pelo nomeArq (sem acento, sem ":" nem "<")
  LP.proj={id:'t',nome:'Ensaio: <b>Louvor</b> ção/../x'};out.nomeProjeto=L.lpCamadas().map(f=>f.name).join(' | ');LP.proj=null}
 // no computador: botão baixa um .zip (o Node confere o arquivo)
 $('lpExpS').click();await esp(1500);out.botaoComputador=$('lpM').textContent;
 // 6) aprender: foco no próprio botão (Enter/espaço não podem apertá-lo); Enter = gravar, Enter de novo avisa, espaço = tocar/parar
 $('lpPd').focus();$('lpPd').click();out.aprender1=$('lpPd').textContent+' | '+$('lpPdD').textContent;
 await tecla('Enter');out.aprender2=$('lpPd').textContent+' | '+$('lpPdD').textContent+' | aviso='+aviso();await tecla('Enter');out.mesmaTecla=aviso();
 await tecla(' ');out.aprendido=localStorage.getItem('partitura.pedal')+' | apr='+L.PED.apr+' | '+$('lpPdD').textContent+' | voltar ao padrão visível='+!$('lpPdP').hidden+' | take='+!!LP.take;
 // espaço com o foco no Desfazer: toca (e o Desfazer não é apertado); Page Down não é mais tecla do pedal
 $('lpUndo').focus();await tecla(' ');out.espacoToca='tocando='+(LP.T0!=null)+' camadas='+LP.layers.length+' | aviso='+aviso();await tecla(' ');out.espacoPara='tocando='+(LP.T0!=null)+' camadas='+LP.layers.length;
 await tecla('PageDown');out.pageDownSolto='take='+!!LP.take;
 $('lpPdP').click();out.voltouPadrao=localStorage.getItem('partitura.pedal')+' | '+$('lpPdD').textContent;
 // 7) Esc no meio do aprender: cancela e fecha a janela (Esc nunca é do pedal)
 $('lpPd').click();await tecla('Escape');await esp(500);out.esc='janela aberta='+$('lp').open+' | apr='+L.PED.apr+' | mic='+(!LP.ms)+' | padrão mantido='+(localStorage.getItem('partitura.pedal')===null);
 await esp(1500);return JSON.stringify(out)};
// Fase 2: "celular" (UA de Android) com o compartilhar simulado. O último loop volta sozinho ao abrir.
const FASE2=async function(D){/*COMUM*/
 await abre();out.voltou=LP.layers.length+' camadas';if(!LP.layers.length)return JSON.stringify(out);
 window.__shareOk=true;$('lpExpS').click();await esp(1500);out.compartilhou=JSON.stringify(window.__comp||null)+' | '+$('lpM').textContent;
 window.__comp=null;window.__shareOk=false;$('lpExpS').click();await esp(1500);out.semCompartilharMulti=JSON.stringify(window.__comp)+' | '+$('lpM').textContent;
 await tecla('PageDown');out.pedalNoCelular='take='+!!LP.take+' | aviso='+aviso();while(LP.take)await esp(100);
 await tecla('Escape');await esp(400);out.esc='janela aberta='+$('lp').open;return JSON.stringify(out)};
const fonte=f=>f.toString().replace('/*COMUM*/',COMUM);
const ANDROID='Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const STUB=`(()=>{const ok=f=>f.type==='audio/wav';Object.defineProperty(navigator,'canShare',{configurable:true,value:d=>!!(window.__shareOk&&d&&d.files&&d.files.length&&d.files.every(ok))});
 Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{window.__comp=d.files.map(f=>f.name+' '+f.size)}})})()`;
// Lê um .zip "store" (método 0) e confere tudo: assinaturas, CRC-32, tamanhos e diretório central
function leZip(b){const u32=o=>b.readUInt32LE(o),u16=o=>b.readUInt16LE(o),e=b.length-22;if(u32(e)!==0x06054b50)return{erro:'sem registro final'};
 const n=u16(e+10),cdT=u32(e+12),cdO=u32(e+16),ents=[];let o=cdO;
 for(let i=0;i<n;i++){if(u32(o)!==0x02014b50)return{erro:'diretório central'};const crc=u32(o+16),tam=u32(o+20),nl=u16(o+28),nome=b.toString('utf8',o+46,o+46+nl),lo=u32(o+42);
  if(u32(lo)!==0x04034b50||u16(lo+8)!==0)return{erro:'cabeçalho local'};const d=b.subarray(lo+30+u16(lo+26)+u16(lo+28),lo+30+u16(lo+26)+u16(lo+28)+tam);
  ents.push({nome,tam,crcOk:zlib.crc32(d)===crc,d});o+=46+nl+u16(o+30)+u16(o+32)}
 return{ents,cdOk:o-cdO===cdT}}
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 ws.addEventListener('message',async m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);
  if(d.method=='Runtime.bindingCalled'&&d.params.name=='__tecla'){const{k,rep}=JSON.parse(d.params.payload),[code,vk,text]=TECLAS[k];
   await cmd('Input.dispatchKeyEvent',{type:text?'keyDown':'rawKeyDown',key:k,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,text,unmodifiedText:text,autoRepeat:!!rep});
   await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk})}});
 await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Runtime.addBinding',{name:'__tecla'});await cmd('Emulation.setFocusEmulationEnabled',{enabled:true});
 await cmd('Page.setDownloadBehavior',{behavior:'allow',downloadPath:BAIXA});const csp=await require('./csp.js')(ws,cmd);
 let falhas=0;const res={};
 for(const[n,F,ua]of[['fase 1 (computador)',FASE1,null],['fase 2 (celular, página recarregada)',FASE2,ANDROID]]){
  if(ua){await cmd('Emulation.setUserAgentOverride',{userAgent:ua,platform:'Android'});await cmd('Page.addScriptToEvaluateOnNewDocument',{source:STUB})}
  await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/`});await sleep(2500);
  const r=await cmd('Runtime.evaluate',{expression:`(${fonte(F)})(${ATRASO})`,awaitPromise:true,returnByValue:true});
  if(r.result?.exceptionDetails){falhas++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}console.log('==',n,'· atraso simulado',Math.round(ATRASO*1000),'ms');
  try{const o=JSON.parse(r.result.result.value);res[n]=o;for(const[k,x]of Object.entries(o))console.log(' '+k.padEnd(20),x)}catch{falhas++;console.log(JSON.stringify(r).slice(0,1500))}
  if(!ua){const zs=fs.readdirSync(BAIXA).filter(f=>f.endsWith('.zip'));console.log(' zip baixado         ',zs.join(' ')||'nenhum');
   if(zs.length){const p=path.join(BAIXA,zs[0]),z=leZip(fs.readFileSync(p));
    if(z.erro){falhas++;console.log(' zip                 ERRO',z.erro)}else{console.log(' zip                 '+z.ents.map(e=>`${e.nome} ${e.tam} B crc=${e.crcOk?'ok':'ERRADO'} RIFF=${e.d.toString('latin1',0,4)}`).join(' | ')+' | diretório central ok='+z.cdOk);
     try{console.log(' tar -tf (outro programa abre?)',execFileSync('tar',['-tf',p],{encoding:'utf8'}).trim().split(/\r?\n/).join(' | '))}catch(e){console.log(' tar -tf             não rodou:',e.message.split('\n')[0])}}}
   else falhas++}}
 // Conferência automática dos resultados principais
 const a=res['fase 1 (computador)']||{},b=res['fase 2 (celular, página recarregada)']||{},ok=(c,txt)=>{if(!c){falhas++;console.log('FALHOU:',txt)}};
 ok(/^take=true/.test(a.gravouLoop||'')&&/Gravar loop/.test(a.gravouLoop),'Page Down grava o loop');ok(/^take=true.*Gravar camada/.test(a.camada2||''),'↓ grava camada');ok(/^take=true/.test(a.camada3||''),'→ grava camada');
 ok(/^3 \| erros 440=(0 ){7}0 \| 660=(0 ){7}0 \| 880=(0 ){7}0$/.test(a.camadas||''),'camadas no tempo');
 ok(/^tocando=false/.test(a.parou||'')&&a.repeticaoIgnorada=='tocando=false'&&/^tocando=true/.test(a.tocou||'')&&a.setaParou=='tocando=false','tocar/parar e repetição');
 ok(/^take=false tocando=false aviso="" campo="a"$/.test(a.campoNome||''),'campo do nome do projeto');ok(a.campoTexto=='take=false tocando=false tecla chegou ao campo sem bloqueio=true','campo de texto');
 ok(/todos iguais ao loop=true/.test(a.tamanhos||''),'tamanho dos WAV');ok(/^440=(0 ){7}0 \| 660=(0 ){7}0 \| 880=(0 ){7}0$/.test(a.alinhadas||''),'WAV alinhados');
 ok(+(a.camadaVezesVolume||'x').match(/dif máx (\S+)/)?.[1]<1e-4,'camada × volume');{const m=(a.somaIgualMix||'').match(/dif máx (\S+) \| em ponto flutuante: (\S+)/);ok(m&&+m[1]<1.5e-4&&+m[2]<1e-6,'soma = mix') /* WAV 16 bits corta para baixo: até 1/32767 por camada */}
 ok(a.semSilenciada=='camada-1.wav camada-3.wav','silenciada fora');ok(!/[<>:/\\]|ção/.test(a.nomeProjeto||'<'),'nome do projeto limpo');
 ok(/^\{"rec":\["Enter"\],"play":\[" "\]\} \| apr=0/.test(a.aprendido||''),'aprender');ok(/^tocando=true camadas=3/.test(a.espacoToca||'')&&a.espacoPara=='tocando=false camadas=3','espaço não aperta o botão com foco');
 ok(a.pageDownSolto=='take=false','tecla antiga solta');ok(/^null/.test(a.voltouPadrao||''),'voltar ao padrão');ok(a.esc=='janela aberta=false | apr=0 | mic=true | padrão mantido=true','Esc');
 ok(b.voltou=='3 camadas'&&/camada-1\.wav \d+","[^"]+camada-2\.wav \d+","[^"]+camada-3\.wav/.test(b.compartilhou||''),'celular: compartilhar com vários arquivos');ok(/^null .*\.zip/.test(b.semCompartilharMulti||''),'celular sem compartilhar: .zip');
 ok(/^take=true/.test(b.pedalNoCelular||''),'pedal no celular');ok(b.esc=='janela aberta=false','Esc no celular');
 if(errs.length){falhas++;console.log('ERROS',errs)}falhas+=csp.relata();console.log(falhas?`FALHAS: ${falhas}`:'TUDO OK');
 try{fs.rmSync(BAIXA,{recursive:true,force:true})}catch{}ws.close();srv.close();srv.closeAllConnections();process.exit(falhas?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
