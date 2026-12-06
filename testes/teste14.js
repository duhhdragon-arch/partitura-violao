// Bateria (06/12/2026). Chrome headless (--mute-audio, microfone falso, PERFIL NOVO). Confere:
// 1) cada levada renderizada num OfflineAudioContext tem som e os ataques caem nos passos esperados;
// 2) tocando de verdade 30 s, a hora agendada de cada passo não acumula erro (conta direta x soma) e nunca sai atrasada;
// 3) troca de ritmo e de andamento tocando; metrônomo e bateria se desligam um ao outro; trocar de aba para;
// 4) looper com a bateria: bateria alinhada ao começo do loop, sem clique, camada gravada sem a bateria (microfone simulado
//    "com fone": só as notas), exportação = camadas, aviso de fone; 5) CSP sem bloqueio.
// 06/12/2026: balada 6/8, valsa e guarânia (as de 3 tempos renderizadas em 3/4 e pondo o app em 3/4) e a virada a cada
// 4 compassos: offline (render com e sem virada: idênticos até o último tempo do 4º compasso), tocando sozinha e no looper
// (valsa, 3/4, 4 compassos: virada no tempo 12 contado do T0).
// Uso: node testes/teste14.js <pasta do app (a que tem index.html)> <porta do Chrome headless>
// O servidor serve a pasta sob /partitura-violao/ em 127.0.0.1 (o gancho window.__P só existe lá).
const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]),port=+process.argv[3],WEB=+(process.env.PORTA||8771);
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(!u.startsWith('/partitura-violao/')){r.writeHead(404);return r.end()}
 let p=path.resolve(path.join(root,u.slice('/partitura-violao/'.length)));if(!p.startsWith(root)){r.writeHead(403);return r.end()}try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html')}catch{}
 fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TESTE=async function(){const P=window.__P,BAT=P.BAT,st=P.st,$=id=>document.getElementById(id),esp=ms=>new Promise(r=>setTimeout(r,ms)),out={};
 // ---- 1) offline: 2 compassos de cada levada no andamento sugerido (4/4; as de 3 tempos em 3/4)
 out.offline={};const sr=48000,t0=.1,perto=(t,L)=>L.some(u=>Math.abs(u-t)<=.006);
 // render de bars compassos; vira = virada ligada
 const rende=async(r,bpb,bars,vira)=>{const bs=60/r.bpm,oc=new OfflineAudioContext(1,Math.ceil((bars*bpb*bs+1.5)*sr),sr),m=oc.createGain(),esp_=[];
  m.gain.value=.7;m.connect(oc.destination); // o mesmo ganho da saída com o volume em 100%
  for(let b=0;b<bars*bpb;b++)for(let s=0;s<r.sub;s++){const t=t0+b*bs+s*bs/r.sub;P.passo(oc,m,t,b,s,bpb,r,bs,vira);const i=((b%bpb)%r.beats)*r.sub+s;if(Object.values(r.v).some(l=>l[i]&&l[i]!='.'))esp_.push(t)}
  return {x:(await oc.startRendering()).getChannelData(0),esp_,bs}};
 // ataque: energia da diferença (realça o agudo, para o ganzá não sumir embaixo do surdo) em janelas de 2 ms;
 // subida forte (×2,5 sobre as janelas de 4 a 8 ms antes) = um ataque
 const ataques=x=>{const W=96,n=Math.floor(x.length/W),E=new Float32Array(n);for(let k=0;k<n;k++){let s=0;for(let i=Math.max(1,k*W);i<(k+1)*W;i++){const d=x[i]-x[i-1];s+=d*d}E[k]=s/W+1e-12}
  const at=[];for(let k=4;k<n;k++){const ant=Math.max(E[k-4],E[k-3],E[k-2]);if(E[k]>ant*2.5&&E[k]>1e-7&&(!at.length||k*W/sr-at[at.length-1]>.03))at.push(k*W/sr)}return at};
 for(const r of P.RIT){const bpb=r.beats==3?3:4,{x,esp_}=await rende(r,bpb,2,false);let pk=0,e=0;for(const v of x){pk=Math.max(pk,Math.abs(v));e+=v*v}const at=ataques(x);
  out.offline[r.id]=`${bpb}/4 pico ${pk.toFixed(2)} rms ${Math.sqrt(e/x.length).toFixed(3)} · ataques ${at.length}, no lugar ${at.filter(t=>perto(t,esp_)).length} · passos com som ${esp_.length}, achados ${esp_.filter(t=>perto(t,at)).length}`+(pk>1?' · SATUROU':'')}
 // virada offline: 5 compassos com e sem; a 1ª amostra diferente deve ser o último tempo do 4º compasso, e os ataques
 // da virada caem na grade dela (4 por tempo, 3 no 6/8); o prato entra no 1 do 5º
 out.viradaOffline={};
 for(const id of['rock','b68','valsa','guarania']){const r=P.RIT.find(q=>q.id==id),bpb=r.beats==3?3:4,A=await rende(r,bpb,5,false),B=await rende(r,bpb,5,true),bs=A.bs;
  // a mixagem do Web Audio pode variar na casa de 1e-7 entre dois renders: "diferente" = mais de 1e-3
  let d0=-1,ant=0;const tv=t0+(4*bpb-1)*bs;for(let i=0;i<A.x.length;i++){const d=Math.abs(A.x[i]-B.x[i]);if(i/sr<tv-.001)ant=Math.max(ant,d);if(d>1e-3){d0=i;break}}const n=r.sub==3?3:4,gv=[...Array(n)].map((_,j)=>tv+j*bs/n),at=ataques(B.x);
  let pk=0;for(const v of B.x)pk=Math.max(pk,Math.abs(v));
  out.viradaOffline[id]=`${bpb}/4 1ª diferença em ${((d0/sr-tv)*1000).toFixed(2)} ms do tempo ${4*bpb} (antes, dif máx ${ant.toExponential(1)}) · ataques da virada na grade ${gv.filter(t=>perto(t,at)).length}/${n} · prato no 1 do 5º ${perto(t0+4*bpb*bs,at)} · pico ${pk.toFixed(2)}`}
 // ---- 2) tocando 30 s (rock 6/8 a 97 bpm: passo de 0,2062 s, que não é exato em binário): hora agendada x conta
 // direta, e folga sobre o relógio na hora de agendar
 P.st.bpb=4;$('tbT').click();await esp(200);$('bRit').value='r68';$('bRit').dispatchEvent(new Event('change'));out.sugerido=st.cnt.bpm+' bpm ao escolher o 6/8 (esperado '+P.RIT.find(r=>r.id=='r68').bpm+')';st.cnt.bpm=97;P.cntSync&&P.cntSync();
 BAT.log=[];$('bTocar').click();out.tocando=BAT.on+' '+$('bTocar').getAttribute('aria-pressed')+' "'+$('bTocar').textContent+'"';
 const c0=st.ctx.currentTime,p0=performance.now();await esp(30000);
 const L=BAT.log;BAT.log=null;const dt=60/97/3;let mx=0,folga=9;L.forEach((q,i)=>{mx=Math.max(mx,Math.abs(q[0]-(L[0][0]+i*dt)));folga=Math.min(folga,q[0]-q[1])});
 out.trintaSeg=`${L.length} passos (esperado ~${Math.round(30/dt)}), desvio máx da conta direta ${(mx*1e6).toFixed(2)} µs, menor folga ao agendar ${(folga*1000).toFixed(1)} ms, relógio do áudio andou ${(st.ctx.currentTime-c0).toFixed(2)} s em ${((performance.now()-p0)/1000).toFixed(2)} s`;
 // ---- 3) troca de ritmo e de andamento tocando
 BAT.log=[];$('bRit').value='samba';$('bRit').dispatchEvent(new Event('change'));await esp(1500);$('bSug').click();await esp(200);$('bUp').click();$('bUp').click();await esp(1500);
 const L2=BAT.log;BAT.log=null;const iv=L2.slice(1).map((q,i)=>+(q[0]-L2[i][0]).toFixed(5));const sub=[...new Set(L2.map(q=>q[5]))].join('/');
 out.troca=`subdivisões ${sub}, bpm ${[...new Set(L2.map(q=>q[4]))].join('→')}, intervalos ${[...new Set(iv)].join(' ')} s · tela ${$('bBpm').value}/${$('tBpm').value}/${$('cBpm').value} bpm · ${$('bInf').textContent}`;
 // cada ritmo tocando 1,2 s
 for(const r of P.RIT){$('bRit').value=r.id;$('bRit').dispatchEvent(new Event('change'));await esp(1200);if(r.id=='valsa')out.compassoValsa=`app ${st.bpb}/4, botão 3/4 ${$('m3').getAttribute('aria-pressed')}, sugerido ${st.cnt.bpm} bpm · ${$('bInf').textContent}`}
 out.todos=BAT.on&&BAT.r==P.RIT[P.RIT.length-1].id;
 // virada tocando sozinha: guarânia (3/4) → rock (4/4) a 180 bpm, virada ligada pelo botão; 12 s
 $('bRit').value='rock';$('bRit').dispatchEvent(new Event('change'));out.compassoRock=`app ${st.bpb}/4 · ${$('bInf').textContent}`;st.cnt.bpm=180;P.cntSync&&P.cntSync();
 if(!BAT.vira)$('bVira').click();await esp(600);BAT.log=[];await esp(12000);const L4=BAT.log;BAT.log=null;const bV=[...new Set(L4.filter(q=>q[6]=='v').map(q=>q[2]))],bA=L4.filter(q=>q[6]=='a').map(q=>q[2]);
 const devia=[...new Set(L4.map(q=>q[2]))].filter(b=>b%16==15);
 out.viradaSozinha=`botão ${$('bVira').getAttribute('aria-pressed')} · tempos com virada ${bV.join(',')} (deviam ser ${devia.join(',')}) · prato em ${bA.join(',')} · guardado ${localStorage.getItem('partitura.bat')}`;
 // metrônomo x bateria
 $('tOuv').click();await esp(200);out.metronomoParaBateria=`bateria=${BAT.on} metrônomo=${$('tOuv').getAttribute('aria-pressed')}`;
 $('bTocar').click();await esp(200);out.bateriaParaMetronomo=`bateria=${BAT.on} metrônomo=${$('tOuv').getAttribute('aria-pressed')}`;
 $('bVol').value='40';$('bVol').dispatchEvent(new Event('input'));out.volume=BAT.vol+' '+$('bVolV').textContent+' guardado='+localStorage.getItem('partitura.bat');
 $('tbF').click();await esp(200);out.abaParaBateria=!BAT.on;$('tbT').click();await esp(200);
 // ---- 4) looper com a bateria (valsa com virada: o 3/4 vem da levada), microfone "com fone": só as notas, sem o som de saída
 const LP=P.LP;LP.voltou=true;LP.modo='loop';const D=.137;
 LP.fakeIn=ctx=>{const d=ctx.createDelay(2);d.delayTime.value=D;window.__mic=d;const g=ctx.createGain();g.gain.value=0;d.connect(g);g.connect(ctx.destination);return d};
 $('bRit').value='valsa';$('bRit').dispatchEvent(new Event('change'));$('bTocar').click();await esp(300);
 $('lpBtn').click();for(let i=0;i<60&&!LP.ctx;i++)await esp(100);await esp(300);
 out.looperAberto=`ctx=${!!LP.ctx} bateria=${BAT.on} botão="${$('lpBat').textContent}" ${$('lpBat').getAttribute('aria-pressed')}`;
 const {lpSetLat}=await import('./js/looper.js');lpSetLat(Math.round(D*1000),'calibrado');
 // conta cliques do metrônomo (osciladores em 2093/2637 Hz) enquanto o loop grava
 let cliques=0;const OS=AudioContext.prototype.createOscillator;LP.ctx.createOscillator=function(){const o=OS.call(this),st0=o.start.bind(o);o.start=(t,...a)=>{if([2093,2637].includes(o.frequency.value)&&t>=(LP.T0??1e9)-.001)cliques++;return st0(t,...a)};return o};
 BAT.log=[];LP.n=4;st.cnt.bpm=120;$('lpRec').click();for(let i=0;i<50&&LP.T0==null;i++)await esp(20);const T0=LP.T0,bs=.5;out.avisoFone=$('lpM').textContent;
 const nota=(t,f)=>{const c=LP.ctx,o=OS.call(c),g=c.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g);g.connect(window.__mic);o.start(t);o.stop(t+.4)};
 for(let i=0;i<LP.nb;i++)nota(T0+i*bs,440);while(!LP.layers.length&&LP.take)await esp(100);
 const L3=BAT.log;BAT.log=null;const fora=L3.filter(q=>Math.abs((q[0]-T0)/(bs/q[5])-Math.round((q[0]-T0)/(bs/q[5])))>1e-6).length;
 out.looperBateria=`compasso do looper ${LP.bpb}/4, ${LP.nb} tempos · ${L3.length} passos, 1º em T0+${((L3[0][0]-T0)*1000).toFixed(3)} ms, fora da grade ${fora}, cliques depois da contagem ${cliques}`;
 const tb=q=>Math.round((q[0]-T0)/bs-q[3]/q[5]);out.looperVirada=`tempos com virada (do T0) ${[...new Set(L3.filter(q=>q[6]=='v').map(tb))].join(',')} (esperado 11 = último tempo do 4º compasso de 3) · prato ${L3.filter(q=>q[6]=='a').map(tb).join(',')||'-'}`;
 // camada: só as notas (440 Hz nos tempos), nada da bateria: energia fora das notas ~0
 const y=LP.layers[0].buf.getChannelData(0),lsr=LP.sr;let fz=0,nt=0;for(let i=0;i<y.length;i++){const t=i/lsr,ph=t%bs;if(ph>.42&&ph<.49)fz=Math.max(fz,Math.abs(y[i]));else if(ph<.1)nt=Math.max(nt,Math.abs(y[i]))}
 out.camada=`pico nas notas ${nt.toFixed(3)}, pico entre as notas (onde só a bateria soaria) ${fz.toExponential(1)}`;
 const ex=P.lpExporta();let dd=0;for(let i=0;i<LP.len;i+=5)dd=Math.max(dd,Math.abs(ex.y[i]-y[i]*.9));out.exportacao=`= camada × 0,9 (dif máx ${dd.toExponential(1)})`;
 $('lpBat').click();await esp(100);out.desligaNoLooper=`${BAT.on} "${$('lpBat').textContent}"`;
 $('lp').close();await esp(300);out.fechouLooper=`bateria=${BAT.on} (desligada dentro do looper: não volta)`;
 return JSON.stringify(out)};
(async()=>{await new Promise(r=>srv.listen(WEB,'127.0.0.1',r));const t=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let id=0;const pend={},errs=[];ws.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}
  if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);if(d.method=='Runtime.consoleAPICalled'&&d.params.type=='error')errs.push(d.params.args.map(a=>a.value??a.description).join(' '))});
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 await cmd('Runtime.enable');await cmd('Page.enable');const csp=await require('./csp.js')(ws,cmd);
 await cmd('Page.navigate',{url:`http://127.0.0.1:${WEB}/partitura-violao/`});await sleep(3000);
 const r=await cmd('Runtime.evaluate',{expression:`(${TESTE.toString()})()`,awaitPromise:true,returnByValue:true});
 if(r.result?.exceptionDetails)console.log('EXCEÇÃO',r.result.exceptionDetails.exception?.description);
 try{const o=JSON.parse(r.result.result.value);for(const[k,x]of Object.entries(o))if(typeof x=='object')for(const[a,b]of Object.entries(x))console.log(' '+(k+' '+a).padEnd(22),b);else console.log(' '+k.padEnd(22),x)}catch{console.log(JSON.stringify(r).slice(0,1500))}
 console.log(errs.length?'ERROS '+JSON.stringify(errs):'Console: sem erros');csp.relata();ws.close();srv.close();srv.closeAllConnections();process.exit(0)})().catch(e=>{console.error('ERRO',e);process.exit(1)});
