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
// seguidos ficam só no aparelho (localStorage partitura.ouvido, validado ao ler; desde 13/12/2026 também o histórico
// das rodadas e a estatística dos erros, ver "Histórico e padrões"). O microfone só liga com o botão e desliga ao sair da aba, com a página
// no fundo ou no fim da rodada.
import {$} from './dom.js';
import {SR,st,cordas} from './estado.js';
import {CORDAS,BR_N,bracoJanela,bracoOitava} from './braco.js';
import {forma,svgViolao} from './pauta.js';
import {SH,FL} from './harmonia.js';
import {kb,corda} from './sintese.js';
import {yin} from './dsp.js';
import {pedeMic,R,pvStop} from './gravar.js';
import {PG_LEV,PG_BMIN,PG_BMAX,pgSorteia,pgSorteiaFoco,pgFocoPool,pgVozes,pgToca,pgPronto,pgTocaPronto,pgBatCiclo,pgLev,pgBpm} from './progr.js';

export const OU_TENT=4,OU_RODADA=10,OU_HMAX=60,OU_META=80,OU_TROCA=3,OU_DIA_S=300,OU_EX=['int','fra','prog'];
const OU_SOLF=['Dó','Dó♯','Ré','Ré♯','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Lá♯','Si'],OU_SOLB=['Dó','Ré♭','Ré','Mi♭','Mi','Fá','Sol♭','Sol','Lá♭','Lá','Si♭','Si'];
export const OU_INT=['uníssono','2ª menor','2ª maior','3ª menor','3ª maior','4ª justa','trítono','5ª justa','6ª menor','6ª maior','7ª menor','7ª maior','oitava'];
// Músicas de referência (24/12/2026, ideia aceita pelo autor): o começo de uma música conhecida para cada intervalo; negativo =
// descendo. A pessoa pode trocar pela dela (OU_PL.mu, só texto, janela #muD). Os descendentes grandes são raros em música
// conhecida: em vez de um exemplo obscuro, uma pista de como soa.
export const OU_MUS={1:'tema de “Tubarão”',2:'“Parabéns a você”, no “ra-béns”',3:'riff de “Smoke on the Water”',4:'“Oh When the Saints”, no “Oh when”',5:'Hino Nacional, no “Ou-vi…”',6:'abertura de “Os Simpsons”, no “The Simp…”',7:'“Brilha, brilha, estrelinha”, do 1º para o 2º “brilha”',8:'“Manhã de Carnaval”, no “Ma-nhã”',9:'“My Way”, no “And now”',10:'tema da série “Star Trek” original',11:'“Take On Me”, no “Take on” do refrão',12:'“Over the Rainbow”, no “Some-where”',
 '-1':'“Für Elise”, as duas primeiras notas','-2':'“Yesterday”, no “Yes-ter”','-3':'“Hey Jude”, no “Hey Jude”','-4':'5ª Sinfonia de Beethoven, no “tá-tá-tá-TÁÁ”','-5':'“Pequena Serenata Noturna” de Mozart, as primeiras notas','-6':'“Black Sabbath”, da 2ª para a 3ª nota do riff','-7':'“Os Flintstones”, no “Flint-stones”','-8':'tema de “Love Story”','-9':'“Nobody Knows the Trouble I’ve Seen”, no “No-bo”','-10':'para um tom antes de completar a oitava','-11':'falta só meio tom para a oitava','-12':'a mesma nota, só que mais grave'};
const OU_MUK=/^-?([1-9]|1[0-2])$/,OU_MUN=60;
// Texto da pessoa: uma linha, sem caracteres de controle nem de inversão de direção, até OU_MUN letras
export const ouMuV=s=>typeof s=='string'?s.slice(0,300).replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g,' ').trim().slice(0,OU_MUN).trim():'';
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
export const OU={tela:'ini',tg:0,aj:false,hb:false,nvs:{int:0,fra:0,prog:0},foco:null,dia:null,pgTk:0,ex:'int',nv:0,alvo:null,ton:0,resp:[],erros:0,feito:false,ok:false,n:0,ac:0,tt:0,mic:false,surdo:0,cand:null,ult:null,sil:0,toca:null,som:-1,dc:null,tms:[],lev:'pop',bpm:pgLev('pop').bpm,bat:true,fakeIn:null};
// Onde a pessoa responde na tela, e com que som (25/12/2026, quem aprende violão: "aparece o teclado"): 'kbd', 'violao' ou
// 'guitarra'. OU.re = escolha guardada (partitura.responder); sem escolha, o instrumento da Partitura.
const OU_RE=['kbd','violao','guitarra'];OU.re=(()=>{try{const v=localStorage.getItem('partitura.responder');return OU_RE.includes(v)?v:null}catch(e){return null}})();
const ouIns=()=>OU.re||(cordas()?st.ins:'kbd'),ouCor=()=>ouIns()!='kbd';
const ouRnd=n=>Math.floor(Math.random()*n),ouPc=m=>((m%12)+12)%12;
// Sorteio. Intervalos: 1ª nota de G3 a G4 (região confortável para tocar e ouvir); frases: tônica de G3 a E4;
// progressões: graus, pelas sequências do progr.js (o tom é sorteado à parte, em ouNovo).
export function ouSorteia(ex,nv){
 if(OU.foco){const{a,b}=OU.foco;if(ex=='prog')return pgSorteiaFoco(a,b,OU.ant);const s=55+ouRnd(13);return[s,s+(Math.random()<.5?a:b)]}
 if(ex=='int'){const P=nv==0?[2,4,5,7,12]:[1,2,3,4,5,6,7,8,9,10,11,12],i=P[ouRnd(P.length)],d=nv==2&&Math.random()<.5?-1:1,s=55+ouRnd(13);return[s,s+d*i]}
 if(ex=='prog')return pgSorteia(nv,OU.ant);
 const t=55+ouRnd(10),len=nv==0?4:nv==1?4+ouRnd(2):5,mx=nv==0?1:nv==1?3:5,lo=nv==0?0:-2,hi=nv==0?7:9,gr=d=>t+12*Math.floor(d/7)+OU_MAI[((d%7)+7)%7];
 let d=nv==0?ouRnd(4):ouRnd(5);const D=[d];
 while(D.length<len){const p=(1+ouRnd(mx))*(Math.random()<.5?-1:1),q=d+p;if(q<lo||q>hi)continue;d=q;D.push(d)}
 return D.map(gr)};
// Acordes que podem ser a resposta (botões e microfone): os do nível, ou só os do treino dos erros
const ouPool=()=>OU.foco?pgFocoPool(OU.foco.a,OU.foco.b):OU_POOL[OU.nv]||OU_POOL[0];
// Acorde de um grau no tom: baixo na 3ª oitava e a tríade de Dó4 para cima
const ouBem=t=>[5,10,3,8,1].includes(t); // tons que se escrevem com bemol (F, Bb, Eb, Ab, Db)
export const ouAcNome=(g,t=OU.ton)=>{const r=ouPc(t+OU_GR[g].iv);return(ouBem(t)?FL:SH)[r].replace('#','♯').replace(/b$/,'♭')+(OU_GR[g].mi?'m':'')};
export const ouAcMs=(g,t=OU.ton)=>{const r=ouPc(t+OU_GR[g].iv);return[48+r,...[0,OU_GR[g].mi?3:4,7].map(i=>60+r+i)]};
// Código de cada passo (o que a resposta tem de dar): nota = classe de altura; acorde = grau
const ouCod=i=>OU.ex=='prog'?OU.alvo[i]:ouPc(OU.alvo[i]);
// ---- Som: piano sintetizado (no violão, a corda); cada passo é uma nota ou um acorde
// surdo: até quando o microfone não escuta (o som do próprio app volta pela caixa); padrão: até o fim do som
export function ouToca(passos,gap,surdo){try{ouCala();st.ctx=st.ctx||new AudioContext();st.ctx.resume();
 const vio=ouCor(),tim=ouIns(),dur=Math.round(gap*.95*SR),x=new Float32Array(Math.round((gap*passos.length+1.2)*SR));
 passos.forEach((p,i)=>{const t0=Math.round(i*gap*SR),ms=Array.isArray(p)?p:[p];ms.forEach((m,j)=>vio?corda(x,t0+j*Math.round(.02*SR),m,dur+Math.round(.12*SR),.3,tim):kb(x,t0,m,dur,.25/Math.sqrt(ms.length),'piano'))});
 let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));if(mx>0)for(let i=0;i<x.length;i++)x[i]*=.5/mx;
 const b=st.ctx.createBuffer(1,x.length,SR);b.copyToChannel(x,0);const s=st.ctx.createBufferSource();s.buffer=b;s.connect(st.ctx.destination);s.start();OU.toca=s;
 OU.surdo=performance.now()+(surdo??x.length/SR*1000+250);OU.cand=null;OU.ult=null}catch(e){}}
// Para o que estiver tocando (a progressão dura uns 10 s: parar ao sair da aba, trocar de exercício, Próximo, ■ Parar)
function ouCala(){OU.pgTk++;OU.tms.forEach(clearTimeout);OU.tms=[];const t=OU.toca;OU.toca=null;if(t)try{t.stop()}catch(e){}if(t&&t.prog){OU.som=-1;OU.surdo=performance.now()+400}}
const ouTocando=()=>!!(OU.toca&&OU.toca.prog);
// Progressão com ritmo (progr.js). OU.som = qual acorde soa agora (a casa dele acende: mostra QUANDO muda, não qual é).
// Primeiro o pgPronto gera tudo num buffer (19/12/2026: ao vivo picotava no Android); enquanto isso o botão já é "■ Parar"
// e o microfone já está surdo. Se parar, trocar de exercício ou pedir outra antes de ficar pronto, esta não toca (OU.pgTk).
// Sem OfflineAudioContext (navegador muito antigo), toca ao vivo como antes.
async function ouTocaProg(){let c;try{ouCala();c=st.ctx=st.ctx||new AudioContext();c.resume()}catch(e){return}
 const tk=OU.pgTk,vz=pgVozes(OU.alvo.map(g=>({r:ouPc(OU.ton+OU_GR[g].iv),mi:OU_GR[g].mi}))),op={lev:OU.lev,bpm:OU.bpm,bat:OU.bat,vio:ouCor()&&ouIns()};
 OU.toca={prog:true,stop(){}};OU.surdo=performance.now()+6e4;OU.cand=null;OU.ult=null;ouUI();
 let pr=null;try{if(typeof OfflineAudioContext=='function')pr=await pgPronto(c.sampleRate,vz,op)}catch(e){pr=null}
 if(tk!==OU.pgTk)return; // parou ou mudou enquanto preparava
 try{const t0=c.currentTime+.05,p=pr?pgTocaPronto(c,c.destination,t0,pr):pgToca(c,c.destination,t0,vz,op),em=(s,f)=>OU.tms.push(setTimeout(f,(s+.05)*1000));
  OU.toca={prog:true,stop:p.para};OU.surdo=performance.now()+p.dur*1000+350;
  p.ac.forEach((t,i)=>em(t,()=>{OU.som=i;ouAcende()}));em(p.dur,()=>{OU.toca=null;OU.som=-1;ouUI()});ouUI()}catch(e){OU.toca=null;OU.surdo=0;ouUI()}}
// Deixa a bateria do ritmo e andamento escolhidos pronta de antemão (é a parte que mais demora para gerar), sem tocar nada
const ouAquece=()=>{try{if(OU.ex!='prog'||!OU.bat||typeof OfflineAudioContext!='function')return;st.ctx=st.ctx||new AudioContext();pgBatCiclo(st.ctx.sampleRate,OU.lev,OU.bpm).catch(()=>{})}catch(e){}};
const ouAcende=()=>document.querySelectorAll('#ouSl .ouS').forEach((s,i)=>s.classList.toggle('toca',i===OU.som));
const ouTocaAlvo=()=>{if(!OU.alvo)return;if(OU.ex=='prog')ouTocaProg();else ouToca(OU.alvo,OU.ex=='int'?.8:.6)};
// ---- Placar guardado no aparelho
const ouHoje=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
// Contas com datas "aaaa-mm-dd" ao meio-dia UTC: horário de verão e fuso não mudam o número de dias
const OU_DMAX=60,ouDt=s=>typeof s=='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(Date.parse(s+'T12:00Z')),ouDif=(a,b)=>Math.round((Date.parse(b+'T12:00Z')-Date.parse(a+'T12:00Z'))/864e5),ouMenos=(s,n)=>new Date(Date.parse(s+'T12:00Z')-n*864e5).toISOString().slice(0,10);
// ap: melhor aproveitamento (%) de uma rodada inteira, por exercício e nível. O antigo "rec" (pontos) é ignorado.
export function ouLe(){let o=null;try{o=JSON.parse(localStorage.getItem('partitura.ouvido'))}catch(e){}const r={ap:{},dia:'',seq:0,fg:'',ds:[],h:[],er:{},mu:{}};
 if(o&&typeof o=='object'){if(o.ap&&typeof o.ap=='object')for(const e of OU_EX)for(const n of[0,1,2]){const k=e+n,v=Math.round(+o.ap[k]);if(v>0&&v<=100)r.ap[k]=v}
  if(o.mu&&typeof o.mu=='object')for(const[k,v]of Object.entries(o.mu)){const t=OU_MUK.test(k)&&ouMuV(v);if(t)r.mu[k]=t}
  if(ouDt(o.dia))r.dia=o.dia;if(ouDt(o.fg))r.fg=o.fg;const s=Math.round(+o.seq);if(s>0&&s<10000)r.seq=s;
  if(Array.isArray(o.ds))r.ds=[...new Set(o.ds.slice(-OU_DMAX).filter(ouDt))].sort();
  else if(r.dia)for(let i=Math.min(r.seq,OU_DMAX)-1;i>=0;i--)r.ds.push(ouMenos(r.dia,i)); // de antes do calendário: os dias seguidos dizem quais foram
  if(o.pg&&typeof o.pg=='object'){const l=pgLev(o.pg.l);OU.lev=l.id;OU.bpm=pgBpm(o.pg.b,l);OU.bat=o.pg.d!==false} // levada, andamento e bateria das progressões
  if(OU_EX.includes(o.ex))OU.ex=o.ex;if([0,1,2].includes(o.nv))OU.nv=o.nv;const nq=o.nvs&&typeof o.nvs=='object'?o.nvs:{};
  if(Array.isArray(o.h))for(const x of o.h.slice(-OU_HMAX)){if(!x||typeof x!='object')continue;const n=Math.round(+x.n),a=Math.round(+x.a),t=Math.round(+x.t);
   if(typeof x.d=='string'&&/^\d{4}-\d\d-\d\d$/.test(x.d)&&OU_EX.includes(x.e)&&[0,1,2].includes(n)&&t>0&&t<1000&&a>=0&&a<=t&&(x.f===undefined||ouPar(x.e,x.f)))r.h.push({d:x.d,e:x.e,n,a,t,...(x.f===undefined?{}:{f:x.f})})}
  // Nível de cada exercício. De antes de 20/12/2026 (sem nvs): o da última rodada completa dele
  for(const e of OU_EX)OU.nvs[e]=[0,1,2].includes(nq[e])?nq[e]:r.h.filter(x=>x.e==e&&!x.f).pop()?.n??0;if([0,1,2].includes(o.nv))OU.nvs[OU.ex]=OU.nv;
  if(o.er&&typeof o.er=='object')for(const e of OU_EX){const q=o.er[e];if(q&&typeof q=='object')r.er[e]=ouValEr(q,e)}}
 return r}
// Estatística de erros por exercício (validada ao ler: só chaves no formato esperado e números inteiros; uma chave como
// "__proto__" nunca passa no teste, então não há como um dado adulterado mexer nos objetos do app).
//  c: trocas "esperado>respondido" (intervalo em semitons com sinal; nas progressões, o grau) e quantas vezes
//  i: [acertos, tentativas] por item (intervalo, passo da frase ou grau); x: extras (direção trocada, saltos × vizinhas)
function ouValEr(q,e){const r={c:{},i:{},x:{}},K=e=='prog'?/^[0-5]>[0-5]$/:/^-?\d{1,2}>-?\d{1,2}$/,I=e=='prog'?/^[0-5]$/:/^-?\d{1,2}$/,X=/^(dir|viz|sal|sobe|desce)$/;
 const n=v=>{v=Math.round(+v);return v>0&&v<1e6?v:0};
 if(q.c&&typeof q.c=='object')for(const[k,v]of Object.entries(q.c))if(K.test(k)&&n(v))r.c[k]=n(v);
 for(const[o,re]of[['i',I],['x',X]])if(q[o]&&typeof q[o]=='object')for(const[k,v]of Object.entries(q[o])){if(!re.test(k))continue;
  if(k=='dir'){if(n(v))r.x.dir=n(v);continue}if(Array.isArray(v)){const a=Math.round(+v[0])||0,t=n(v[1]);if(t&&a>=0&&a<=t)r[o][k]=[a,t]}}
 return r}
// Par "a>b" que dá para treinar: dois graus diferentes, ou dois intervalos (até a oitava) que não terminam na mesma nota.
// Devolve [a, b] ou null. Serve para o que vem do localStorage e para as trocas anotadas.
export function ouPar(e,k){if(typeof k!='string'||!(e=='prog'?/^[0-5]>[0-5]$/:e=='int'?/^-?\d{1,2}>-?\d{1,2}$/:/^$/).test(k))return null;const[a,b]=k.split('>').map(Number);
 return e=='prog'?(a!=b?[a,b]:null):Math.abs(a)>=1&&Math.abs(a)<=12&&Math.abs(b)>=1&&Math.abs(b)<=12&&(a-b)%12?[a,b]:null}
let OU_PL=ouLe();
const ouSalva=()=>{try{localStorage.setItem('partitura.ouvido',JSON.stringify({...OU_PL,ex:OU.dia?OU.dia.ex:OU.ex,nv:OU.dia?OU.dia.nv:OU.nv,nvs:OU.nvs,pg:{l:OU.lev,b:OU.bpm,d:OU.bat}}))}catch(e){}};
// Dias seguidos (20/12/2026): conta com o treino do dia ou uma rodada completa. Um dia de folga por semana não zera (fg = a
// última folga usada); ela só é gasta quando a pessoa volta a treinar.
const ouSegue=h=>{if(!OU_PL.dia)return 0;const d=ouDif(OU_PL.dia,h);if(d==0||d==1)return 1;return d==2&&(!OU_PL.fg||Math.abs(ouDif(OU_PL.fg,ouMenos(h,1)))>=7)?2:0};
export const ouSeq=()=>ouSegue(ouHoje())?OU_PL.seq:0;
export function ouContaDia(){const h=ouHoje();if(OU_PL.dia==h)return;const s=ouSegue(h);if(s==2)OU_PL.fg=ouMenos(h,1);OU_PL.seq=s?OU_PL.seq+1:1;OU_PL.dia=h;
 if(!OU_PL.ds.includes(h)){OU_PL.ds.push(h);OU_PL.ds.sort();OU_PL.ds=OU_PL.ds.slice(-OU_DMAX)}ouSalva()}
// ---- Tela (só nomes das tabelas fixas entram no innerHTML: nada digitado nem vindo de fora)
const ouNomeNota=pc=>`${OU_SOLF[pc]} <small>${SH[pc].replace('#','♯')}</small>`;
const ouNome=c=>OU.ex=='prog'?`${OU_GR[c].n} <small>${ouAcNome(c)}</small>`:ouNomeNota(c);
const ouChave=()=>OU.ex+OU.nv;
// Aproveitamento: acertos ÷ tentativas (cada resposta completa é uma tentativa)
export const ouPct=()=>OU.tt?Math.round(100*OU.ac/OU.tt):null;
const ouAp=()=>{const p=ouPct();return p==null?'–':p+'%'};
// No violão e na guitarra, cada botão traz o desenho do acorde (as formas do quadro "Acordes desta música")
const ouForma=i=>[ouPc(OU.ton+OU_GR[i].iv),OU_GR[i].mi],ouAcSom=i=>ouCor()?forma(...ouForma(i)).f.map((f,c)=>f<0?null:CORDAS[c]+f).filter(m=>m!==null):ouAcMs(i);
function ouGraus(){const g=$('ouG'),P=ouPool(),v=ouCor()&&!!OU.alvo;OU.gIns=ouIns();g.classList.toggle('vio',v);g.innerHTML=P.map(i=>`<button type="button" data-g="${i}">${OU_GR[i].n}<small>${OU.alvo?ouAcNome(i):''}</small>${v?svgViolao(...ouForma(i)):''}</button>`).join('')}
// ---- Duas telas (20/12/2026, o autor: "muita coisa num aplicativo só?"; maquete aprovada por ele): 'ini' = escolher
// (treino do dia, os três exercícios, a semana) e 'tre' = treinar (só o exercício; nível e ritmo em Ajustes). Recarregar
// volta a 'ini'. Voltar no meio de uma rodada não a perde: o cartão do mesmo exercício continua de onde parou.
// Botão Voltar do Android: entrar em 'tre' põe uma entrada no histórico do navegador; voltar tira. OU.hb = um back() nosso
// a caminho (é assíncrono): se a pessoa já entrou em outro treino, a entrada é posta de novo quando ele chega.
// Desde o menu de entrada (23/12/2026) a entrada do treino é {m:1,ou:1}: o m diz ao app.js que ainda não é o menu.
const ouHs=()=>{try{return globalThis.history}catch(e){return null}},ouPoe=()=>{const s=ouHs();if(s?.pushState&&!OU.hb&&!s.state?.ou)s.pushState({m:1,ou:1},'')};
export function ouTela(t){if(t==OU.tela)return;OU.tela=t;OU.tg=performance.now();const ini=t!='tre';ouEsbFecha();
 if(ini){ouCala();ouDiaPausa();ouDeita(false);const s=ouHs();if(s?.state?.ou&&!OU.hb){OU.hb=true;s.back()}}else{OU.aj=!OU.alvo&&!OU.dia;ouPoe();const r=$('ouRes');r.hidden=true;r.textContent='';if(OU.ex!='prog'||OU.dia)ouDeita(true)}
 if(ini&&OU.mic)ouMic(false);ouUI();if(typeof scrollTo=='function'&&scrollY>0)scrollTo({top:0});
 (ini?document.querySelector?.(`#ouEx [data-e=${OU.ex}]`):$('ouTt'))?.focus?.({preventScroll:true})}
globalThis.addEventListener?.('popstate',()=>{if(OU.hb){OU.hb=false;if(OU.tela=='tre')ouPoe();return}if(OU.tela=='tre'&&!ouHs()?.state?.ou)ouTela('ini')});
if(ouHs()?.state?.ou)ouHs().replaceState({m:1},''); // recarregou no meio de um treino
// "‹ Menu" no meio do treino: o app.js volta o histórico de uma vez (go(-2)); aqui só fecha a tela, sem o back() nosso.
export function ouSaiMenu(){if(OU.tela!='tre')return;if(ouHs()?.state?.ou)OU.hb=true;ouTela('ini')}
const ouAberta=()=>!!OU.alvo&&!OU.dia&&!(OU.feito&&ouFechou()); // rodada pela metade
// Para o cartão do menu: dias seguidos, treino do dia e o último aproveitamento (só números e textos fixos)
export function ouResumo(){const s=ouSeq(),f=OU_PL.dia==ouHoje(),u=OU_PL.h.filter(x=>!x.f).pop(),r=[];
 if(s)r.push(s==1?'1 dia de treino':`${s} dias seguidos`);r.push(OU.dia?'Treino do dia pela metade':f?'Treino de hoje feito':'Treino do dia: 5 min');
 if(u&&u.t)r.push(`Último: ${Math.round(100*u.a/u.t)}%`);
 return{st:r,go:OU.dia||ouAberta()?'Continuar treino':OU_PL.h.length||OU_PL.dia?'Treinar':'Começar'}}
function ouIni(){for(const e of OU_EX){const n=e==OU.ex&&!OU.dia&&!OU.foco?OU.nv:OU.nvs[e],p=OU_PL.ap[e+n];$('ouI_'+e).textContent=ouNvN[n]+(e==OU.ex&&ouAberta()?` · continuar, ${OU.n} de ${OU_RODADA}`:'');$('ouP_'+e).textContent=p?p+'%':'';$('ouP_'+e).title=p?'Seu melhor neste nível':''}
 const s=ouSeq(),h=ouHoje(),D=new Set(OU_PL.ds),g=$('ouSem');let c=0;$('ouDs').textContent=s;$('ouDsT').textContent=s==1?'dia de treino':'dias seguidos';g.replaceChildren();
 for(let i=6;i>=0;i--){const d=ouMenos(h,i),x=document.createElement('span'),l=document.createElement('small'),b=document.createElement('i'),f=D.has(d);if(f)c++;
  l.textContent='DSTQQSS'[new Date(d+'T12:00Z').getUTCDay()];b.textContent=f?'✓':+d.slice(8);b.className=f?'on':d==OU_PL.fg?'fg':'';x.className=i?'':'hj';x.append(l,b);g.append(x)}
 g.setAttribute('aria-label',`Treinou em ${c} dos últimos 7 dias`)}
export function ouUI(){const pr=OU.ex=='prog',tre=OU.tela=='tre',zn=$('ouZn'),fz=!!zn.contains?.(document.activeElement);
 if(pr?OU.gIns!==ouIns():OU.kIns!==ouIns())pr?ouGraus():ouTeclas(); // trocou o instrumento na Partitura
 document.querySelectorAll('#ouRe button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.r==ouIns()));
 $('ouCd').classList.toggle('tre',tre);$('ouTop').hidden=$('ouT').hidden=!tre;$('ouI').hidden=tre;ouIni();$('ouTt').textContent=OU_NIVEIS_N[OU.ex];
 document.querySelectorAll('#ouNv button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n==OU.nv)); // trocar recomeça a rodada
 $('ouNvI').textContent=OU.foco?`Treino dos erros: só ${pr?ouPool().map(i=>OU_GR[i].n).join(', ').replace(/, ([^,]*)$/,' e $1'):ouParN(OU.ex,OU.foco.a,OU.foco.b,' e ')}`:`${ouNvN[OU.nv]}: ${OU_NIVEIS[OU.ex][OU.nv]}`;ouFaixa();ouDiaUI();$('ouNd').hidden=!!OU.dia;
 $('ouNv').hidden=!!OU.dia;$('ouAjB').hidden=!!OU.dia&&!pr;$('ouAj').hidden=!OU.aj||$('ouAjB').hidden;$('ouAjB').setAttribute('aria-expanded',!$('ouAj').hidden);
 const ap=OU_PL.ap[ouChave()];
 $('ouN').textContent=OU.n?OU.n:'–';$('ouAc').textContent=`${OU.ac} de ${OU.tt}`;$('ouPc').textContent=ouAp();$('ouRc').textContent=OU.dia?'':OU.foco?`meta ${OU_META}%`:ap?`melhor ${ap}%`:'';if(!OU.dia)$('ouBr').style.width=100*Math.max(0,OU.n-(OU.feito?0:1))/OU_RODADA+'%';
 const a=OU.alvo,sl=$('ouSl');
 if(!a)sl.innerHTML='';else sl.innerHTML=a.map((_,i)=>{const c=ouCod(i),r=OU.resp[i];
  if(OU.feito)return`<span class="ouS ${OU.ok?'ok':'rv'}">${ouNome(c)}</span>`; // rv: resposta mostrada depois do 4º erro
  if(i==0)return`<span class="ouS ref" title="Começa aqui">${ouNome(c)}<i>começa aqui</i></span>`;
  if(r!=null)return`<span class="ouS on">${ouNome(r)}</span>`;
  return'<span class="ouS">?</span>'}).join('');
 const meio=!!a&&!OU.feito,fi=ouFimUI();zn.hidden=fi;sl.hidden=$('ouA').hidden=!a;$('ouPl').hidden=!a||fi;$('ouK').hidden=pr||!meio;$('ouG').hidden=!pr||!meio;$('ouGo').hidden=meio;zn.classList.toggle('pg',pr||!a);$('ouDel').hidden=!meio;$('ouH').hidden=meio;$('ouTom').hidden=!pr||!a;if(pr&&a)$('ouTom').textContent=`Tom: ${(ouBem(OU.ton)?OU_SOLB:OU_SOLF)[OU.ton]} maior`;
 $('ouRt').hidden=!pr;$('ouMuB').hidden=OU.ex!='int';{const d=OU.ex=='int'&&OU.feito&&OU.dc!=null;$('ouDc').hidden=!d;if(d)$('ouDcT').textContent=`Para lembrar da ${ouIvN(OU.dc)}: ${ouMus(OU.dc)}.`.replace('da trítono','do trítono')}$('ouLv').value=OU.lev;$('ouBpm').value=OU.bpm;$('ouBat').setAttribute('aria-pressed',OU.bat);ouAcende();
 $('ouOuv').disabled=!a;$('ouOuv').textContent=ouTocando()?'■ Parar':'Ouvir de novo';$('ouDel').disabled=!meio||OU.resp.length<=1;$('ouDel').textContent=pr?'↶ Apagar acorde':'↶ Apagar nota';
 document.querySelectorAll('#ouK button,#ouG button').forEach(b=>{b.disabled=!meio});
 const g=$('ouGo');g.textContent=!a?'▶︎ Começar':!OU.feito?'Responda…':ouFechou()?'▶︎ Nova rodada':'Próximo ▶︎';g.disabled=meio;
 $('ouMic').setAttribute('aria-pressed',OU.mic);$('ouMicT').textContent=OU.mic?ouTocando()?'Escuto quando acabar de tocar':'Ouvindo o instrumento':'Responder tocando';ouHist();ouViraUI();
 if(fz&&tre&&!fi)(meio?$(pr?'ouG':'ouK').querySelector('button'):$('ouGo'))?.focus?.({preventScroll:true})} // a tecla com foco sumiu: não perder o teclado
const ouMsg=t=>{$('ouM').textContent=t};
const ouFechou=()=>!OU.dia&&OU.n>=OU_RODADA; // rodada de 10 completa (o treino do dia acaba pelo tempo)
export function ouNovo(){OU.fim=null;OU.dc=null;OU.aj=false;ouTela('tre');OU.aj=false;OU.esbU=false;ouEsbFecha();if(ouFechou()&&OU.feito){OU.n=0;OU.ac=0;OU.tt=0}
 if(OU.ex=='prog'&&OU.alvo)OU.ant=OU.alvo;if(OU.dia)ouDiaVez();OU.n++;OU.alvo=ouSorteia(OU.ex,OU.nv);OU.ton=ouRnd(12);OU.erros=0;OU.feito=false;OU.ok=false;
 OU.resp=[ouCod(0)]; // a 1ª já vem dada (é a referência); a resposta começa na 2ª
 if(OU.ex=='prog')ouGraus();else ouTeclas();if(OU.mic)ouMicModo();ouUI();
 ouMsg(OU.ex=='int'?OU.foco?`É ${ouParN('int',OU.foco.a,OU.foco.b,' ou ')}? Toque a 2ª nota.`:'Ouça as duas notas e toque a 2ª (pode tocar as duas, começando pela que aparece escrita).':
  OU.ex=='fra'?`Ouça as ${OU.alvo.length} notas e toque as que faltam (pode começar pela que aparece escrita).`:
  'Um compasso por acorde. Diga os outros três: nos botões (já pode) ou no instrumento, quando acabar.');ouTocaAlvo()}
// Um passo da resposta (botão da tela ou microfone). A 1ª já está dada: se a pessoa tocar a referência de novo no
// começo, é ignorada (tocar "as duas notas" também funciona).
export function ouNota(c){if(!OU.alvo||OU.feito||OU.resp.length>=OU.alvo.length)return;if(OU.resp.length==1&&c===ouCod(0)&&c!==ouCod(1))return;
 OU.resp.push(c);ouUI();if(OU.resp.length==OU.alvo.length)ouConfere()}
export function ouConfere(){const n=OU.alvo.length,certas=OU.resp.filter((c,i)=>i>0&&c===ouCod(i)).length,tot=n-1,
  det=OU.ex=='int'?OU_INT[Math.abs(OU.alvo[1]-OU.alvo[0])]+(OU.alvo[1]<OU.alvo[0]?', descendo':''):OU.ex=='prog'?OU.alvo.map(g=>OU_GR[g].n).join(' – '):'';
 const iv=OU.ex=='int'?OU.alvo[1]-OU.alvo[0]:0,dei=iv?ouLeIv(iv,ouPc(OU.resp[1]-OU.alvo[0]),OU.nv<2&&iv>0):0; // o intervalo certo e o que a pessoa tocou
 if(iv&&(certas<tot||OU.erros))OU.dc=iv; // só aparece com o exercício terminado: antes, entregaria a resposta
 OU.tt++;if(!OU.foco){ouRegistra();ouSalva()} // com só 2 ou 3 respostas possíveis, contar aqui distorceria a estatística
 if(certas==tot){OU.ac++;OU.ok=true;OU.feito=true;ouMsg(`Acertou${OU.erros?` na ${OU.erros+1}ª tentativa`:' de primeira'}!${det?' · '+det:''}.`);ouFim();return}
 OU.erros++;
 if(OU.erros>=OU_TENT){OU.feito=true;OU.ok=false;ouMsg(`Não foi dessa vez: a resposta está aí em cima${det?' ('+det+')':''}. Ouça de novo.`);ouFim();{const a=OU.alvo;setTimeout(()=>{if(OU.alvo===a&&!$('pOuvido').hidden&&!document.hidden)ouTocaAlvo()},600)}return}
 OU.resp=[ouCod(0)];ouUI();
 if(iv){ouMsg(`Ainda não. Você tocou ${Math.abs(dei)==6?'um':'uma'} ${ouIvN(dei)}: ${ouMus(dei)}. Tentativa ${OU.erros+1} de ${OU_TENT}.`);return}
 const q=OU.ex=='prog'?['acorde certo','acordes certos']:['nota certa','notas certas'];
 ouMsg(`Ainda não: ${certas} de ${tot} ${certas==1||tot==1?q[0]:q[1]}. Tentativa ${OU.erros+1} de ${OU_TENT}. Toque em Ouvir de novo se quiser.`)}
// ---- Cartão de fim de rodada (24/12/2026, o tio: "não tem uma pausa quando termina a sequência de 10; recomeça e fico sem
// parâmetro"; tinha, mas o Nova rodada ficava no lugar do Próximo e o histórico recolhido no pé). #ouFi entra no lugar das
// teclas: aproveitamento, comparação com a rodada anterior e com o melhor, barras e os dois caminhos. OU.fim = {p, ac, tt,
// f, tx}: f = par do treino dos erros ('3>4') ou undefined; não é guardado. Só textContent.
const ouRodadas=f=>OU_PL.h.filter(x=>x.e==OU.ex&&x.n==OU.nv&&x.f==f);
const ouPts=d=>`${Math.abs(d)} ${Math.abs(d)==1?'ponto':'pontos'}`;
function ouFimCompara(f,p,mel){const B=ouRodadas(f),u=B[B.length-2];
 if(!u)return f?'Primeira rodada deste treino.':mel?`O seu melhor é ${Math.max(mel,p)}%.`:'Primeira rodada neste nível: a próxima já compara com esta.';
 const v=ouPp(u.a,u.t),d=p-v,t=d?`${ouPts(d)} ${d>0?'acima':'abaixo'} da rodada anterior (${v}%).`:`Igual à rodada anterior (${v}%).`;
 return f?t:t+(p>mel?' É o seu melhor até agora!':p==mel?' Igualou o seu melhor.':` O seu melhor é ${mel}%.`)}
function ouFimUI(){const f=OU.fim,on=!!f&&!!OU.alvo&&OU.feito&&!OU.dia&&OU.tela=='tre';$('ouFi').hidden=!on;if(!on)return false;
 $('ouFiP').textContent=f.p+'%';$('ouFiA').textContent=`${f.ac} ${f.ac==1?'acerto':'acertos'} em ${f.tt} tentativas`;$('ouFiC').textContent=f.tx;
 const B=ouRodadas(f.f).slice(-12),g=$('ouFiG');ouBarras(g,B);g.hidden=B.length<2;g.lastElementChild?.classList.add('ouAg');
 g.setAttribute('aria-label',`Últimas ${B.length} rodadas, da mais antiga para a de agora: ${B.map(x=>ouPp(x.a,x.t)+'%').join(', ')}`);return true}
// Toque de embalo: o cartão ignora toques por mais tempo que o Próximo (350 ms a mais). O foco vai para o título, não para um botão
function ouFimAbre(p,f,tx){OU.fim={p,ac:OU.ac,tt:OU.tt,f,tx};ouMic(false);ouUI();OU.tg=performance.now()+350;if(OU.tela=='tre'){$('ouFiH').focus?.({preventScroll:true});$('ouFi').scrollIntoView?.({block:'nearest'})}}
function ouFim(){OU.tg=performance.now();if(OU.dia){if(ouDiaMs()<=0)ouDiaFim(true);else ouUI();return}if(ouFechou())ouContaDia();
 if(ouFechou()&&OU.foco){ouFimFoco();return}
 if(ouFechou()){const k=ouChave(),p=ouPct()||0,mel=OU_PL.ap[k]||0;if(p>mel)OU_PL.ap[k]=p;
  OU_PL.h.push({d:ouHoje(),e:OU.ex,n:OU.nv,a:OU.ac,t:OU.tt});if(OU_PL.h.length>OU_HMAX)OU_PL.h.splice(0,OU_PL.h.length-OU_HMAX);ouSalva();ouFimAbre(p,undefined,ouFimCompara(undefined,p,mel));return}ouUI()}
// ---- Treino dos erros (20/12/2026, do 1º teste do tio com as progressões novas: 91%, errando IV e V um pelo outro).
// Quando duas respostas são trocadas OU_TROCA vezes ou mais (somando os dois sentidos), a faixa #ouFo e a lista de padrões
// oferecem uma rodada só com elas. Com OU_META% ou mais na rodada, o treino acaba e as trocas desse par saem da
// estatística (o app volta a avisar se elas voltarem). Abaixo disso, a próxima rodada continua no treino. A rodada entra no
// histórico marcada (f: 'a>b'), fora das barras e do recorde do nível. OU.foco não é guardado: recarregou, saiu.
const ouParN=(e,a,b,j)=>e=='prog'?OU_GR[a].n+j+OU_GR[b].n:ouIvN(a,a<0||b<0)+j+ouIvN(b,a<0||b<0);
export function ouTrocas(e){const E=OU_PL.er[e],m={};if(E)for(const[k,v]of Object.entries(E.c)){const p=ouPar(e,k);if(!p)continue;const q=[...p].sort((x,y)=>x-y),c=q.join('>');(m[c]=m[c]||{a:q[0],b:q[1],v:0}).v+=v}
 return Object.values(m).filter(x=>x.v>=OU_TROCA).sort((x,y)=>y.v-x.v)}
// Faixa #ouFo. Na tela de escolher: convite para o par mais trocado, entre intervalos e progressões, só depois do treino de
// hoje (que já inclui o par). Na de treinar: o que está sendo treinado e como sair, ou o convite do exercício aberto, entre rodadas.
const ouConv=()=>OU.dia||OU_PL.dia!=ouHoje()?null:OU.tela=='tre'?ouAberta()?null:ouTrocas(OU.ex).map(t=>({...t,e:OU.ex}))[0]:OU_EX.flatMap(e=>ouTrocas(e).slice(0,1).map(t=>({...t,e}))).sort((x,y)=>y.v-x.v)[0];
function ouFaixa(){const f=OU.tela=='tre'&&!OU.dia&&OU.foco,t=f?null:ouConv();$('ouFo').hidden=!f&&!t;if(!f&&!t)return;
 $('ouFoT').textContent=f?`Treinando ${ouParN(OU.ex,f.a,f.b,' × ')}, até ${OU_META}% de aproveitamento.`:`Você tem trocado ${ouParN(t.e,t.a,t.b,' e ')}.`;
 $('ouFoB').textContent=f?'Sair do treino':'Treinar só esses dois'}
export function ouFoca(a,b){if(!ouPar(OU.ex,a+'>'+b))return;ouCala();OU.foco={a,b};ouZera();ouNovo();$('ouCd').scrollIntoView?.({block:'start'})}
function ouFimFoco(){const{a,b}=OU.foco,p=ouPct()||0,ok=p>=OU_META;OU_PL.h.push({d:ouHoje(),e:OU.ex,n:OU.nv,a:OU.ac,t:OU.tt,f:a+'>'+b});if(OU_PL.h.length>OU_HMAX)OU_PL.h.splice(0,OU_PL.h.length-OU_HMAX);
 if(ok){const c=ouEr(OU.ex).c;delete c[a+'>'+b];delete c[b+'>'+a];OU.foco=null}ouSalva();
 ouFimAbre(p,a+'>'+b,ouFimCompara(a+'>'+b,p,0)+' '+(ok?`Parabéns, você já separa ${ouParN(OU.ex,a,b,' de ')}! A próxima rodada volta ao nível ${ouNvN[OU.nv]}.`:`Ainda abaixo de ${OU_META}%: a próxima rodada continua com esses dois.`))}
// ---- Treino do dia (20/12/2026, ideia 5): 5 minutos misturando os três exercícios, cada um no nível escolhido
// nele (OU.nvs). Volta sim, volta não, intervalos e progressões vêm com o par que a pessoa mais troca (treino dos erros).
// O tempo só corre com a aba Ouvido na tela (tela bloqueada ou outra aba: pausa) e é medido pelo relógio
// (performance.now), não por tiques. No zero, o exercício aberto ainda termina. Convite, nunca cobrança.
const OU_DORD=['int','int','int','fra','fra','prog','prog'];
const ouDiaMs=()=>OU_DIA_S*1000-OU.dia.ms-(OU.dia.t==null?0:performance.now()-OU.dia.t);
function ouDiaPausa(){const d=OU.dia;if(d&&d.t!=null){d.ms+=performance.now()-d.t;d.t=null}}
function ouDiaVez(){const k=OU.n%OU_DORD.length,e=OU_DORD[k],t=Math.floor(OU.n/OU_DORD.length)%2==0?ouTrocas(e)[0]:null;OU.ex=e;OU.nv=OU.nvs[e];OU.foco=t?{a:t.a,b:t.b}:null}
export function ouDiaTic(){const d=OU.dia;if(!d)return;if(document.hidden||$('pOuvido').hidden||OU.tela!='tre'){ouDiaPausa();return}if(d.t==null)d.t=performance.now();
 if(ouDiaMs()<=0&&OU.feito){ouDiaFim(true);return}ouDiaTx()}
function ouDiaTx(){const s=Math.max(0,Math.ceil(ouDiaMs()/1000));$('ouDiaT').textContent=s?`Treino do dia · ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:'Treino do dia · é o último';$('ouBr').style.width=100-s/OU_DIA_S*100+'%'}
function ouDiaUI(){const d=OU.dia,tre=OU.tela=='tre',S=$('ouDiaS');$('ouDia').hidden=tre&&!d;S.hidden=tre;
 if(d){ouDiaTx();$('ouDiaB').textContent=tre?'Encerrar':'Continuar';S.textContent='Parado no tempo que falta.';return}
 const f=OU_PL.dia==ouHoje();$('ouDiaT').textContent=f?'Treino de hoje feito!':'Treino do dia';S.textContent=f?'Quer mais um pouco?':'5 minutos: um pouco de tudo, no seu nível';$('ouDiaB').textContent=f?'Mais 5 min':'Começar'}
export function ouDiaVai(){ouCala();OU.foco=null;ouZera();OU.dia={ex:OU.ex,nv:OU.nv,ms:0,t:performance.now(),iv:setInterval(ouDiaTic,500)};ouNovo();$('ouCd').scrollIntoView?.({block:'start'})}
// Desliga o relógio e devolve o exercício e o nível de antes
function ouDiaSai(){const d=OU.dia;if(!d)return;clearInterval(d.iv);OU.dia=null;OU.foco=null;OU.ex=d.ex;OU.nv=d.nv}
function ouDiaFim(ok){const m=$('ouM').textContent,ac=OU.ac,tt=OU.tt,p=ouPct();ouCala();ouMic(false);ouDiaSai();ouZera();if(ok)ouContaDia();ouVolta();ouTela('ini');const s=ouSeq();
 if(ok){const r=$('ouRes');r.textContent=`${m} Treino do dia feito: ${ac} ${ac==1?'acerto':'acertos'} em ${tt} tentativas (${p}%). ${s>1?s+' dias seguidos!':'Até amanhã!'}`;r.hidden=false}}
// Calendário: os últimos 30 dias, hoje por último
function ouCal(){const h=ouHoje(),D=new Set(OU_PL.ds),g=$('ouCal');let n=0;g.replaceChildren();
 for(let i=29;i>=0;i--){const d=ouMenos(h,i),c=document.createElement('span'),f=D.has(d);if(f)n++;c.className=(f?'on':d==OU_PL.fg?'fg':'')+(i?'':' hj');c.textContent=+d.slice(8);c.title=ouData(d)+(f?': treinou':d==OU_PL.fg?': folga':'');g.append(c)}
 g.setAttribute('aria-label',`Treinou em ${n} dos últimos 30 dias`);$('ouCalT').textContent=`${n} de 30 dias. O dia conta com o treino do dia ou com uma rodada completa, e um dia de folga por semana não zera a sequência.`}
// ---- Histórico e padrões de erro (13/12/2026, ideia do autor e do tio: "criar um histórico com os resultados" e
// "indicar se há algum padrão nos erros"). Cada tentativa conta passo a passo (cada nota ou acorde a partir do 2º):
// intervalos e frases guardam o intervalo esperado e o respondido, em semitons com sinal, medidos a partir da nota de
// antes (a CERTA, para um erro não contaminar o passo seguinte); progressões guardam o grau esperado e o respondido.
// A resposta é só a classe de altura (a oitava não conta), então a mesma nota serve para dois intervalos: Sol depois de Dó
// é 5ª subindo ou 4ª descendo. Fica a leitura mais perto do intervalo esperado (quem erra costuma errar por pouco; empate:
// a direção esperada). Onde tudo sobe (intervalos fácil e médio), só a leitura subindo. "Direção trocada" = a mesma
// distância na direção contrária, o que só aparece em passos pequenos (2ª subindo respondida como 2ª descendo).
const ouEr=e=>OU_PL.er[e]||(OU_PL.er[e]={c:{},i:{},x:{}});
const ouSoma=(o,k,ok)=>{const v=o[k]||(o[k]=[0,0]);v[1]++;if(ok)v[0]++};
export function ouLeIv(esp,dpc,soSobe){const up=dpc||12,dn=-((12-dpc)||12);if(soSobe)return up;const du=Math.abs(up-esp),dd=Math.abs(dn-esp);return du<dd||du==dd&&esp>0?up:dn}
function ouRegistra(){const E=ouEr(OU.ex),a=OU.alvo;
 for(let i=1;i<a.length;i++){const r=OU.resp[i];if(r==null)continue;
  if(OU.ex=='prog'){const ok=r===a[i];ouSoma(E.i,a[i],ok);if(!ok){const k=a[i]+'>'+r;E.c[k]=(E.c[k]||0)+1}continue}
  const p=OU.ex=='int'?a[0]:a[i-1],esp=a[i]-p,ok=r===ouPc(a[i]),resp=ok?esp:ouLeIv(esp,ouPc(r-p),OU.ex=='int'&&OU.nv<2);
  ouSoma(E.i,esp,ok);if(OU.ex=='fra'){ouSoma(E.x,Math.abs(esp)<=2?'viz':'sal',ok);ouSoma(E.x,esp>0?'sobe':'desce',ok)}
  else if(OU.nv==2)ouSoma(E.x,esp>0?'sobe':'desce',ok);
  if(!ok){const k=esp+'>'+resp;E.c[k]=(E.c[k]||0)+1;if(Math.sign(resp)!=Math.sign(esp)&&Math.abs(resp)==Math.abs(esp))E.x.dir=(E.x.dir||0)+1}}}
const ouIvN=(d,fr)=>OU_INT[Math.abs(d)]+(d<0?(fr?' descendo':' descendo'):fr?' subindo':'');
const ouPp=(a,t)=>Math.round(100*a/t);
// Frases sobre os erros do exercício (todos os níveis juntos). Devolve [{t: frase, p: [a, b] se der para treinar}]. Só aparece com dado suficiente: troca repetida 3 vezes
// ou mais, item com 5 tentativas ou mais, diferença de 20 pontos entre dois grupos com 5 ou mais cada.
export function ouPadroes(e){const E=OU_PL.er[e];if(!E)return[];const out=[],fr=e=='fra',pg=e=='prog',nm=k=>pg?OU_GR[+k].n:ouIvN(+k,fr||OU.nv==2||+k<0);
 const tr=Object.entries(E.c).filter(([,v])=>v>=3).sort((x,y)=>y[1]-x[1]).slice(0,2);
 for(const[k,v]of tr){const[a,b]=k.split('>');
  if(!pg&&Math.sign(+a)!=Math.sign(+b)&&Math.abs(+a)==Math.abs(+b))continue; // vai na frase da direção
  out.push({p:ouPar(e,k),t:pg?`Quando é o ${OU_GR[+a].n}, você costuma responder ${OU_GR[+b].n} (${v} vezes).${ouDica(+a,+b)}`:
   `${fr?'Num passo de':'Na'} ${nm(a)}, você costuma ${fr?'ir':'responder'} ${fr?'uma ':''}${nm(b)} (${v} vezes).${ouDicaIv(+a,+b)}`})}
 if((E.x.dir||0)>=3)out.push(`Em ${E.x.dir} respostas a distância estava certa, mas na direção contrária: preste atenção se a nota ${fr?'seguinte ':''}sobe ou desce.`);
 const g=(p,q,tp,tq)=>{const A=E.x[p],B=E.x[q];if(A&&B&&A[1]>=5&&B[1]>=5){const x=ouPp(...A),y=ouPp(...B);if(Math.abs(x-y)>=20)out.push(x<y?tp(x,y):tq(y,x))}};
 if(fr)g('sal','viz',(x,y)=>`Os saltos pesam mais: neles você acerta ${x}%, nas notas vizinhas ${y}%.`,(x,y)=>`Curioso: nas notas vizinhas você acerta ${x}%, nos saltos ${y}%.`);
 g('desce','sobe',(x,y)=>`Descendo você acerta ${x}%, subindo ${y}%.`,(x,y)=>`Subindo você acerta ${x}%, descendo ${y}%.`);
 const it=Object.entries(E.i).filter(([,v])=>v[1]>=5).map(([k,v])=>[k,ouPp(...v),v]).sort((x,y)=>x[1]-y[1]);
 if(it.length>=2){const[k,p,v]=it[0],[k2,p2]=it[it.length-1];if(p<70)out.push(`Mais difícil até agora: ${nm(k)} (${v[0]} de ${v[1]}, ${p}%).`);if(p2>=80&&k2!=k)out.push(`Mais seguro: ${nm(k2)} (${p2}%).`)}
 return out.slice(0,4).map(x=>typeof x=='string'?{t:x,p:null}:x)}
// Dicas curtas para as trocas mais comuns. Primeiro a do sentido ("era a, respondeu b": fala do que ERA o certo); sem ela, a do par
function ouDicaIv(a,b){const V={'5>7':' A 4ª soa "aberta e suspensa", como o começo do Hino Nacional ("Ou-vi…").','7>5':' A 5ª soa "cheia" e estável: é o salto de "Brilha, brilha estrelinha" (do 1º para o 2º "brilha").'}[a+'>'+b];if(V)return V;const s=[Math.abs(a),Math.abs(b)].sort((x,y)=>x-y).join(),D={'5,7':' A 4ª soa "aberta e suspensa"; a 5ª, mais "cheia" (o começo de "Brilha, brilha estrelinha").','3,4':' Maior soa alegre; menor, triste.','8,9':' Maior soa alegre; menor, triste.','10,11':' A 7ª maior fica a meio tom da oitava e "pede" para subir.','1,2':' A 2ª menor é a distância de uma tecla para a vizinha (a do "Tubarão").','11,12':' A 7ª maior fica a meio tom da oitava e "pede" para subir.','6,7':' O trítono soa tenso; a 5ª, estável.','5,6':' O trítono soa tenso; a 4ª, estável.'};return D[s]||''}
function ouDica(a,b){const V={'3>4':' O IV soa como um respiro: sai do I e fica parado, sem pedir para voltar. Se não deu vontade de resolver, era o IV.','4>3':' O V tem tensão: ele "pede" para voltar ao I. Se a música parece que não pode parar ali, era o V.'}[a+'>'+b];if(V)return V;const s=[a,b].sort().join(),D={'1,3':' O ii e o IV têm duas notas em comum: o ii é menor (mais triste).','2,4':' O iii e o V têm duas notas em comum: o V pede para voltar ao I.','0,5':' O I e o vi têm duas notas em comum: o vi é menor (mais triste).','3,4':' Os dois são maiores; o V "pede" para voltar ao I, o IV soa como um respiro.','0,2':' O I e o iii têm duas notas em comum: o iii é menor.','1,5':' Os dois são menores; o ii costuma ir para o V, o vi costuma vir depois do I ou do V.'};return D[s]||''}
// ---- Músicas de referência. Errou: a mensagem diz o intervalo que a pessoa TOCOU, com a música dele, para comparar com o que
// ouviu (não diz qual era o certo). Terminou o exercício com erro: #ouDc mostra a música do certo. Tudo por textContent/value.
const ouMus=k=>OU_PL.mu[k]||OU_MUS[k]||'';
export function ouMuAbre(k){const D=$('muD');for(const[id,s]of[['muS',1],['muDe',-1]]){const g=$(id);g.replaceChildren();
  for(let i=1;i<=12;i++){const c=String(i*s),l=document.createElement('label'),n=document.createElement('span'),t=document.createElement('input');n.textContent=OU_INT[i];
   t.type='text';t.maxLength=OU_MUN;t.autocomplete='off';t.dataset.k=c;t.placeholder=OU_MUS[c];t.value=OU_PL.mu[c]||'';l.append(n,t);g.append(l)}}
 $('muDd').open=k<0;if(!D.open)D.showModal();const a=k&&D.querySelector(`[data-k="${+k}"]`);if(a){a.focus();a.scrollIntoView({block:'center'})}}
$('muD').addEventListener('input',e=>{const k=e.target.dataset?.k;if(!OU_MUK.test(k))return;const t=ouMuV(e.target.value);if(t)OU_PL.mu[k]=t;else delete OU_PL.mu[k];ouSalva()});
$('muD').addEventListener('click',e=>{if(e.target===$('muD')||e.target.closest?.('[data-fecha]'))$('muD').close()});
$('muD').addEventListener('close',()=>ouUI());
$('ouMuB').addEventListener('click',()=>ouMuAbre());$('ouDcB').addEventListener('click',()=>ouMuAbre(OU.dc));
const ouNvN=['Fácil','Médio','Difícil'];
// Barras do aproveitamento (histórico e fim de rodada): a melhor em cor cheia, número na melhor e na última
function ouBarras(g,B){g.replaceChildren();const mel=Math.max(0,...B.map(x=>ouPp(x.a,x.t)));
 B.forEach((x,i)=>{const v=ouPp(x.a,x.t),c=document.createElement('span'),b=document.createElement('i'),s=document.createElement('small');
  c.className='ouHb'+(v==mel?' ouMel':'');c.title=`${ouData(x.d)}: ${x.a} de ${x.t}, ${v}%`;b.style.height=`calc((100% - 16px)*${Math.max(3,v)/100})`; // 16 px = o número em cima; a classe é ouMel porque .top é a do cabeçalho (o espaçamento dela encolhia a barra)
  s.textContent=i==B.length-1||v==mel?v+'%':'';c.append(s,b);g.append(c)})}
// Histórico: as rodadas completas do exercício escolhido (barras = aproveitamento; o nível atual em destaque), lista das
// últimas e as frases de padrão. Tudo por textContent/createElement: nada daqui vira HTML.
export function ouHist(){const box=$('ouH');if(!box)return;ouCal();const H=OU_PL.h.filter(x=>x.e==OU.ex),g=$('ouHg'),l=$('ouHl'),p=$('ouPd');
 l.replaceChildren();p.replaceChildren();
 const B=H.filter(x=>x.n==OU.nv&&!x.f).slice(-12);
 $('ouHgT').textContent=B.length?`${OU_NIVEIS_N[OU.ex]} · ${ouNvN[OU.nv]}: ${B.length==1?'1 rodada':'últimas '+B.length+' rodadas'}`:`Nenhuma rodada completa em ${OU_NIVEIS_N[OU.ex]} · ${ouNvN[OU.nv]} ainda.`;
 ouBarras(g,B);
 if(B.length>=4){const a=B.slice(-3),z=B.slice(0,-3),m=y=>Math.round(y.reduce((q,x)=>q+ouPp(x.a,x.t),0)/y.length),d=m(a)-m(z);
  $('ouHtd').textContent=`Média das 3 últimas: ${m(a)}%${Math.abs(d)>=5?(d>0?`, ${d} pontos acima das anteriores.`:`, ${-d} pontos abaixo das anteriores.`):', parecida com as anteriores.'}`}else $('ouHtd').textContent='';
 for(const x of H.slice(-8).reverse()){const li=document.createElement('li'),v=ouPp(x.a,x.t);li.textContent=`${ouData(x.d)} · ${x.f?'Treino '+ouParN(x.e,...ouPar(x.e,x.f),' × '):ouNvN[x.n]} · ${x.a} de ${x.t} · ${v}%${!x.f&&v==OU_PL.ap[x.e+x.n]?' ★':''}`;l.append(li)}
 const P=ouPadroes(OU.ex);if(!P.length){const li=document.createElement('li');li.textContent='Ainda poucas respostas para ver um padrão. Quanto mais você treinar, mais o app consegue dizer onde você erra.';li.className='vz';p.append(li)}
 const ja=new Set(); // IV→V e V→IV são duas frases, mas um treino só: o botão vai na primeira
 for(const{t,p:q}of P){const li=document.createElement('li');li.textContent=t;const c=q&&[...q].sort((x,y)=>x-y);
  if(c&&!ja.has(c.join())&&!OU.foco&&!OU.dia){ja.add(c.join());const b=document.createElement('button');b.type='button';b.className='ouFb';b.textContent='Treinar este erro';b.addEventListener('click',()=>ouFoca(...c));li.append(b)}p.append(li)}
 $('ouHz').disabled=!OU_PL.h.length&&!Object.keys(OU_PL.er).length}
const OU_NIVEIS_N={int:'Intervalos',fra:'Frases',prog:'Progressões'};
const ouData=d=>d.slice(8,10)+'/'+d.slice(5,7);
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
 OU.an.getFloatFrequencyData(OU.fq);const r=ouAcLe(ouCroma(OU.fq,OU.ctx.sampleRate,OU.an.fftSize),OU.ton,ouPool());
 if(r.s<.6||r.m<.03){OU.cand=null;return}if(OU.cand&&OU.cand.g==r.g)OU.cand.c++;else OU.cand={g:r.g,c:1};
 if(OU.cand.c==6&&OU.ult!==r.g){OU.ult=r.g;ouNota(r.g)}}
// ---- Teclas da tela (12/12/2026, tio: "o teclado só tem uma oitava e às vezes a nota fica fora dela"): 15 teclas
// brancas (2 oitavas), numa janela escolhida a cada exercício para caber TODAS as notas dele, começando num Dó quando dá
// (senão num Fá; frase difícil chega a 19 semitons). Cada tecla soa na altura dela; a da 1ª nota fica marcada. A conferência
// continua pela classe de altura (igual ao microfone). Progressões: um botão por grau do nível, com o nome do acorde no tom.
// Teclado maior (23/12/2026, maquete aprovada pelo tio: com 15 brancas num celular em pé cada tecla tinha ~23 px e o dedo
// esbarrava na vizinha). Em tela larga (celular deitado, tablet, computador: OU_KLARG px ou mais) continuam as 15 (2 oitavas).
// Em pé: só as teclas de que o exercício precisa, de OU_KMIN (8, ~46 px) para cima, começando num Dó ou num Fá se couber
// com até 2 teclas a mais. O tio achou ruim treinar em pé ("perde a oitava"): por isso o treino deita a tela (ouDeita).
const OU_BR=15,OU_KMIN=8,OU_KLARG=560,OU_WI=[0,0,1,1,2,3,3,4,4,5,5,6],OU_WPC=[0,2,4,5,7,9,11];
const ouWi=m=>7*Math.floor(m/12)+OU_WI[ouPc(m)],ouWm=w=>12*Math.floor(w/7)+OU_WPC[((w%7)+7)%7];
const ouWz=hi=>ouWi(hi)+(OU_WPC.includes(ouPc(hi))?0:1); // preta no alto: a branca de cima também
export function ouJanela(lo,hi,N=OU_BR){const a=ouWi(lo),z=ouWz(hi);for(const pr of[0,3])for(let w=a;w>=z-N+1;w--)if(((w%7)+7)%7==pr)return w;return Math.max(z-N+1,a-1)}
// Quantas brancas e onde começa: {w, n}
export function ouJanelaN(lo,hi,larg){if(larg)return{w:ouJanela(lo,hi),n:OU_BR};const a=ouWi(lo),z=ouWz(hi),n0=Math.min(OU_BR,Math.max(OU_KMIN,z-a+1));
 for(let n=n0;n<=Math.min(OU_BR,n0+2);n++)for(const pr of[0,3])for(let w=a;w>=z-n+1;w--)if(((w%7)+7)%7==pr)return{w,n};return{w:Math.max(z-n0+1,a-1),n:n0}}
const ouLarg=()=>{const w=$('ouCd')?.clientWidth||globalThis.innerWidth||1000;return w>=OU_KLARG};
// Braço do violão (25/12/2026): 6 cordas (a 1ª, fina, em cima, como na tablatura) × 5 casas. Botões com o mesmo data-m do
// teclado, então toque, Esbarrei e conferência são os de sempre. A mesma nota pode aparecer em dois lugares: os dois valem.
function ouBraco(k){if(OU.alvo&&OU.ex!='prog')OU.alvo=bracoOitava(OU.alvo);const w=bracoJanela(OU.alvo&&OU.ex!='prog'?OU.alvo:[60]),id='v'+w;
 k.classList.add('br');if(OU.kn===id&&k.children?.length){ouMarca();return}OU.kn=id;OU.kw0=null;let h='';
 for(let c=5;c>=0;c--)for(let f=w;f<w+BR_N;f++){const m=CORDAS[c]+f,pc=ouPc(m),n=OU_SOLF[pc];h+=`<button type="button" class="ouF${f?'':' so'}" data-m="${m}" data-pc="${pc}" style="grid-area:${6-c}/${f-w+1};--g:${(3.6-c*.5).toFixed(1)}px" aria-label="${n} ${Math.floor(m/12)-1}, ${6-c}ª corda, ${f?'casa '+f:'solta'}"><span${n.includes('♯')?' class="su"':''}>${n}</span></button>`}
 for(let f=w;f<w+BR_N;f++)h+=`<i class="nc" aria-hidden="true" style="grid-area:7/${f-w+1}">${f||'solta'}</i>`;
 for(let f=Math.max(1,w);f<w+BR_N;f++)if([3,5,7,9,12,15].includes(f))h+=`<i class="pt" aria-hidden="true" style="grid-column:${f-w+1}"></i>`;
 k.innerHTML=h;ouMarca()} // só números e nomes das tabelas fixas
export function ouTeclas(){const k=$('ouK');if(!k)return;OU.kIns=ouIns();if(ouCor()){ouBraco(k);return}k.classList?.remove('br');const a=OU.alvo&&OU.ex!='prog'?OU.alvo:[60,67],{w:w0,n}=ouJanelaN(Math.min(...a),Math.max(...a),ouLarg());
 if(OU.kw0===w0&&OU.kn===n&&k.children?.length){ouMarca();return}OU.kw0=w0;OU.kn=n;let h='';
 for(let j=0;j<n;j++){const m=ouWm(w0+j),pc=ouPc(m);h+=`<button type="button" class="ouW" data-m="${m}" data-pc="${pc}" aria-label="${OU_SOLF[pc]} ${Math.floor(m/12)-1}">${OU_SOLF[pc]}</button>`;
  if(j<n-1&&[0,2,5,7,9].includes(pc)){const b=m+1;h+=`<button type="button" class="ouB" data-m="${b}" data-pc="${pc+1}" aria-label="${OU_SOLF[pc+1]} ${Math.floor(b/12)-1}" style="--j:${j+1}"></button>`}}
 k.style?.setProperty?.('--n',n);k.innerHTML=h;ouMarca()} // só números e nomes das tabelas fixas
function ouMarca(){const r=OU.alvo&&OU.ex!='prog'?OU.alvo[0]:null;document.querySelectorAll('#ouK button').forEach(b=>b.classList.toggle('ref',+b.dataset.m===r))}
ouTeclas();
// Virou o celular (ou mudou a janela): mais ou menos teclas
globalThis.addEventListener?.('resize',()=>{clearTimeout(OU.rz);OU.rz=setTimeout(()=>{if(!ouCor()&&ouLarg()!=(OU.kn==OU_BR))ouTeclas();ouViraUI()},120)});
// Tecla que afunda (.p) e soa no toque (pointerdown), não ao soltar; a resposta continua no click (teclado e testes também)
const ouSolta=()=>document.querySelectorAll('#ouK .p').forEach(b=>b.classList.remove('p'));
$('ouK').addEventListener('pointerdown',e=>{const b=e.target.closest('button[data-m]');if(!b||b.disabled)return;b.classList.add('p');OU.pd={b,t:performance.now()};
 ouToca([+b.dataset.m],.6,700)}); // 0,7 s surdo: o eco da tecla não vira resposta pelo microfone
for(const x of['pointerup','pointercancel','pointerleave'])$('ouK').addEventListener(x,ouSolta,true);
$('ouK').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b||b.disabled)return;const m=+b.dataset.m;
 if(OU.pd?.b===b&&performance.now()-OU.pd.t<1500)OU.pd=null;else{ouToca([m],.6,700);b.classList.add('p');setTimeout(ouSolta,120)}
 if(OU.alvo&&OU.resp.length==1&&m===OU.alvo[0])return; // tocar a própria 1ª nota de novo (também no intervalo de oitava)
 const S=OU.esbU||OU.feito?null:{pl:JSON.stringify(OU_PL),resp:[...OU.resp],erros:OU.erros,tt:OU.tt,ac:OU.ac,m:$('ouM').textContent};
 ouNota(ouPc(m));if(S&&OU.tt>S.tt&&!OU.feito)ouEsb(S,m)});
// "Esbarrei" (23/12/2026, maquete): tocou a tecla errada e a resposta contou como erro; por 2 s dá para desfazer (a
// tentativa, os erros guardados e a mensagem voltam a como estavam). Uma vez por exercício, para não virar tentativa grátis.
// Só quando o exercício continua: no 4º erro (resposta mostrada, rodada podendo fechar) não aparece. Só pela tela.
function ouEsb(S,m){OU.esb=S;const e=$('ouEsb');$('ouEsbT').textContent=`${OU_SOLF[ouPc(m)]}? Contou como erro.`;e.hidden=false;e.classList.remove('vai');void e.offsetWidth;e.classList.add('vai');
 clearTimeout(OU.esbT);OU.esbT=setTimeout(ouEsbFecha,2000)}
function ouEsbFecha(){clearTimeout(OU.esbT);OU.esb=null;const e=$('ouEsb');if(e)e.hidden=true}
$('ouEsbB').addEventListener('click',()=>{const S=OU.esb;if(!S||OU.feito){ouEsbFecha();return}ouEsbFecha();OU.esbU=true;
 try{const p=JSON.parse(S.pl);if(p&&typeof p=='object')OU_PL=p}catch(e){}OU.resp=S.resp;OU.erros=S.erros;OU.tt=S.tt;OU.ac=S.ac;ouSalva();ouUI();
 ouMsg('Tudo bem, não contou. Toque de novo.')});
// ---- Tela deitada (23/12/2026, o tio: "na vertical é meio ruim; quando fica na pequena perde a oitava; na horizontal não
// tem esse problema"). No celular, abrir um exercício de teclado pede tela cheia e trava deitado (Screen Orientation API: o
// Chrome do Android só trava em tela cheia; o iPhone não trava, aí fica a dica de virar). Sair do treino solta. Precisa do
// toque da pessoa (o navegador recusa sem ele): ouTela('tre') roda dentro do clique. Desligável em Ajustes ("Tela deitada").
const ouCel=()=>{try{return matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<=600}catch(e){return false}};
const ouTrava=()=>!!(globalThis.screen?.orientation?.lock&&document.documentElement?.requestFullscreen);
OU.deita=(()=>{try{return localStorage.getItem('partitura.deitar')!=='0'}catch(e){return true}})();
function ouDeita(on,forca){if(on){if(ouCor())return;if(!(OU.deita||forca)||!ouCel()||!ouTrava())return;const d=document,p=d.fullscreenElement?Promise.resolve():d.documentElement.requestFullscreen({navigationUI:'hide'});
  p.then(()=>screen.orientation.lock('landscape')).then(()=>{OU.deitou=true}).catch(()=>{if(d.fullscreenElement&&!OU.deitou)d.exitFullscreen?.().catch(()=>{})});return}
 if(!OU.deitou)return;OU.deitou=false;try{screen.orientation.unlock()}catch(e){}if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})}
document.addEventListener?.('fullscreenchange',()=>{if(!document.fullscreenElement)OU.deitou=false});
// Em pé, no celular, com o teclado na tela: dica para deitar (e o botão, se o aparelho trava a tela)
function ouViraUI(){const v=$('ouVira');if(!v)return;let pe=false;try{pe=matchMedia('(orientation:portrait)').matches}catch(e){}
 v.hidden=!(ouCel()&&pe&&OU.tela=='tre'&&OU.ex!='prog'&&!ouCor());$('ouViraB').hidden=!ouTrava();const d=$('ouDeit');d.hidden=!ouCel()||!ouTrava()||ouCor();d.setAttribute('aria-pressed',OU.deita)}
$('ouViraB').addEventListener('click',()=>ouDeita(true,true));
$('ouDeit').addEventListener('click',()=>{OU.deita=!OU.deita;try{localStorage.setItem('partitura.deitar',OU.deita?'1':'0')}catch(e){}if(OU.deita&&OU.tela=='tre')ouDeita(true);else if(!OU.deita)ouDeita(false);ouViraUI()});
$('ouG').addEventListener('click',e=>{const b=e.target.closest('button[data-g]');if(!b||b.disabled)return;const g=+b.dataset.g;if(!OU_GR[g])return;
 if(!ouTocando())ouToca([ouAcSom(g)],.9,900);ouNota(g)});
$('ouGo').addEventListener('click',()=>{if(OU.alvo&&!OU.feito)return;ouNovo()});
$('ouFiN').addEventListener('click',()=>$('ouGo').click());$('ouFiO').addEventListener('click',()=>ouTela('ini'));
$('ouOuv').addEventListener('click',()=>{if(ouTocando()){ouCala();ouUI()}else ouTocaAlvo()});
// Levada, andamento e bateria das progressões: guardados no aparelho; mudou com a progressão tocando, recomeça do novo jeito
$('ouLv').innerHTML=PG_LEV.map(l=>`<option value="${l.id}">${l.n}</option>`).join(''); // só nomes fixos da lista
const ouRit=f=>{const t=ouTocando();f();ouSalva();if(t)ouTocaAlvo();else{ouUI();ouAquece()}},ouBp=v=>ouRit(()=>{v=Math.round(+v);OU.bpm=v?Math.max(PG_BMIN,Math.min(PG_BMAX,v)):pgLev(OU.lev).bpm});
$('ouLv').addEventListener('change',e=>ouRit(()=>{const l=pgLev(e.target.value);OU.lev=l.id;OU.bpm=l.bpm})); // entra no andamento sugerido, como na bateria
$('ouBDn').addEventListener('click',()=>ouBp(OU.bpm-4));$('ouBUp').addEventListener('click',()=>ouBp(OU.bpm+4));$('ouBpm').addEventListener('change',e=>ouBp(e.target.value));
$('ouBat').addEventListener('click',()=>ouRit(()=>{OU.bat=!OU.bat}));
$('ouRe').addEventListener('click',e=>{const b=e.target.closest('button[data-r]');if(!b||!OU_RE.includes(b.dataset.r)||b.dataset.r==ouIns())return;OU.re=b.dataset.r;try{localStorage.setItem('partitura.responder',OU.re)}catch(e){}
 ouCala();if(ouCor())ouDeita(false);else if(OU.ex!='prog'||OU.dia)ouDeita(true);ouUI();if(OU.alvo&&!OU.feito)ouTocaAlvo()});
$('ouDel').addEventListener('click',()=>{if(!OU.feito&&OU.resp.length>1){OU.resp.pop();ouUI()}});
$('ouMic').addEventListener('click',()=>ouMic(!OU.mic));
$('ouHz').addEventListener('click',()=>{if(!confirm('Apagar o histórico de rodadas e os padrões de erro de todos os exercícios? Os recordes e os dias seguidos ficam.'))return;OU_PL.h=[];OU_PL.er={};ouSalva();ouUI()});
$('ouDiaB').addEventListener('click',()=>!OU.dia?ouDiaVai():OU.tela=='tre'?ouDiaFim(false):ouTela('tre'));
$('ouFoB').addEventListener('click',()=>{if(OU.foco&&OU.tela=='tre'){ouCala();OU.foco=null;ouZera();ouVolta();return}const t=ouConv();if(!t)return;OU.ex=t.e;OU.nv=OU.nvs[t.e];ouFoca(t.a,t.b)});
$('ouVolt').addEventListener('click',()=>ouTela('ini'));$('ouAjB').addEventListener('click',()=>{OU.aj=!OU.aj;ouUI()});
// Ao acertar, o Próximo entra no lugar das teclas; ao trocar de tela, um botão no lugar do outro. O 2º toque de um toque
// duplo não pode apertar o que acabou de aparecer (só toque de verdade; os testes clicam por programa)
$('ouCd').addEventListener('click',e=>{if(e.isTrusted&&e.detail>0&&performance.now()-OU.tg<350){e.preventDefault();e.stopPropagation()}},true);
// Rodada nova do zero (trocar exercício ou nível, entrar ou sair do treino dos erros)
function ouZera(){OU.fim=null;OU.dc=null;OU.n=0;OU.ac=0;OU.tt=0;OU.alvo=null;OU.resp=[];OU.feito=false}
function ouVolta(){if(OU.ex=='prog')ouGraus();else ouTeclas();if(OU.mic)ouMicModo();ouSalva();ouUI();ouMsg('Toque em Começar.');ouAquece()}
const ouTroca=(sel,f)=>$(sel).addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(sel=='ouEx'&&OU.tela!='tre'&&b.dataset.e==OU.ex&&ouAberta()){ouTela('tre');return}ouCala();ouDiaSai();OU.foco=null;f(b);ouZera();ouVolta();ouTela('tre')});
ouTroca('ouEx',b=>{OU.ex=OU_EX.includes(b.dataset.e)?b.dataset.e:'int';OU.nv=OU.nvs[OU.ex]});
ouTroca('ouNv',b=>{const n=+b.dataset.n;OU.nvs[OU.ex]=OU.nv=[0,1,2].includes(n)?n:0});
export const ouPara=()=>{ouDiaPausa();if(OU.toca){ouCala();ouUI()}ouMic(false)}; // ao sair da aba
if(typeof document!='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',()=>{if(document.hidden)ouPara()});
ouGraus();ouUI();
if(typeof location!='undefined'&&location.hostname=='127.0.0.1')window.__OU={OU,ouIns,OU_MUS,ouMuV,ouMuAbre,ouTela,get PL(){return OU_PL},ouSeq,ouContaDia,ouHoje,ouMenos,ouDiaTic,ouDiaMs,pgToca,pgPronto,pgTocaPronto,pgBatCiclo,pgVozes,pgSorteia,PG_LEV,ouTocando,ouFoca,ouTrocas,ouPar,ouPadroes,ouLeIv,ouHist,ouSorteia,ouTeclas,ouJanela,ouPct,ouNota,ouLeitura,ouNovo,ouLe,OU_INT,OU_GR,ouAcMs,ouAcNome,ouCroma,ouAcLe};
