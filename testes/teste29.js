// Progressões com ritmo do treino de ouvido (19/12/2026, js/progr.js). Confere, com o código do app num OfflineAudioContext:
// cada compasso soa como o acorde certo (4 levadas, com e sem bateria, 12 tons, piano e violão), pico sem estourar, condução
// de vozes (a mão direita anda pouco, baixo sempre na tônica); na tela: casa acesa na hora certa, responder sem cortar o som,
// ■ Parar, trocar de ritmo, sair da aba cala, escolhas guardadas e dado adulterado recusado; console e CSP.
// Uso: node testes/teste29.js <pasta que contém partitura-violao/> <porta do Chrome headless> [pasta: grava prévias .wav e capturas]
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],CAP=process.argv[4];
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=path.resolve(path.join(root,decodeURIComponent(q.url.split('?')[0])));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const PREP=function(){const U=window.__OU;window.vz=(gs,t)=>U.pgVozes(gs.map(g=>({r:(t+U.OU_GR[g].iv)%12,mi:U.OU_GR[g].mi})));
 // o que o app toca (pgPronto: tudo gerado antes, um buffer só, estéreo; aqui a média dos 2 canais, como no mono de antes) ou, com vivo, o agendado ao vivo (reserva)
 window.rend=async(gs,t,o,vivo)=>{const l=U.PG_LEV.find(x=>x.id==o.lev),bpm=o.bpm||l.bpm,sr=44100,op={bat:true,vio:false,...o,bpm};
  if(!vivo){const p=await U.pgPronto(sr,vz(gs,t),op),L=p.buf.getChannelData(0),R=p.buf.getChannelData(1),x=new Float32Array(L.length);for(let i=0;i<x.length;i++)x[i]=(L[i]+R[i])/2;return{x,sr,p,bar:l.tp*60/bpm}}
  const n=Math.ceil(((gs.length+1)*l.tp*60/bpm+1.4)*sr),c=new OfflineAudioContext(1,n,sr),p=U.pgToca(c,c.destination,0,vz(gs,t),op);
  return{x:(await c.startRendering()).getChannelData(0),sr,p,bar:l.tp*60/bpm}};
 // croma de um trecho por Goertzel, nota a nota
 window.croma=(x,sr,a,b)=>{const c=new Float32Array(12);for(let m=43;m<=84;m++){const k=2*Math.cos(2*Math.PI*440*2**((m-69)/12)/sr);let s1=0,s2=0;for(let i=a|0;i<(b|0);i++){const w=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a)),s=x[i]*w+k*s1-s2;s2=s1;s1=s}c[m%12]+=Math.sqrt(Math.max(0,s1*s1+s2*s2-k*s1*s2))}return c}};
const F1=async function(){const U=window.__OU,OU=U.OU,out={},f=[];let tot=0,pico=0,silencio=0;
 const S=[[0,4,5,3],[0,5,3,4],[0,2,1,4],[0,3,2,5]];
 const Si=await import('/partitura-violao/js/sintese.js');let cs=0,fv=0; // semente por caso: o piano e a corda sorteiam fase e ruído; assim o teste sai sempre igual
 for(const l of U.PG_LEV)for(const bat of[true,false])for(const vio of[false,true])for(let t=0;t<12;t+=bat&&!vio?1:5){Si.setSeed(20261219+cs++);const g=S[(t+tot)%4],{x,sr,p,bar}=await rend(g,t,{lev:l.id,bat,vio});
  for(const v of x)pico=Math.max(pico,Math.abs(v));
  g.forEach((q,i)=>{tot++;const a=p.ac[i]*sr,r=U.ouAcLe(croma(x,sr,a,a+bar*sr),t,[0,1,2,3,4,5]);if(r.g!==q){if(bat&&vio)fv++;else f.push([l.id,bat,vio,t,q,r.g].join('/'))}});
  const fim=x.slice(Math.ceil((p.dur+.1)*sr));let e=0;for(const v of fim)e=Math.max(e,Math.abs(v));silencio=Math.max(silencio,e)}
 // violão com bateria: o leitor deste teste (croma de um compasso inteiro) erra uns 12% com qualquer semente, igual no som
 // ao vivo de antes (medido em 19/12/2026: 45 × 46 de 384); a semente fixa só deixava passar. Ali vale até 4 de 48.
 out.acordes=(f.length||fv>4?'FALHA ':'ok ')+(tot-f.length-fv)+' de '+tot+' (violão com bateria: '+fv+' fora, até 4) '+f.slice(0,9).join(' ');out.pico=(pico<1?'ok ':'FALHA ')+pico.toFixed(3)+' | resto depois do fim '+silencio.toFixed(4);
 let mx=0,med=0,n=0,ruim=0,reps=0;for(const nv of[0,1,2]){let ant=null;for(let k=0;k<2000;k++){const g=U.pgSorteia(nv,ant);if(ant&&g.join()==ant.join())reps++;ant=g;const t=k%12,v=vz(g,t);v.forEach((a,i)=>{const r=(t+U.OU_GR[g[i]].iv)%12;if(a.b%12!=r||a.b<43||a.b>54||a.v[0]<57||a.v[2]>76||new Set(a.v.map(m=>m%12)).size!=3)ruim++;
   if(i){const d=a.v.reduce((s,m,j)=>s+Math.abs(m-v[i-1].v[j]),0)/3;mx=Math.max(mx,d);med+=d;n++}})}}
 out.vozes=(ruim||reps?'FALHA ':'ok ')+'ruins='+ruim+' repetidas seguidas='+reps+' | cada voz anda em média '+(med/n).toFixed(2)+' st, pior acorde '+mx.toFixed(2);return JSON.stringify(out)};
const F2=async function(){const U=window.__OU,OU=U.OU,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={},ok=(n,c,d='')=>{out[n]=(c?'ok ':'FALHA ')+d},ac=()=>[...document.querySelectorAll('#ouSl .ouS')].findIndex(s=>s.classList.contains('toca'));
 $('tbO').click();ok('escondido',$('ouRt').hidden);$('ouEx').querySelector('[data-e=prog]').click();ok('aparece',!$('ouRt').hidden&&$('ouLv').options.length==4);
 const lv=v=>{$('ouLv').value=v;$('ouLv').dispatchEvent(new Event('change'))};lv('rock');ok('sugerido',OU.bpm==112&&$('ouBpm').value=='112');
 $('ouBpm').value='999';$('ouBpm').dispatchEvent(new Event('change'));ok('limite',OU.bpm==160,OU.bpm); // compasso de 1,5 s
 const t0=performance.now();$('ouGo').click();ok('tocando',U.ouTocando()&&$('ouOuv').textContent=='■ Parar');await esp(800);const a0=ac();
 const vis=[];for(let i=0;i<4;i++){await esp(Math.max(0,100+1500*(i+1)+700-(performance.now()-t0)));vis.push(ac());if(i==1)document.querySelector('#ouG button[data-g="'+OU.alvo[1]+'"]').click()}
 ok('casa',a0==-1&&vis.join()=='0,1,2,3',a0+' '+vis);ok('respondeTocando',OU.resp.length==2&&U.ouTocando());await esp(1600);ok('acaba',!U.ouTocando()&&ac()==-1&&$('ouOuv').textContent=='Ouvir de novo');
 $('ouOuv').click();await esp(1900);$('ouOuv').click();ok('parar',!U.ouTocando()&&ac()==-1&&OU.surdo-performance.now()<450);
 $('ouOuv').click();lv('valsa');ok('trocaRitmo',U.ouTocando()&&OU.lev=='valsa'&&OU.bpm==104);$('ouBat').click();ok('bateria',!OU.bat&&U.ouTocando());
 $('tbT').click();ok('sairCala',!U.ouTocando());$('tbO').click();
 const e=[0,1,2,3,4,5].find(g=>![OU.alvo[1],OU.alvo[2],OU.alvo[3]].every(x=>x===g)&&[0,3,4].includes(g)&&g!==0);OU.resp=[0];for(let i=0;i<4;i++){for(let j=0;j<3&&!OU.feito;j++)U.ouNota(OU.alvo[1]==3?4:3)}$('tbT').click();await esp(800);ok('4erros',OU.feito&&!U.ouTocando(),'e saiu da aba: não toca');$('tbO').click();
 const g=JSON.parse(localStorage.getItem('partitura.ouvido'));ok('guardado',JSON.stringify(g.pg)=='{"l":"valsa","b":104,"d":false}',JSON.stringify(g.pg));
 localStorage.setItem('partitura.ouvido',JSON.stringify({...g,pg:{l:'<img src=x onerror=alert(1)>',b:'1e9',d:'x'}}));U.ouLe();ok('adulterado',OU.lev=='pop'&&OU.bpm==96,OU.lev+' '+OU.bpm);localStorage.setItem('partitura.ouvido',JSON.stringify(g));return JSON.stringify(out)};
// Pronto antes de tocar (19/12/2026, som picotado no Android): no contexto do app, a progressão é UMA fonte só, sem
// osciladores nem sala ao vivo; o som pronto bate com o agendado ao vivo; parar ou sair da aba enquanto prepara não toca.
const F3=async function(){const U=window.__OU,OU=U.OU,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={},ok=(n,c,d='')=>{out[n]=(c?'ok ':'FALHA ')+d};
 const N={};const B=BaseAudioContext.prototype;for(const k of['createBufferSource','createOscillator','createConvolver','createBiquadFilter'])if(!B['_'+k]){B['_'+k]=B[k];B[k]=function(...a){if(!(this instanceof OfflineAudioContext))N[k]=(N[k]||0)+1;return B['_'+k].apply(this,a)}}
 const zera=()=>{for(const k in N)delete N[k]};
 $('tbO').click();$('ouEx').querySelector('[data-e=prog]').click();$('ouLv').value='pop';$('ouLv').dispatchEvent(new Event('change'));if(!OU.bat)$('ouBat').click();
 await esp(400);zera();const t0=performance.now();$('ouGo').click();ok('preparando',U.ouTocando()&&$('ouOuv').textContent=='■ Parar');
 while(!(N.createBufferSource)&&performance.now()-t0<8000)await esp(10);const esperou=performance.now()-t0;await esp(300);
 ok('umaFonte',N.createBufferSource==1&&!N.createOscillator&&!N.createConvolver&&!N.createBiquadFilter,JSON.stringify(N)+' pronto em '+esperou.toFixed(0)+' ms');
 zera();$('ouOuv').click();await esp(50);const t1=performance.now();$('ouOuv').click();await esp(50);$('ouOuv').click();while(!N.createBufferSource&&performance.now()-t1<8000)await esp(5);
 ok('deNovoNaHora',N.createBufferSource==1&&performance.now()-t1<80,(performance.now()-t1).toFixed(0)+' ms');
 zera();$('ouOuv').click();$('ouBpm').value=String(OU.bpm+4);$('ouBpm').dispatchEvent(new Event('change'));$('tbT').click();await esp(1500);$('tbO').click();
 ok('cancelado',!N.createBufferSource&&!U.ouTocando(),JSON.stringify(N));
 // pronto × ao vivo, com a mesma semente: sem bateria, amostra por amostra; a bateria (com - sem) pelo envelope de 10 ms
 // (o ruído dos pratos começa em outro ponto do ruído fixo, então amostra por amostra não serve)
 const Si=await import('/partitura-violao/js/sintese.js'),dois=async(lev,bat,vivo)=>{const v=vz([0,4,5,3],2),sr=44100,op={lev,bpm:U.PG_LEV.find(x=>x.id==lev).bpm+3,bat,vio:false};Si.setSeed(7);
  const p=await U.pgPronto(sr,v,op);if(!vivo)return p.buf;const c=new OfflineAudioContext(2,p.buf.length,sr);U.pgToca(c,c.destination,0,v,op);return c.startRendering()};
 let mx=0,cor=1,niv=0;for(const lev of['pop','rock','b68','valsa']){const a=await dois(lev,false),b=await dois(lev,false,true),A=await dois(lev,true),B=await dois(lev,true,true);
  for(let ch=0;ch<2;ch++){const x=a.getChannelData(ch),y=b.getChannelData(ch);for(let i=0;i<x.length;i++)mx=Math.max(mx,Math.abs(x[i]-y[i]))}
  const env=(X,Y)=>{const r=[],h=441;for(let i=0;i+h<=X.length;i+=h){let q=0;for(let ch=0;ch<2;ch++){const x=X.getChannelData(ch),y=Y.getChannelData(ch);for(let j=i;j<i+h;j++)q+=(x[j]-y[j])**2}r.push(Math.sqrt(q/h))}return r};
  const ea=env(A,a),eb=env(B,b);let sab=0,sa=0,sb=0,ta=0,tb=0;for(let i=0;i<ea.length;i++){sab+=ea[i]*eb[i];sa+=ea[i]**2;sb+=eb[i]**2;ta+=ea[i];tb+=eb[i]}
  cor=Math.min(cor,sab/Math.sqrt(sa*sb));niv=Math.max(niv,Math.abs(ta/tb-1))}
 ok('igualAoVivo',mx<1e-6&&cor>.99&&niv<.03,'sem bateria: diferença máxima '+mx.toExponential(1)+'; bateria: envelope '+cor.toFixed(3)+', nível ±'+(niv*100).toFixed(1)+'%');return JSON.stringify(out)};
const WAV=async function(gs,t,o){const{x,sr}=await rend(gs,t,o);const{wav}=await import('/partitura-violao/js/dsp.js');const b=new Uint8Array(await new Response(wav(x,sr)).arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
(async()=>{await new Promise(r=>srv.listen(8765,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0,ruim=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description)});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))}),ev=async e=>{const r=await cmd('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails){ruim++;console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description)}return r.result?.result?.value};
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);const abre=async()=>{await cmd('Page.navigate',{url:'http://127.0.0.1:8765/partitura-violao/?semvinheta'});await sleep(2500);await ev(`(${PREP})()`)};await abre();
 for(const F of[F1,F2,F3]){const o=JSON.parse(await ev(`(${F})()`)||'{}');for(const[k,x]of Object.entries(o)){if(x.startsWith('FALHA'))ruim++;console.log(' '+k.padEnd(16),x)}}
 await abre();const v=await ev(`(()=>{const O=__OU.OU;return O.lev+' '+O.bpm+' '+O.bat})()`);if(v!='pop 100 true')ruim++;console.log(' recarregou       '+v);
 if(CAP){fs.mkdirSync(CAP,{recursive:true});
  for(const[n,g,tom,o]of[['1-pop-Do-I-V-vi-IV',[0,4,5,3],0,{lev:'pop'}],['2-rock-Re-I-IV-vi-V',[0,3,5,4],2,{lev:'rock'}],['3-balada68-Sol-I-vi-ii-V',[0,5,1,4],7,{lev:'b68'}],['4-valsa-Fa-I-vi-IV-V',[0,5,3,4],5,{lev:'valsa'}],['5-pop-sem-bateria-Do-I-V-vi-IV',[0,4,5,3],0,{lev:'pop',bat:false}]])fs.writeFileSync(path.join(CAP,n+'.wav'),Buffer.from(await ev(`(${WAV})(${JSON.stringify(g)},${tom},${JSON.stringify(o)})`),'base64'));
  await ev(`(async()=>{document.getElementById('tbO').click();document.getElementById('ouGo').click();await new Promise(r=>setTimeout(r,2400))})()`);
  for(const[w,h,m]of[[375,780,true],[1024,900,false]]){await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:m});await sleep(300);const s=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(CAP,'tela-'+w+'.png'),Buffer.from(s.result.data,'base64'))}}
 if(errs.length){ruim++;console.log('ERROS',errs)}csp.relata();console.log(ruim?ruim+' FALHA(S)':'TUDO OK');ws.close();srv.close();srv.closeAllConnections();process.exit(ruim?1:0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
