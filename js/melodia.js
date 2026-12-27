// Notas da IA (Basic Pitch) → limpeza dos fantasmas → notas na pauta. O carregamento da IA (melodiaIA) fica na tela.
import {SR,FPS,ATQ,st,prof} from './estado.js';

// Duração escrita: a maior figura que cabe (semibreve, mínima pontuada, mínima, semínima pontuada, semínima, colcheia)
export const FIG=[4,3,2,1.5,1,.5],fig=d=>FIG.find(f=>f<=d+1e-6)||.5;

export function limpaIA(){
 const I=prof();
 // Limpeza. Faixa: violão E2–E6; teclado, o piano inteiro (A0–C8). Notas com menos de 0,1 s saem.
 // A IA dá "a" (confiança): o que foi tocado fica acima de ~0,55. Abaixo disso aparecem os harmônicos de uma nota
 // grave (oitava, 12ª, duas oitavas… acima dela, mais curtos que ela) e repetições da nota que ainda soa.
 // Nota fraca só fica se não for harmônico e se for forte o bastante (0,5) ou começar junto com uma nota forte
 // durando quase tanto quanto ela (nota de acorde tocada mais baixinho).
 // Voz (05/12/2026): só a faixa cantável (E2–C6). Voz aguda sintetizada: o G4 saía como G6 (+24), um harmônico forte; e o
 // G4 de verdade, mais fraco que ele, caía no filtro de "fantasma abaixo". Cortando a faixa antes, o harmônico some.
 const fx0=I.clef!='grand',lo=fx0?I.lo:21,hi=fx0?I.hi:108; // violão, voz e baixo: a faixa do instrumento
 // Notas exatas (MIDI, 27/12/2026): no teclado não há o que limpar. Antes, staccato com menos de 0,1 s sumia da folha.
 if(I.clef=='grand'&&st.BP.length&&st.BP.every(q=>q.x))return st.BP.filter(q=>q.m>=lo&&q.m<=hi).map(q=>({...q,d0:q.d})).sort((p,q)=>p.t-q.t);
 // As batidas estão em quadros do envelope de ataques, que fica ATQ quadros adiantado: t segundos = quadro t*FPS-ATQ
 // (sem isso as notas caíam ~150 ms atrasadas e às vezes meio tempo depois).
 const fq=t=>t*FPS-ATQ,fx=st.F.flux;
 // Houve um ataque de verdade no áudio perto de t? (pico de fluxo 1,6× acima da média local, como no método simples)
 const ataque=t=>{const c=Math.round(fq(t));let mx=0,m=0,k=0;for(let i=Math.max(0,c-20);i<=Math.min(fx.length-1,c+20);i++){m+=fx[i];k++;if(Math.abs(i-c)<=2)mx=Math.max(mx,fx[i])}return mx>1.6*m/Math.max(1,k)};
 // Nota que emenda numa nota igual sem ataque novo (no modelo ou no áudio) é a mesma nota continuando:
 // a IA às vezes quebra em duas uma nota longa enquanto o som decai
 // O ataque no áudio pode ser de OUTRA nota começando ali (tio, 27/11/2026: A4 seguia soando e o ataque do E5 fez o A4
 // parecer tocado de novo). Se a continuação é bem mais fraca que o começo e outra nota começa junto, é a mesma nota.
 const junto=(q,p)=>q.a<.5&&q.a<=p.a-.15&&st.BP.some(o=>o.m!=q.m&&Math.abs(o.t-q.t)<.03);
 // Voz (06/12/2026, escala cantada com metrônomo): o vibrato e o volume que oscila parecem ataques no áudio, e cada nota
 // segurada saía picada em 3 a 5 colcheias. Na voz, nota igual emendada é a mesma nota, a não ser que o volume caia no meio (respiro:
 // nota repetida de propósito). A distância não separa os dois casos: na demo, as repetidas também vinham coladas.
 // Respiro: o volume cai a menos de 1/3 do volume das duas notas em algum ponto (janelas de 10 ms) perto da emenda.
 const rmsEm=(t,w)=>{const x=st.buf,a=Math.max(0,Math.round(t*SR)),b=Math.min(x.length,a+Math.round(w*SR));let s=0;for(let i=a;i<b;i++)s+=x[i]*x[i];return b>a?Math.sqrt(s/(b-a)):0};
 const respiro=(p,q)=>{if(!st.buf)return false;const j=(p.t+p.d+q.t)/2,ref=Math.min(rmsEm(p.t+p.d/2-.05,.1),rmsEm(q.t+Math.min(q.d,.3)/2-.05,.1));
  let mn=Infinity;for(let t=j-.06;t<=j+.06;t+=.01)mn=Math.min(mn,rmsEm(t,.01));return mn<ref/3};
 const lig=[];st.BP.slice().sort((p,q)=>p.t-q.t).forEach(q=>{const p=lig.find(p=>p.m==q.m&&Math.abs(p.t+p.d-q.t)<.06);if(p&&(q.o===0||st.ins=='voz'&&!respiro(p,q)||!ataque(q.t)||junto(q,p)))p.d=Math.max(p.d,q.t+q.d-p.t);else lig.push({...q,d0:q.d})});
 const ns=lig.filter(q=>q.d>=.1&&q.m>=lo&&q.m<=hi);
 // (harmônico compara as durações de antes da emenda: é o primeiro trecho de cada nota que decai junto)
 // Ou: uma oitava acima, fraca (< 0,4), começando logo depois de uma nota bem mais forte (gravação real do tio:
 // A4 0,79 → A5 0,33). Começar depois evita pegar nota de acorde, que começa junto.
 const harm=q=>ns.some(h=>h!==q&&[12,19,24,28,31].includes(q.m-h.m)&&h.t<=q.t+.05&&h.t+h.d>=q.t+.05&&h.a>q.a&&(q.d0<.6*h.d0||q.m-h.m==12&&q.a<.4&&h.a>=q.a+.3&&h.t<q.t-.02));
 // Fantasma abaixo (gravação real do tio, 27/11/2026): a IA às vezes "ouve" uma nota uma ou duas oitavas abaixo da que
 // foi tocada, começando junto e bem mais fraca (D5 0,74 → D4 0,40; A4 → A3 0,25–0,44). No teclado ela caía na clave de fá.
 // No baixo é o contrário: a nota tocada é a de baixo, e o microfone do celular quase não pega a fundamental (E1 = 41 Hz);
 // o 2º harmônico chega mais forte que ela. Então no baixo não há "fantasma abaixo".
 const sub=q=>st.ins!='baixo'&&ns.some(h=>h!==q&&[12,24].includes(h.m-q.m)&&Math.abs(h.t-q.t)<.08&&h.a>=q.a+.15);
 // Fantasma acima (gravação real do tio, 28/11/2026, piano pela caixa de som no microfone do celular): o 2º/3º harmônico
 // do baixo da mão esquerda vira nota na clave de sol, DURANDO O MESMO TANTO que o baixo (C3 0,64–0,74 → C4 0,37–0,48 em
 // quase todo compasso). Fraca (< 0,5), 0,12 abaixo de uma nota que já soa uma oitava abaixo. Só a oitava: com 12ª e
 // duas oitavas, no mesmo áudio, saía o C5 da melodia (0,44), que entrou junto com C3 (0,59) e F3 (0,69).
 const sup=q=>q.a<.5&&ns.some(h=>h!==q&&q.m-h.m==12&&h.t<=q.t+.08&&h.t+h.d>=q.t+.05&&h.a>=q.a+.12);
 // Órgão (tio, 29/11/2026: "o órgão tem mesmo um som dobrado"): as drawbars somam tubos de 4' (oitava), 2⅔' (12ª) e 2'
 // (duas oitavas) a cada tecla, e a IA lê esses tubos como notas, quase tão fortes quanto a tecla. Teste com órgão
 // sintetizado: ~1 nota inventada por nota tocada, quase todas +12/+19. Assinatura: começa junto (60 ms), dura 60–120% da
 // nota de baixo e não é mais forte que ela (12ª e duas oitavas: 0,15 mais fraca; o G4 de um acorde em cima do baixo C3
 // ficava só ~0,1 abaixo e saía junto). Só no timbre Órgão (no piano, oitava tocada junto é comum e fica).
 const tubo=q=>st.ins=='orgao'&&ns.some(h=>h!==q&&[12,19,24].includes(q.m-h.m)&&Math.abs(h.t-q.t)<.06&&q.d0>=.6*h.d0&&q.d0<=1.2*h.d0&&q.a<=h.a+(q.m-h.m==12?.05:-.15));
 // Baixo e Voz (05–06/12/2026): uma nota por vez. Nota uma oitava/12ª/duas oitavas acima de outra que soa junto é harmônico dela,
 // a não ser que tenha começado depois e mais forte (oitava tocada de propósito enquanto a anterior ainda soa).
 const harmB=q=>(st.ins=='baixo'||st.ins=='voz')&&ns.some(h=>h!==q&&[12,19,24,28,31].includes(q.m-h.m)&&h.t<=q.t+.08&&h.t+h.d>=q.t+.05&&(Math.abs(h.t-q.t)<.08||q.a<=h.a));
 // Voz (06/12/2026, gravação real): uma nota fraca muito longe de onde a pessoa canta (mais de 14 semitons da mediana) é
 // ruído ou harmônico solto: no teste saiu um G5 isolado numa voz que cantava em volta do A#3.
 const fortes=ns.filter(q=>q.a>=.55).map(q=>q.m).sort((a,b)=>a-b),med=fortes.length?fortes[fortes.length>>1]:0;
 const longe=q=>st.ins=='voz'&&med&&q.a<.6&&Math.abs(q.m-med)>14;
 // Voz: a "escorregada" para chegar na nota (até 2 semitons, menos de 0,2 s, colada numa nota pelo menos 2x mais longa)
 // não é nota: no teste, 59 antes de um 60 e 70 antes de um 69.
 const escorrega=q=>st.ins=='voz'&&q.d<.2&&ns.some(h=>h!==q&&Math.abs(h.m-q.m)<=2&&h.d>=2*q.d&&(Math.abs(h.t-(q.t+q.d))<.08||Math.abs(q.t-(h.t+h.d))<.08));
 return ns.filter(q=>!tubo(q)&&!harmB(q)&&!longe(q)&&!escorrega(q)).filter(q=>q.a>=.55||!harm(q)&&!sub(q)&&!sup(q)&&(q.a>=.5||ns.some(g=>g!==q&&g.a>=.6&&Math.abs(g.t-q.t)<.08&&q.d>=.5*g.d)))}

export function notasIA(bars,beatPos,b0,ok){
 const I=prof(),grand=I.clef=='grand',fq=t=>t*FPS-ATQ;
 // Cada pauta (mão direita/esquerda no teclado) tem o próprio ritmo; notas que começam juntas viram acorde.
 const P=[[],[]];ok.forEach(q=>{const s=Math.round(beatPos(fq(q.t))*2)/2-b0;if(s<0)return;P[grand&&q.m+I.tr<60?1:0].push({s,e:beatPos(fq(q.t+q.d))-b0,m:q.m})});
 P.forEach((arr,sf)=>{const G=new Map();arr.forEach(q=>{if(!G.has(q.s))G.set(q.s,[]);G.get(q.s).push(q)});
  const ks=[...G.keys()].sort((a,b)=>a-b);
  ks.forEach((s,i)=>{const bi=Math.floor(s/st.bpb);if(!bars[bi])return;const g=G.get(s),pos=s-bi*st.bpb,nx=i+1<ks.length?ks[i+1]:Infinity;
   const d=fig(Math.min(Math.round(Math.max(...g.map(q=>q.e))*2)/2-s,nx-s,st.bpb-pos));
   const ms=[...new Set(g.map(q=>q.m))].sort((a,b)=>a-b);bars[bi].notes.push({pos,dur:d,m:ms[ms.length-1],ms,sf})})});
 bars.forEach(b=>b.notes.sort((a,c)=>a.pos-c.pos))}
