// Bateria de acompanhamento: levadas sintetizadas aqui mesmo (Web Audio), agendadas no relógio do áudio.
import {st} from './estado.js';
import {$} from './dom.js';
import {pvStop,clampB,cntSync,R} from './gravar.js'; // usados só dentro de funções (o gravar.js roda depois deste)

// ---- Bateria (06/12/2026, pedido de um músico que usa o app: "amostras de ritmo de bateria para inserir como acompanhamento:
// rock, rock pop, rock 6/8, forró, vaneirão, samba"). Nada de amostra gravada nem arquivo de fora (a CSP nem deixaria):
// cada batida é montada na hora com osciladores e ruído filtrado. As levadas são grades de passos escritas aqui.
// Andamento: o MESMO do metrônomo (st.cnt.bpm). Um "tempo" da levada = um clique do metrônomo. No 6/8 (sentido em 12/8),
// o tempo é a semínima pontuada, dividida em 3. Compasso: a levada recomeça a cada compasso do app (st.bpb): em 4/4 as de
// 2 tempos (forró, vaneirão, samba) cabem 2 vezes. Valsa e guarânia têm 3 tempos: escolhê-las (ou tocar com elas) põe o
// app em 3/4, e as outras voltam a 4/4 (batCompasso). Com gravação de verdade aberta, o compasso não muda sozinho.

// ---- Sons. Ruído branco fixo (mesma semente: sai sempre igual, inclusive no teste offline), 1 s por contexto de áudio.
const RB=new WeakMap();
function ruido(c){let b=RB.get(c);if(!b){const n=c.sampleRate,x=new Float32Array(n);let s=20261206;for(let i=0;i<n;i++){s=(s*1664525+1013904223)>>>0;x[i]=s/2147483648-1}
 b=c.createBuffer(1,n,c.sampleRate);b.copyToChannel(x,0);RB.set(c,b)}return b}
// Envelope: sobe em a segundos até pk e cai (exponencial) até quase zero em d segundos
function env(g,t,pk,a,d){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(pk,t+a);g.gain.exponentialRampToValueAtTime(1e-4,t+a+d)}
// Ruído filtrado (tipo: lowpass | highpass | bandpass)
function nz(c,o,t,tipo,f,Q,pk,d,a=.001){const s=c.createBufferSource(),fi=c.createBiquadFilter(),g=c.createGain();s.buffer=ruido(c);fi.type=tipo;fi.frequency.value=f;fi.Q.value=Q;
 env(g,t,pk,a,d);s.connect(fi);fi.connect(g);g.connect(o);s.start(t,(t*7.31)%.9);s.stop(t+a+d+.02);return g}
// Tom com a altura caindo de f0 para f1 em ft segundos (pele de tambor)
function tn(c,o,t,f0,f1,ft,tipo,pk,d,a=.002){const s=c.createOscillator(),g=c.createGain();s.type=tipo;s.frequency.setValueAtTime(f0,t);if(f1!=f0)s.frequency.exponentialRampToValueAtTime(f1,t+ft);
 env(g,t,pk,a,d);s.connect(g);g.connect(o);s.start(t);s.stop(t+a+d+.02)}
// Metal (triângulo): parciais inarmônicas, longe de 2093/2637 Hz (as frequências do clique que o looper procura)
const metal=(c,o,t,pk,d)=>[[3100,1],[5270,.6],[7440,.35]].forEach(([f,k])=>tn(c,o,t,f,f,0,'sine',pk*k,d,.001));
// Chimbal aberto é abafado pelo fechado que vem depois (como o pé fechando o chimbal)
const ABERTO=new WeakMap();
export const VOZ={
 bumbo:(c,o,t,v)=>{tn(c,o,t,160,48,.09,'sine',.95*v,.38);nz(c,o,t,'bandpass',3000,1,.12*v,.012)},
 caixa:(c,o,t,v)=>{tn(c,o,t,230,180,.05,'triangle',.35*v,.11);nz(c,o,t,'bandpass',2600,.7,.55*v,.17)},
 aro:(c,o,t,v)=>{tn(c,o,t,1750,1650,.02,'triangle',.22*v,.035);tn(c,o,t,430,400,.03,'triangle',.25*v,.05);nz(c,o,t,'bandpass',2300,3,.25*v,.03)},
 chf:(c,o,t,v)=>{const g=ABERTO.get(o);if(g&&g.t<t&&t<g.t+.4){const p=g.g.gain;if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t);else p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.008)}
  nz(c,o,t,'highpass',7500,.7,.26*v,.045)},
 cha:(c,o,t,v)=>{ABERTO.set(o,{t,g:nz(c,o,t,'highpass',6500,.7,.22*v,.32,.003)})},
 zgrave:(c,o,t,v)=>{tn(c,o,t,115,62,.12,'sine',.95*v,.45);tn(c,o,t,200,150,.04,'triangle',.16*v,.08);nz(c,o,t,'lowpass',900,.7,.22*v,.03)},
 zbac:(c,o,t,v)=>{nz(c,o,t,'bandpass',3200,1.2,.42*v,.035);tn(c,o,t,900,700,.02,'triangle',.1*v,.03)},
 trf:(c,o,t,v)=>metal(c,o,t,.11*v,.05),
 tra:(c,o,t,v)=>metal(c,o,t,.09*v,.7),
 surdo:(c,o,t,v)=>{tn(c,o,t,72,54,.2,'sine',1*v,.75);nz(c,o,t,'lowpass',600,.7,.2*v,.04)},
 surdom:(c,o,t,v)=>{tn(c,o,t,76,58,.08,'sine',.75*v,.14);nz(c,o,t,'lowpass',700,.7,.18*v,.03)},
 tamb:(c,o,t,v)=>{tn(c,o,t,830,770,.02,'sine',.32*v,.07);nz(c,o,t,'bandpass',4000,1,.22*v,.03)},
 ganza:(c,o,t,v)=>{nz(c,o,t,'bandpass',7000,.8,.2*v,.06,.008)},
 // 06/12/2026 (balada, valsa, guarânia, virada): prato de condução, escovinha, tons e prato de ataque
 cond:(c,o,t,v)=>{[[3350,.5],[4710,.32],[5930,.22]].forEach(([f,k])=>tn(c,o,t,f,f,0,'sine',.07*k*v,.5,.001));nz(c,o,t,'highpass',6200,.7,.14*v,.35,.002)},
 esc:(c,o,t,v)=>{nz(c,o,t,'bandpass',3400,.6,.3*v,.13,.012);tn(c,o,t,210,190,.04,'triangle',.08*v,.06)},
 tom1:(c,o,t,v)=>{tn(c,o,t,240,185,.12,'sine',.7*v,.28);nz(c,o,t,'bandpass',1800,1,.12*v,.03)},
 tom2:(c,o,t,v)=>{tn(c,o,t,170,128,.14,'sine',.75*v,.34);nz(c,o,t,'bandpass',1400,1,.12*v,.03)},
 tom3:(c,o,t,v)=>{tn(c,o,t,118,86,.16,'sine',.85*v,.42);nz(c,o,t,'lowpass',1000,.7,.14*v,.035)},
 ataque:(c,o,t,v)=>{nz(c,o,t,'highpass',4800,.6,.26*v,1.3,.002);nz(c,o,t,'bandpass',8500,.8,.12*v,.8,.002)}};
export const VEL={X:1,x:.72,o:.38};

// ---- Levadas (escritas para o app). Uma linha por instrumento, um caractere por passo: X forte, x normal, o fraco, . nada.
// sub = passos por tempo (2 colcheias, 4 semicolcheias, 3 tercina do 6/8); beats = tempos da levada. bpm = sugestão.
export const RIT=[
 {id:'rock',n:'Rock',f:'4/4',bpm:110,sub:2,beats:4,v:{
  chf:'XxXxXxXx',
  bumbo:'x...xx..',
  caixa:'..X...X.'}},
 {id:'pop',n:'Rock pop',f:'4/4',bpm:96,sub:4,beats:4,v:{
  chf:'x.o.x.o.x.o.x...',
  cha:'..............x.',
  bumbo:'x.....x.x.......',
  aro:'....x.......x..o'}},
 {id:'r68',n:'Rock 6/8',f:'6/8 (sentido em 12/8)',bpm:62,sub:3,beats:4,v:{
  chf:'XxxXxxXxxXxx',
  bumbo:'x....xx.....',
  caixa:'...X.....X..'}},
 {id:'forro',n:'Forró (baião)',f:'2/4',bpm:92,sub:4,beats:2,v:{
  zgrave:'X..x..o.',
  zbac:'..x.x..x',
  trf:'xx.xxx.x',
  tra:'..x...x.'}},
 {id:'vaneira',n:'Vaneirão',f:'2/4',bpm:132,sub:4,beats:2,v:{
  bumbo:'X...X...',
  caixa:'o.X.o.Xx',
  chf:'x.x.x.x.'}},
 {id:'samba',n:'Samba',f:'2/4',bpm:96,sub:4,beats:2,v:{
  surdom:'x.......',
  surdo:'....X...',
  tamb:'x.xx.x.x',
  ganza:'XxxxXxxx'}},
 // 06/12/2026, ritmos de música de igreja. Balada 6/8: como o rock 6/8 (12/8, tempo = semínima pontuada), mais lenta e
 // macia: condução no lugar do chimbal, aro no lugar da caixa, bumbo leve com uma antecipação no fim.
 {id:'b68',n:'Balada 6/8',f:'6/8 (sentido em 12/8)',bpm:50,sub:3,beats:4,v:{
  cond:'xooxooxooxoo',
  bumbo:'x.....x.o...',
  aro:'...x.....x..'}},
 // Valsa: "pum-tchi-tchi", bumbo no 1, escovinha no 2 e no 3, condução em colcheias
 {id:'valsa',n:'Valsa',f:'3/4',bpm:96,sub:2,beats:3,v:{
  bumbo:'X.....',
  esc:'..x.x.',
  cond:'x.o.oo'}},
 // Guarânia: 3/4 com o bumbo em 6/8 por baixo (1 e o "e" do 2: o balanço de 2 contra 3), aro no 2 e no 3
 {id:'guarania',n:'Guarânia',f:'3/4',bpm:76,sub:2,beats:3,v:{
  bumbo:'X..x..',
  aro:'..x.x.',
  ganza:'xoxoxo'}}];
export const rit=id=>RIT.find(r=>r.id==id)||RIT[0];
// Virada (06/12/2026): no último tempo de cada 4º compasso, no lugar da levada, e o prato de ataque no 1 seguinte.
// Grade própria: 4 passos no tempo (semicolcheias), ou 3 nas levadas de tercina (6/8).
export const VIRA={4:{caixa:'Xx..',tom1:'..x.',tom2:'...X'},3:{caixa:'X..',tom1:'.x.',tom3:'..X'}};
// Um passo: toca o que a levada tem nele. b = tempo desde o início, s = passo dentro do tempo, bpb = tempos por compasso.
// bs (segundos por tempo) e vira: com a virada ligada. Devolve 'v' no tempo da virada, 'a' no prato de ataque (para o log).
export function passo(c,o,t,b,s,bpb,r=rit(BAT.r),bs=0,vira=false){
 if(vira&&bs){const cp=Math.floor(b/bpb);
  if(cp%4==3&&b%bpb==bpb-1){if(s==0){const g=VIRA[r.sub==3?3:4],n=r.sub==3?3:4;for(const k in g)for(let j=0;j<n;j++)if(VEL[g[k][j]])VOZ[k](c,o,t+j*bs/n,VEL[g[k][j]])}return 'v'}
  if(cp%4==0&&cp>0&&b%bpb==0&&s==0){VOZ.ataque(c,o,t,.8);passo(c,o,t,b,s,bpb,r);return 'a'}}
 const i=((b%bpb)%r.beats)*r.sub+s;for(const k in r.v){const ch=r.v[k][i];if(VEL[ch])VOZ[k](c,o,t,VEL[ch])}}

// ---- Estado e saída. Volume próprio (0 a 1), guardado no aparelho junto com o ritmo (partitura.bat, validado).
export const BAT={on:false,r:'rock',vol:.8,amb:.4,vira:false,zera:false,iv:0,next:0,b:0,s:0,lp:false,lpT0:null,lb:0,ls:0,bt:[],log:null};
try{const o=JSON.parse(localStorage.getItem('partitura.bat')||'null');if(o&&typeof o=='object'){if(RIT.some(r=>r.id===o.r))BAT.r=o.r;if(Number.isFinite(o.vol))BAT.vol=Math.max(0,Math.min(1,o.vol));if(Number.isFinite(o.amb))BAT.amb=Math.max(0,Math.min(1,o.amb));BAT.vira=o.vira===true}}catch(e){}
const batSalva=()=>{try{localStorage.setItem('partitura.bat',JSON.stringify({r:BAT.r,vol:BAT.vol,amb:BAT.amb,vira:BAT.vira}))}catch(e){}};
// ---- Ambiente (06/12/2026, pedido de um músico: "muito sintético, o bumbo e a caixa precisam de um pouco mais de
// reverberação"). Como numa mesa de som: o seco vai direto e um envio passa por uma sala (ConvolverNode). A resposta ao
// impulso da sala é gerada aqui (nada baixado): reflexões iniciais em 7–31 ms, depois ruído que decai (RT60 ~0,9 s) e vai
// ficando abafado (o ar e as paredes engolem o agudo primeiro); os dois canais com ruídos diferentes abrem o estéreo.
// O envio corta abaixo de 90 Hz para o grave do bumbo não embolar. Ambiente 0 = só o seco (igual ao de antes).
const SALA=new WeakMap();
export function sala(c){let b=SALA.get(c);if(b)return b;const sr=c.sampleRate,n=Math.ceil(1.2*sr);b=c.createBuffer(2,n,sr);
 const ini=[[.007,.5],[.011,-.35],[.017,.3],[.023,-.22],[.031,.18]];
 for(let ch=0;ch<2;ch++){const x=b.getChannelData(ch);let sd=777+ch*4242,lp=0;
  for(let i=0;i<n;i++){sd=(sd*1664525+1013904223)>>>0;const t=i/sr,r=sd/2147483648-1,k=.55-.4*Math.min(1,t/1.2); // k: quanto agudo passa
   lp+=k*(r-lp);x[i]=t<.012?0:lp*Math.exp(-6.9*t/.9)*Math.min(1,(t-.012)/.01)}
  for(const[t,a]of ini){const i=Math.round((t+ch*.0013)*sr);if(i<n)x[i]+=a}}
 SALA.set(c,b);return b}
const SAI=new WeakMap(); // por contexto/destino: {e: entrada das vozes, m: volume da bateria, a: quanto vai para a sala}
export function saida(c,dest){const d=dest||c.destination;let o=SAI.get(d);
 if(!o){const m=c.createGain(),e=c.createGain(),a=c.createGain(),hp=c.createBiquadFilter();m.gain.value=BAT.vol*.7;a.gain.value=BAT.amb*1.8;
  hp.type='highpass';hp.frequency.value=90;e.connect(m);e.connect(hp);hp.connect(a);m.connect(d);
  try{const cv=c.createConvolver();cv.buffer=sala(c);a.connect(cv);cv.connect(m)}catch(err){} // sem convolver: fica só o seco
  o={e,m,a};SAI.set(d,o)}
 return o.e}
const volAplica=()=>{for(const[c,d]of[[st.ctx,st.ctx&&st.ctx.destination],[BAT.lpC,BAT.lpD]]){if(!c||!d)continue;const o=SAI.get(d);
 if(o){o.m.gain.setTargetAtTime(BAT.vol*.7,c.currentTime,.02);o.a.gain.setTargetAtTime(BAT.amb*1.8,c.currentTime,.02)}}};

// ---- Sozinha (cartão do Estúdio): no st.ctx, agendador de folga como o do metrônomo (o setInterval só acorda; quem marca a
// hora é o relógio do áudio). Cada passo usa o andamento atual, então −/+ valem na hora. Se o navegador atrasar o setInterval
// além da folga (aba no fundo), pula para frente em vez de tocar tudo amontoado.
function tick(){const c=st.ctx;if(!BAT.on||BAT.lp||!c)return;const o=saida(c),now=c.currentTime;if(BAT.next<now){BAT.next=now+.03;BAT.s=0;BAT.b++}
 while(BAT.next<now+.15){const r=rit(BAT.r);if(BAT.s>=r.sub){BAT.s=0;BAT.b=BAT.zera?0:BAT.b+1;BAT.zera=false}const t=BAT.next; // zera: o compasso mudou, o próximo tempo é um 1
  if(BAT.s==0){BAT.bt.push([t,BAT.b%st.bpb]);if(BAT.bt.length>16)BAT.bt.shift()}
  const q=passo(c,o,t,BAT.b,BAT.s,st.bpb,r,60/st.cnt.bpm,BAT.vira);if(BAT.log)BAT.log.push([t,now,BAT.b,BAT.s,st.cnt.bpm,r.sub,q||'']);
  BAT.s++;BAT.next=t+60/st.cnt.bpm/r.sub}}
function solo(){try{st.ctx=st.ctx||new AudioContext();st.ctx.resume()}catch(e){return false}clearInterval(BAT.iv);
 BAT.b=0;BAT.s=0;BAT.bt=[];BAT.next=st.ctx.currentTime+.08;BAT.iv=setInterval(tick,25);tick();requestAnimationFrame(bolas);return true}
// Liga e desliga (cartão). Ligar a bateria para o clique do metrônomo; ligar o metrônomo para a bateria (pvStart chama batPara).
export function batInicia(){if(R.on)return;pvStop();batCompasso();BAT.on=true;if(!BAT.lp&&!solo())BAT.on=false;batUI()}
export function batPara(){if(!BAT.on)return;BAT.on=false;clearInterval(BAT.iv);BAT.bt=[];batUI()}

// ---- No looper: toca no relógio do looper (LP.ctx), partindo do começo do loop (T0) e no compasso dele, com o tempo do
// loop (bs = segundos por tempo). Hora de cada passo = T0 + tempo·bs + passo·bs/sub: conta direta, sem somar erro.
// Sai em LP.out (o alto-falante), nunca no que é gravado: as camadas vêm só do microfone e a exportação só das camadas.
// Devolve true se tocou (aí o looper não dá o clique: a bateria marca o tempo).
export function batLp(c,o,T0,bs,bpb){if(!BAT.on)return false;BAT.lpC=c;BAT.lpD=o;const now=c.currentTime;
 if(BAT.lpT0!==T0){BAT.lpT0=T0;BAT.lb=Math.max(0,Math.ceil((now+.02-T0)/bs));BAT.ls=0}
 const m=saida(c,o);for(;;){const r=rit(BAT.r);if(BAT.ls>=r.sub){BAT.ls=0;BAT.lb++}const t=T0+BAT.lb*bs+BAT.ls*bs/r.sub;if(t>=now+.15)break;
  if(t>=now-.01){const q=passo(c,m,t,BAT.lb,BAT.ls,bpb,r,bs,BAT.vira);if(BAT.log)BAT.log.push([t,now,BAT.lb,BAT.ls,0,r.sub,q||''])}BAT.ls++}
 return true}
// O looper abriu (sim) ou fechou (não). Aberto, a bateria ligada passa a seguir o loop. Ao fechar, volta a tocar sozinha
// só se já tocava antes de abrir; ligada dentro do looper, desliga junto com ele (fechar não deve começar um som novo).
export function batLooper(sim){BAT.lp=sim;BAT.lpT0=null;if(sim){BAT.antes=BAT.on;clearInterval(BAT.iv);BAT.bt=[]}
 else{BAT.lpC=BAT.lpD=null;if(!(BAT.on&&BAT.antes&&solo()))BAT.on=false}batUI()}

// ---- Compasso (06/12/2026): valsa e guarânia são de 3 tempos. A levada manda no compasso do app, como já manda no
// andamento: 3 tempos põe 3/4, as outras põem 4/4 (pelo mesmo botão da aba Partitura, que refaz a análise da folha aberta).
// Só não muda sozinho com uma gravação de verdade aberta (refazer a análise dela é decisão de quem gravou): aí o cartão avisa.
// Chamado ao escolher o ritmo, ao tocar e ao ligar a bateria no looper antes da 1ª camada (o looper guarda o compasso dela).
export function batCompasso(){const n=rit(BAT.r).beats==3?3:4;if(st.bpb==n||(st.F&&!st.demo))return;const b=$('m'+n);if(!b)return;b.click();
 if(st.bpb==n&&BAT.on&&!BAT.lp)BAT.zera=true}
// ---- Tela
function bolas(){const d=$('bBt');if(!d)return;if(d.children.length!==st.bpb)d.innerHTML='<i></i>'.repeat(st.bpb);
 const c=st.ctx,now=c?c.currentTime:0;let k=-1;for(const[t,j]of BAT.bt)if(t<=now)k=j;[...d.children].forEach((x,j)=>x.classList.toggle('on',BAT.on&&!BAT.lp&&j===k));
 if(BAT.on&&!BAT.lp)requestAnimationFrame(bolas)}
export function batUI(){const r=rit(BAT.r),b=$('bTocar');b.setAttribute('aria-pressed',BAT.on);b.textContent=BAT.on?'■ Parar':'▶︎ Tocar';
 $('bRit').value=$('lpRit').value=BAT.r;const n=r.beats==3?3:4;
 $('bInf').textContent=r.f+(r.sub==3?' · cada clique do metrônomo vale 3 colcheias':'')+(r.beats==2?' · num compasso de 4 tempos, a levada vai 2 vezes':'')+(r.beats==3&&st.bpb==3?' · o app fica em 3/4':'')+
  (st.bpb!=n?` · o app está em ${st.bpb}/4 por causa da gravação aberta: a levada recomeça a cada compasso (o compasso se troca na aba Partitura)`:'');
 const v=$('bVira');if(v)v.setAttribute('aria-pressed',BAT.vira);$('bSug').textContent=`Voltar a ${r.bpm} bpm`;$('bSug').disabled=!!st.cnt&&st.cnt.bpm==r.bpm; // st.cnt nasce no gravar.js, que roda depois deste
 $('bVol').value=Math.round(BAT.vol*100);$('bVolV').textContent=Math.round(BAT.vol*100)+'%';
 const am=$('bAmb');if(am){am.value=Math.round(BAT.amb*100);$('bAmbV').textContent=Math.round(BAT.amb*100)+'%'}
 const l=$('lpBat');if(l){l.setAttribute('aria-pressed',BAT.on);const t=$('lpBatT')||l;t.textContent='Bateria'+(BAT.on?': '+r.n:'')}}
for(const id of['bRit','lpRit'])$(id).innerHTML=RIT.map(r=>`<option value="${r.id}">${r.n} (${r.f.split(' ')[0]})</option>`).join(''); // só nomes fixos desta lista (lpRit: o mesmo seletor dentro do looper)
// Escolher o ritmo já põe o andamento sugerido (tio, 06/12/2026: "pode entrar nessa velocidade, mas dar a opção de alterar");
// −/+ continuam valendo, e o botão volta ao sugerido. Tocando, a troca vale no próximo passo.
$('bRit').addEventListener('change',e=>{BAT.r=rit(e.target.value).id;batSalva();st.cnt.bpm=clampB(rit(BAT.r).bpm);batCompasso();cntSync();batUI()});
$('bVira').addEventListener('click',()=>{BAT.vira=!BAT.vira;batSalva();batUI()});
for(const id of['m3','m4'])$(id).addEventListener('click',()=>setTimeout(batUI)); // compasso trocado na aba Partitura: o aviso do cartão acompanha
$('bTocar').addEventListener('click',()=>BAT.on?batPara():batInicia());
$('bVol').addEventListener('input',e=>{BAT.vol=Math.max(0,Math.min(1,(+e.target.value||0)/100));$('bVolV').textContent=Math.round(BAT.vol*100)+'%';volAplica();batSalva()});
$('bAmb').addEventListener('input',e=>{BAT.amb=Math.max(0,Math.min(1,(+e.target.value||0)/100));$('bAmbV').textContent=Math.round(BAT.amb*100)+'%';volAplica();batSalva()});
$('bSug').addEventListener('click',()=>{st.cnt.bpm=clampB(rit(BAT.r).bpm);cntSync()});
$('bDn').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm-1);cntSync()});$('bUp').addEventListener('click',()=>{st.cnt.bpm=clampB(st.cnt.bpm+1);cntSync()});
$('bBpm').addEventListener('change',e=>{st.cnt.bpm=clampB(e.target.value);cntSync()});
if(typeof document!='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',()=>{if(document.hidden&&!BAT.lp)batPara()});
batUI();
