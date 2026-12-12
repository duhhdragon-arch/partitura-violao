// Treino de ouvido (12/12/2026, pedido do tio: "o app toca um intervalo de duas notas e eu tenho que reproduzir; ele toca
// uma progressão e eu tenho que identificar e tocar; ele vai pontuando, se acertar de primeira 10 pontos e vai diminuindo;
// se errar 4x ele repete; é difícil treinar sozinho porque tem que ser aleatório; também identificar frases de quatro,
// cinco notas").
// Exercícios: Intervalos (2 notas), Frases (4 ou 5 notas da escala maior) e Progressões (4 acordes do tom; o 1º é o I).
// A 1ª nota / o 1º acorde aparece escrito: é a referência (sem ela só quem tem ouvido absoluto acertaria).
// Resposta tocando no instrumento (microfone) ou nos botões da tela. Notas: YIN, o mesmo do afinador, e confere a NOTA
// (classe de altura), não a oitava (o microfone do celular às vezes lê uma oitava acima no ataque; tocar na oitava de baixo
// também vale). Acordes: croma do som comparado SÓ com os acordes possíveis daquele tom e nível (3 a 6 candidatos, não os
// 48 da cifra), o que deixa a leitura bem mais segura. Placar (12/12/2026, tio: "a pontuação ficou difícil de saber como
// está o aproveitamento; cada tentativa vai computando acerto ou erro e gerando o percentual"): cada resposta completa é
// uma tentativa, certa ou errada, e o placar mostra acertos de tentativas e o percentual. Até 4 tentativas por exercício;
// no 4º erro mostra a resposta e toca de novo. Rodada de 10 exercícios; melhor aproveitamento por exercício e nível e dias
// seguidos ficam só no aparelho (localStorage partitura.ouvido, validado ao ler). O microfone só liga com o botão e desliga ao sair da aba, com a página
// no fundo ou no fim da rodada.
import {$} from './dom.js';
import {SR,st} from './estado.js';
import {SH,FL} from './harmonia.js';
import {kb,pluck} from './sintese.js';
import {yin} from './dsp.js';
import {pedeMic,R,pvStop} from './gravar.js';

export const OU_TENT=4,OU_RODADA=10,OU_EX=['int','fra','prog'];
const OU_SOLF=['Dó','Dó♯','Ré','Ré♯','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Lá♯','Si'],OU_SOLB=['Dó','Ré♭','Ré','Mi♭','Mi','Fá','Sol♭','Sol','Lá♭','Lá','Si♭','Si'];
export const OU_INT=['uníssono','2ª menor','2ª maior','3ª menor','3ª maior','4ª justa','trítono','5ª justa','6ª menor','6ª maior','7ª menor','7ª maior','oitava'];
const OU_MAI=[0,2,4,5,7,9,11];
// Graus do tom maior: nome, distância da tônica e se é menor
export const OU_GR=[{n:'I',iv:0,mi:0},{n:'ii',iv:2,mi:1},{n:'iii',iv:4,mi:1},{n:'IV',iv:5,mi:0},{n:'V',iv:7,mi:0},{n:'vi',iv:9,mi:1}];
const OU_POOL=[[0,3,4],[0,1,3,4,5],[0,1,2,3,4,5]];
// Níveis. Intervalos: fácil = os que mais aparecem em música (2ª e 3ª maiores, 4ª, 5ª, oitava), subindo; médio = todos
// subindo; difícil = todos, subindo ou descendo. Frases: fácil = 4 notas em graus vizinhos; médio = 4 ou 5 notas com
// saltos até a 4ª; difícil = 5 notas com saltos até a 6ª. Progressões: fácil I, IV e V; médio + ii e vi; difícil os 6.
// Nunca a mesma nota (ou o mesmo acorde) duas vezes seguidas: o microfone não separaria uma repetição de um som segurado.
export const OU_NIVEIS={int:['2ª e 3ª maiores, 4ª, 5ª e oitava, subindo','Todos os intervalos até a oitava, subindo','Todos os intervalos, subindo ou descendo'],
 fra:['4 notas vizinhas da escala','4 ou 5 notas, saltos pequenos','5 notas, saltos maiores'],
 prog:['4 acordes com I, IV e V','4 acordes com I, ii, IV, V e vi','4 acordes com os 6 do tom: I ii iii IV V vi']};
export const OU={ex:'int',nv:0,alvo:null,ton:0,resp:[],erros:0,feito:false,ok:false,n:0,ac:0,tt:0,mic:false,surdo:0,cand:null,ult:null,sil:0,toca:null,fakeIn:null};
const ouRnd=n=>Math.floor(Math.random()*n),ouPc=m=>((m%12)+12)%12;
// Sorteio. Intervalos: 1ª nota de G3 a G4 (região confortável para tocar e ouvir); frases: tônica de G3 a E4;
// progressões: graus (o tom é sorteado à parte, em ouNovo).
export function ouSorteia(ex,nv){
 if(ex=='int'){const P=nv==0?[2,4,5,7,12]:[1,2,3,4,5,6,7,8,9,10,11,12],i=P[ouRnd(P.length)],d=nv==2&&Math.random()<.5?-1:1,s=55+ouRnd(13);return[s,s+d*i]}
 if(ex=='prog'){const P=OU_POOL[nv]||OU_POOL[0],G=[0];while(G.length<4){const g=P[ouRnd(P.length)];if(g!==G[G.length-1])G.push(g)}return G}
 const t=55+ouRnd(10),len=nv==0?4:nv==1?4+ouRnd(2):5,mx=nv==0?1:nv==1?3:5,lo=nv==0?0:-2,hi=nv==0?7:9,gr=d=>t+12*Math.floor(d/7)+OU_MAI[((d%7)+7)%7];
 let d=nv==0?ouRnd(4):ouRnd(5);const D=[d];
 while(D.length<len){const p=(1+ouRnd(mx))*(Math.random()<.5?-1:1),q=d+p;if(q<lo||q>hi)continue;d=q;D.push(d)}
 return D.map(gr)};
// Acorde de um grau no tom: baixo na 3ª oitava e a tríade de Dó4 para cima
const ouBem=t=>[5,10,3,8,1].includes(t); // tons que se escrevem com bemol (F, Bb, Eb, Ab, Db)
export const ouAcNome=(g,t=OU.ton)=>{const r=ouPc(t+OU_GR[g].iv);return(ouBem(t)?FL:SH)[r].replace('#','♯').replace(/b$/,'♭')+(OU_GR[g].mi?'m':'')};
export const ouAcMs=(g,t=OU.ton)=>{const r=ouPc(t+OU_GR[g].iv);return[48+r,...[0,OU_GR[g].mi?3:4,7].map(i=>60+r+i)]};
// Código de cada passo (o que a resposta tem de dar): nota = classe de altura; acorde = grau
const ouCod=i=>OU.ex=='prog'?OU.alvo[i]:ouPc(OU.alvo[i]);
// ---- Som: piano sintetizado (no violão, a corda); cada passo é uma nota ou um acorde
// surdo: até quando o microfone não escuta (o som do próprio app volta pela caixa); padrão: até o fim do som
export function ouToca(passos,gap,surdo){try{st.ctx=st.ctx||new AudioContext();st.ctx.resume();if(OU.toca)try{OU.toca.stop()}catch(e){}
 const vio=st.ins=='violao',dur=Math.round(gap*.95*SR),x=new Float32Array(Math.round((gap*passos.length+1.2)*SR));
 passos.forEach((p,i)=>{const t0=Math.round(i*gap*SR),ms=Array.isArray(p)?p:[p];ms.forEach((m,j)=>vio?pluck(x,t0+j*Math.round(.02*SR),m,dur,.3):kb(x,t0,m,dur,.25/Math.sqrt(ms.length),'piano'))});
 let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));if(mx>0)for(let i=0;i<x.length;i++)x[i]*=.5/mx;
 const b=st.ctx.createBuffer(1,x.length,SR);b.copyToChannel(x,0);const s=st.ctx.createBufferSource();s.buffer=b;s.connect(st.ctx.destination);s.start();OU.toca=s;
 OU.surdo=performance.now()+(surdo??x.length/SR*1000+250);OU.cand=null;OU.ult=null}catch(e){}}
const ouTocaAlvo=()=>{if(!OU.alvo)return;if(OU.ex=='prog')ouToca(OU.alvo.map(g=>ouAcMs(g)),1.3);else ouToca(OU.alvo,OU.ex=='int'?.8:.6)};
// ---- Placar guardado no aparelho
const ouHoje=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
// ap: melhor aproveitamento (%) de uma rodada inteira, por exercício e nível. O antigo "rec" (pontos) é ignorado.
export function ouLe(){let o=null;try{o=JSON.parse(localStorage.getItem('partitura.ouvido'))}catch(e){}const r={ap:{},dia:'',seq:0};
 if(o&&typeof o=='object'){if(o.ap&&typeof o.ap=='object')for(const e of OU_EX)for(const n of[0,1,2]){const k=e+n,v=Math.round(+o.ap[k]);if(v>0&&v<=100)r.ap[k]=v}
  if(typeof o.dia=='string'&&/^\d{4}-\d\d-\d\d$/.test(o.dia))r.dia=o.dia;const s=Math.round(+o.seq);if(s>0&&s<10000)r.seq=s;
  if(OU_EX.includes(o.ex))OU.ex=o.ex;if([0,1,2].includes(o.nv))OU.nv=o.nv}
 return r}
let OU_PL=ouLe();
const ouSalva=()=>{try{localStorage.setItem('partitura.ouvido',JSON.stringify({...OU_PL,ex:OU.ex,nv:OU.nv}))}catch(e){}};
export const ouSeq=()=>{const o=new Date();o.setDate(o.getDate()-1);return OU_PL.dia==ouHoje()||OU_PL.dia==ouHoje(o)?OU_PL.seq:0};
function ouContaDia(){const h=ouHoje();if(OU_PL.dia==h)return;const o=new Date();o.setDate(o.getDate()-1);OU_PL.seq=OU_PL.dia==ouHoje(o)?OU_PL.seq+1:1;OU_PL.dia=h;ouSalva()}
// ---- Tela (só nomes das tabelas fixas entram no innerHTML: nada digitado nem vindo de fora)
const ouNomeNota=pc=>`${OU_SOLF[pc]} <small>${SH[pc].replace('#','♯')}</small>`;
const ouNome=c=>OU.ex=='prog'?`${OU_GR[c].n} <small>${ouAcNome(c)}</small>`:ouNomeNota(c);
const ouChave=()=>OU.ex+OU.nv;
// Aproveitamento: acertos ÷ tentativas (cada resposta completa é uma tentativa)
export const ouPct=()=>OU.tt?Math.round(100*OU.ac/OU.tt):null;
const ouAp=()=>{const p=ouPct();return p==null?'–':p+'%'};
function ouGraus(){const g=$('ouG'),P=OU_POOL[OU.nv]||OU_POOL[0];g.innerHTML=P.map(i=>`<button type="button" data-g="${i}">${OU_GR[i].n}<small>${OU.alvo?ouAcNome(i):''}</small></button>`).join('')}
export function ouUI(){const pr=OU.ex=='prog';
 document.querySelectorAll('#ouEx button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.e==OU.ex));
 document.querySelectorAll('#ouNv button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n==OU.nv)); // trocar recomeça a rodada
 $('ouNvI').textContent=OU_NIVEIS[OU.ex][OU.nv];
 const ap=OU_PL.ap[ouChave()];
 $('ouN').textContent=OU.n?OU.n:'–';$('ouAc').textContent=`${OU.ac} de ${OU.tt}`;$('ouPc').textContent=ouAp();$('ouRc').textContent=ap?`melhor ${ap}%`:'';$('ouDs').textContent=ouSeq();
 const a=OU.alvo,sl=$('ouSl');
 if(!a)sl.innerHTML='';else sl.innerHTML=a.map((_,i)=>{const c=ouCod(i),r=OU.resp[i];
  if(OU.feito)return`<span class="ouS ${OU.ok?'ok':'rv'}">${ouNome(c)}</span>`; // rv: resposta mostrada depois do 4º erro
  if(i==0)return`<span class="ouS ref" title="Começa aqui">${ouNome(c)}<i>começa aqui</i></span>`;
  if(r!=null)return`<span class="ouS on">${ouNome(r)}</span>`;
  return'<span class="ouS">?</span>'}).join('');
 $('ouK').hidden=pr;$('ouG').hidden=!pr;$('ouTom').hidden=!pr||!a;if(pr&&a)$('ouTom').textContent=`Tom: ${(ouBem(OU.ton)?OU_SOLB:OU_SOLF)[OU.ton]} maior`;
 const meio=!!a&&!OU.feito;$('ouOuv').disabled=!a;$('ouDel').disabled=!meio||OU.resp.length<=1;$('ouDel').textContent=pr?'↶ Apagar acorde':'↶ Apagar nota';
 document.querySelectorAll('#ouK button,#ouG button').forEach(b=>{b.disabled=!meio});
 const g=$('ouGo');g.textContent=!a?'▶︎ Começar':!OU.feito?'Responda…':OU.n>=OU_RODADA?'▶︎ Nova rodada':'Próximo ▶︎';g.disabled=meio;
 $('ouMic').setAttribute('aria-pressed',OU.mic);$('ouMicT').textContent=OU.mic?'Ouvindo o instrumento':'Responder tocando'}
const ouMsg=t=>{$('ouM').textContent=t};
export function ouNovo(){if(OU.n>=OU_RODADA&&OU.feito){OU.n=0;OU.ac=0;OU.tt=0}
 OU.n++;OU.alvo=ouSorteia(OU.ex,OU.nv);OU.ton=ouRnd(12);OU.erros=0;OU.feito=false;OU.ok=false;
 OU.resp=[ouCod(0)]; // a 1ª já vem dada (é a referência); a resposta começa na 2ª
 if(OU.ex=='prog')ouGraus();else ouTeclas();if(OU.mic)ouMicModo();ouUI();
 ouMsg(OU.ex=='int'?'Ouça as duas notas e toque a 2ª (pode tocar as duas, começando pela que aparece escrita).':
  OU.ex=='fra'?`Ouça as ${OU.alvo.length} notas e toque as que faltam (pode começar pela que aparece escrita).`:
  'Ouça os 4 acordes. O 1º é o I (o acorde do tom). Diga os outros três nos botões, ou toque no instrumento com o microfone ligado.');ouTocaAlvo()}
// Um passo da resposta (botão da tela ou microfone). A 1ª já está dada: se a pessoa tocar a referência de novo no
// começo, é ignorada (tocar "as duas notas" também funciona).
export function ouNota(c){if(!OU.alvo||OU.feito||OU.resp.length>=OU.alvo.length)return;if(OU.resp.length==1&&c===ouCod(0)&&c!==ouCod(1))return;
 OU.resp.push(c);ouUI();if(OU.resp.length==OU.alvo.length)ouConfere()}
export function ouConfere(){const n=OU.alvo.length,certas=OU.resp.filter((c,i)=>i>0&&c===ouCod(i)).length,tot=n-1,
  det=OU.ex=='int'?OU_INT[Math.abs(OU.alvo[1]-OU.alvo[0])]+(OU.alvo[1]<OU.alvo[0]?', descendo':''):OU.ex=='prog'?OU.alvo.map(g=>OU_GR[g].n).join(' – '):'';
 OU.tt++;
 if(certas==tot){OU.ac++;OU.ok=true;OU.feito=true;ouContaDia();ouMsg(`Acertou${OU.erros?` na ${OU.erros+1}ª tentativa`:' de primeira'}!${det?' · '+det:''}.`);ouFim();return}
 OU.erros++;
 if(OU.erros>=OU_TENT){OU.feito=true;OU.ok=false;ouMsg(`Não foi dessa vez: a resposta está aí em cima${det?' ('+det+')':''}. Ouça de novo.`);ouFim();setTimeout(ouTocaAlvo,600);return}
 OU.resp=[ouCod(0)];ouUI();const q=OU.ex=='prog'?['acorde certo','acordes certos']:['nota certa','notas certas'];
 ouMsg(`Ainda não: ${certas} de ${tot} ${certas==1||tot==1?q[0]:q[1]}. Tentativa ${OU.erros+1} de ${OU_TENT}. Toque em Ouvir de novo se quiser.`)}
function ouFim(){if(OU.n>=OU_RODADA){const k=ouChave(),p=ouPct()||0,rec=p>(OU_PL.ap[k]||0);if(rec)OU_PL.ap[k]=p;ouSalva();ouMic(false);
  ouMsg($('ouM').textContent+` Fim da rodada: ${OU.ac} ${OU.ac==1?'acerto':'acertos'} em ${OU.tt} tentativas, aproveitamento de ${p}%${rec?'. Seu melhor até agora!':'.'}`)}ouUI()}
// ---- Microfone. Notas: YIN a cada 30 ms; nota nova = 4 leituras seguidas iguais (~120 ms) e diferente da anterior (ou
// depois de um silêncio, que separa a mesma nota tocada duas vezes). Acordes: croma a cada 50 ms (ouCroma), acorde novo =
// 6 leituras seguidas com o mesmo vencedor (~300 ms). Enquanto o app toca, não escuta.
export async function ouMic(on){if(on==OU.mic)return;
 if(!on){OU.mic=false;clearInterval(OU.iv);if(OU.ms)OU.ms.getTracks().forEach(t=>t.stop());if(OU.ctx)OU.ctx.close().catch(()=>{});OU.ms=OU.ctx=OU.an=null;ouUI();return}
 if(R.on){ouMsg('Pare a gravação da aba Partitura antes.');return}
 try{OU.ms=await pedeMic()}catch(e){ouMsg('Sem acesso ao microfone. Responda pelos botões da tela.');return}
 pvStop();OU.ctx=new AudioContext();OU.src=OU.fakeIn?OU.fakeIn(OU.ctx):OU.ctx.createMediaStreamSource(OU.ms);OU.mic=true;ouMicModo();ouUI();
 if(!OU.alvo||OU.feito)ouMsg('Microfone ligado. Toque em '+(OU.alvo?'Próximo':'Começar')+'.')}
function ouMicModo(){if(!OU.ctx)return;clearInterval(OU.iv);if(OU.an)try{OU.src.disconnect(OU.an)}catch(e){}const ac=OU.ex=='prog';
 OU.an=OU.ctx.createAnalyser();OU.an.fftSize=ac?8192:2048;OU.an.smoothingTimeConstant=0;OU.src.connect(OU.an);
 OU.buf=new Float32Array(OU.an.fftSize);OU.fq=new Float32Array(OU.an.frequencyBinCount);OU.cand=null;OU.ult=null;OU.sil=0;OU.iv=setInterval(ac?ouOuveAc:ouOuve,ac?50:30)}
export function ouOuve(){if(!OU.mic||!OU.an)return;if(performance.now()<OU.surdo){OU.cand=null;return}
 OU.an.getFloatTimeDomainData(OU.buf);ouLeitura(yin(OU.buf,OU.ctx.sampleRate))}
export function ouLeitura(r){if(!r||r.conf<.85||!(r.f>60&&r.f<1600)){if(++OU.sil>=5)OU.ult=null;OU.cand=null;return}OU.sil=0;
 const m=Math.round(69+12*Math.log2(r.f/440));if(OU.cand&&OU.cand.m==m)OU.cand.c++;else OU.cand={m,c:1};
 // A mesma nota uma oitava acima/abaixo (intervalo de oitava) só conta firme por 7 leituras (~210 ms): o ataque às
 // vezes é lido uma oitava acima por menos que isso, e não pode virar nota nova.
 const pc=ouPc(m),u=OU.ult;
 if(OU.cand.c==4&&(!u||u.pc!==pc)||OU.cand.c==7&&u&&u.pc===pc&&Math.abs(u.m-m)>=11){OU.ult={pc,m};ouNota(pc)}
 else if(u&&u.pc===pc&&OU.cand.c>=4&&Math.abs(u.m-m)<11)u.m=m}
// Croma de 55 a 1760 Hz (a faixa da cifra), peso cos² pela distância ao semitom, em amplitude
export function ouCroma(fq,sr,N){const c=new Float32Array(12);for(let k=Math.ceil(55*N/sr);k<=Math.floor(1760*N/sr);k++){const a=10**(fq[k]/20),m=69+12*Math.log2(k*sr/N/440),r=Math.round(m),w=Math.cos(Math.PI*(m-r))**2;c[ouPc(r)]+=a*w}return c}
// Molde de um acorde com os harmônicos do piano/violão (como os moldes da cifra: oitavas, 5ª e 3ª dos harmônicos)
export function ouMolde(g,t){const r=ouPc(t+OU_GR[g].iv),c=new Float32Array(12);[0,OU_GR[g].mi?3:4,7].forEach(i=>{const n=ouPc(r+i);c[n]+=1.816;c[ouPc(n+7)]+=.36;c[ouPc(n+4)]+=.13});c[r]+=.5;return c} // a tônica pesa mais (o baixo)
export function ouAcLe(c,t,P){const nc=Math.hypot(...c)||1;let b=-1,s1=-1,s2=-1;for(const g of P){const m=ouMolde(g,t),s=c.reduce((x,v,i)=>x+v*m[i],0)/(nc*Math.hypot(...m));if(s>s1){s2=s1;s1=s;b=g}else if(s>s2)s2=s}return{g:b,s:s1,m:s1-s2}}
export function ouOuveAc(){if(!OU.mic||!OU.an)return;if(performance.now()<OU.surdo){OU.cand=null;return}
 OU.an.getFloatTimeDomainData(OU.buf);let e=0;for(const v of OU.buf)e+=v*v;
 if(Math.sqrt(e/OU.buf.length)<.004){if(++OU.sil>=4)OU.ult=null;OU.cand=null;return}OU.sil=0;
 OU.an.getFloatFrequencyData(OU.fq);const r=ouAcLe(ouCroma(OU.fq,OU.ctx.sampleRate,OU.an.fftSize),OU.ton,OU_POOL[OU.nv]||OU_POOL[0]);
 if(r.s<.6||r.m<.03){OU.cand=null;return}if(OU.cand&&OU.cand.g==r.g)OU.cand.c++;else OU.cand={g:r.g,c:1};
 if(OU.cand.c==6&&OU.ult!==r.g){OU.ult=r.g;ouNota(r.g)}}
// ---- Teclas da tela (12/12/2026, tio: "o teclado só tem uma oitava e às vezes a nota fica fora dela"): 15 teclas
// brancas (2 oitavas), numa janela escolhida a cada exercício para caber TODAS as notas dele, começando num Dó quando dá
// (senão num Fá; frase difícil chega a 19 semitons). Cada tecla soa na altura dela; a da 1ª nota fica marcada. A conferência
// continua pela classe de altura (igual ao microfone). Progressões: um botão por grau do nível, com o nome do acorde no tom.
const OU_BR=15,OU_WI=[0,0,1,1,2,3,3,4,4,5,5,6],OU_WPC=[0,2,4,5,7,9,11];
const ouWi=m=>7*Math.floor(m/12)+OU_WI[ouPc(m)],ouWm=w=>12*Math.floor(w/7)+OU_WPC[((w%7)+7)%7];
export function ouJanela(lo,hi){const a=ouWi(lo),z=ouWi(hi)+(OU_WPC.includes(ouPc(hi))?0:1); /* preta no alto: a branca de cima também */for(const pr of[0,3])for(let w=a;w>=z-OU_BR+1;w--)if(((w%7)+7)%7==pr)return w;return Math.max(z-OU_BR+1,a-1)}
export function ouTeclas(){const k=$('ouK');if(!k)return;const a=OU.alvo&&OU.ex!='prog'?OU.alvo:[60,67],w0=ouJanela(Math.min(...a),Math.max(...a));
 if(OU.kw0===w0&&k.children?.length){ouMarca();return}OU.kw0=w0;let h='';
 for(let j=0;j<OU_BR;j++){const m=ouWm(w0+j),pc=ouPc(m);h+=`<button type="button" class="ouW" data-m="${m}" data-pc="${pc}" aria-label="${OU_SOLF[pc]} ${Math.floor(m/12)-1}">${OU_SOLF[pc]}</button>`;
  if(j<OU_BR-1&&[0,2,5,7,9].includes(pc)){const b=m+1;h+=`<button type="button" class="ouB" data-m="${b}" data-pc="${pc+1}" aria-label="${OU_SOLF[pc+1]} ${Math.floor(b/12)-1}" style="left:${(100*(j+1)/OU_BR).toFixed(3)}%"></button>`}}
 k.innerHTML=h;ouMarca()} // só números e nomes das tabelas fixas
function ouMarca(){const r=OU.alvo&&OU.ex!='prog'?OU.alvo[0]:null;document.querySelectorAll('#ouK button').forEach(b=>b.classList.toggle('ref',+b.dataset.m===r))}
ouTeclas();
$('ouK').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b||b.disabled)return;const m=+b.dataset.m;
 ouToca([m],.6,700); // 0,7 s surdo: o eco da tecla não vira resposta pelo microfone
 if(OU.alvo&&OU.resp.length==1&&m===OU.alvo[0])return; // tocar a própria 1ª nota de novo (também no intervalo de oitava)
 ouNota(ouPc(m))});
$('ouG').addEventListener('click',e=>{const b=e.target.closest('button[data-g]');if(!b||b.disabled)return;const g=+b.dataset.g;if(!OU_GR[g])return;
 ouToca([ouAcMs(g)],.9,900);ouNota(g)});
$('ouGo').addEventListener('click',()=>{if(OU.alvo&&!OU.feito)return;ouNovo()});
$('ouOuv').addEventListener('click',ouTocaAlvo);
$('ouDel').addEventListener('click',()=>{if(!OU.feito&&OU.resp.length>1){OU.resp.pop();ouUI()}});
$('ouMic').addEventListener('click',()=>ouMic(!OU.mic));
const ouTroca=(sel,f)=>$(sel).addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;f(b);OU.n=0;OU.ac=0;OU.tt=0;OU.alvo=null;OU.resp=[];OU.feito=false;
 if(OU.ex=='prog')ouGraus();else ouTeclas();if(OU.mic)ouMicModo();ouSalva();ouUI();ouMsg('Toque em Começar.')});
ouTroca('ouEx',b=>{OU.ex=OU_EX.includes(b.dataset.e)?b.dataset.e:'int'});
ouTroca('ouNv',b=>{const n=+b.dataset.n;OU.nv=[0,1,2].includes(n)?n:0});
export const ouPara=()=>ouMic(false); // ao sair da aba
if(typeof document!='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',()=>{if(document.hidden)ouMic(false)});
ouGraus();ouUI();
if(typeof location!='undefined'&&location.hostname=='127.0.0.1')window.__OU={OU,ouSorteia,ouTeclas,ouJanela,ouPct,ouNota,ouLeitura,ouNovo,ouLe,OU_INT,OU_GR,ouAcMs,ouAcNome,ouCroma,ouAcLe};
