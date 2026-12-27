// Junta tudo: quadros → batidas → acordes (Viterbi) → tom → compassos → notas. Não desenha: quem chama faz o render().
import {FPS,PRE,ATQ,IA_W,IA_MEL,SOLO_F,st,prof,BPS} from './estado.js';
import {tomNotas,TPL,Q} from './harmonia.js';
import {beatsOf,exatas} from './ritmo.js';
import {limpaIA,notasIA} from './melodia.js';

export function analise(){
 const F=st.F,{beats,per,bpm,one}=beatsOf(F),n=F.nF;
 let mx=0,mb=0;for(const v of F.rms)mx=Math.max(mx,v);for(const v of F.band)mb=Math.max(mb,v);const thr=mx*.06,thrB=mb*.04;
 const em=[],sil=[];
 // Timbres lentos (wC ≥ 1): o acorde novo demora a crescer, então ignora os primeiros 40% de cada batida
 const skip=prof().wC>=1?.4:0,ia=st.BP?st.BP.filter(n=>n.a>=.3&&(n.x||n.d>=.1)):null,ok=st.BP?limpaIA():null;
 // Tempo com acompanhamento: em pelo menos SOLO_F dele (amostra a cada 20 ms) soam duas notas diferentes que foram tocadas
 // juntas (ataques a menos de 60 ms), ou um baixo (abaixo de C4; no violão, de E3) com outra nota uma quinta ou mais acima.
 // Só "soar junto" não basta: na melodia com pedal (ou corda soando) a nota anterior ainda soa quando a próxima entra.
 const BX=prof().clef=='g8'?52:60,par=(p,q)=>p.m%12!=q.m%12&&(Math.abs(p.t-q.t)<.06||Math.min(p.m,q.m)<BX&&Math.abs(p.m-q.m)>=7);
 // Notas exatas: staccato conta como 60% do tempo, e arpejo da mão esquerda (uma nota por vez, aos saltos) é acompanhamento.
 // Escala no grave não é: anda de 1 ou 2 semitons.
 const exata=exatas(),arpejo=(a,b)=>{const L=ok.filter(q=>q.m<BX+8&&q.t>=a-.03&&q.t<b-.03);let sa=0;for(let i=1;i<L.length;i++)if(Math.abs(L[i].m-L[i-1].m)>=3)sa++;
  return L.some(q=>q.m<BX)&&new Set(L.map(q=>q.m%12)).size>=3&&sa>=2&&sa>=.6*(L.length-1)};
 const acc=beats.map((b,i)=>{if(!ok)return true;const t0=(b+ATQ)/FPS,t1=((i+1<beats.length?beats[i+1]:b+per)+ATQ)/FPS;let k=0,c=0;
  // Tempo em que a IA quase não ouviu nota (pad abrindo devagar, por exemplo) não é julgado: fica o acorde do áudio
  let sn=0;for(let t=t0;t<t1;t+=.02){c++;const S=ok.filter(q=>q.t<=t&&t<q.t+(q.x?Math.max(q.d,.6*(t1-t0)):q.d));if(S.length)sn++;if(S.some((p,j)=>S.some((q,l)=>l>j&&par(p,q))))k++}return sn<SOLO_F*c||k>=SOLO_F*c||exata&&arpejo(t0-(t1-t0),t1+(t1-t0))});
 // Notas exatas (MIDI, 27/12/2026): o acorde sai só das teclas, sem o áudio. O som do acorde anterior ainda morrendo entrava
 // no tempo seguinte, e um G com o si em staccato virava Gm. Cada tecla entra com os seus harmônicos (os mesmos pesos dos
 // modelos TPL) e conta por pelo menos EX_MIN s (staccato também é do acorde). Sem nota grave no tempo, todas pesam igual.
 const EX_MIN=.3;
 const cromaExato=(t0,t1)=>{const L=[];let lo=0;for(const q of ia){const o=Math.min(t1,q.t+Math.max(q.d,EX_MIN))-Math.max(t0,q.t);if(o>.05){L.push([q.m,o]);if(q.m<60)lo=1}}
  if(!L.length)return null;const c=new Float32Array(12);for(const[m,o]of L)[0,0,7,0,4].forEach((h,k)=>{c[(m+h)%12]+=o*(lo&&m>=60?IA_MEL:1)*.6**k});const mx=Math.max(...c);return c.map(v=>v/mx)};
 beats.forEach((b,i)=>{const e=Math.min(n,i+1<beats.length?beats[i+1]:b+per);const c=new Float32Array(12);let r=0;const f0=b+Math.floor((e-b)*skip);let rb=0;for(let f=f0;f<e;f++){for(let k=0;k<12;k++)c[k]+=F.chroma[f][k];r+=F.rms[f];rb+=F.band[f]}r/=Math.max(1,e-f0);rb/=Math.max(1,e-f0);
  // Silêncio: pouca energia no total ou na faixa dos acordes (o clique agudo do metrônomo sozinho conta como silêncio)
  let q=r<thr||rb<thrB;let m=Math.max(...c)||1;let cn=c.map(v=>v/m);
  // Com as notas da IA (Melodia já aberta): mistura um chroma feito das notas tocadas, com a mão esquerda (abaixo do C4)
  // pesando mais que a melodia. No áudio, a nota da melodia pesa igual ao acompanhamento (tio, 28/11/2026: F com Ré
  // na melodia virava Dm7, Bb com Mi na melodia virava "Am Gm").
  // Só quando há nota grave no tempo: com só a melodia (sem acompanhamento) as notas da IA não dizem qual é o acorde.
  if(ia){const t0=(f0+ATQ)/FPS,t1=(e+ATQ)/FPS,ci=new Float32Array(12);let lo=0;for(const n of ia){const o=Math.min(t1,n.t+n.d)-Math.max(t0,n.t);if(o>0){ci[n.m%12]+=o/(t1-t0)*n.a*(n.m<60?1:IA_MEL);if(n.m<60)lo=1}}
   const mi=Math.max(...ci);if(lo&&mi>0)cn=cn.map((v,k)=>(1-IA_W)*v+IA_W*ci[k]/mi)}
  if(exata){const ce=cromaExato((b+ATQ)/FPS,(e+ATQ)/FPS);if(ce)cn=ce;q=!ce}
  sil.push(q);
  const nn=Math.hypot(...cn)||1;em.push(TPL.map(t=>{let s=0;for(let k=0;k<12;k++)s+=t.v[k]*cn[k];return s/nn+t.b}).concat([q?1.2:0]))});
 const S=TPL.length+1,P=prof().pen;let sc=em[0]?em[0].slice():[],bk=[];
 for(let i=1;i<em.length;i++){let bi=0;for(let s=1;s<S;s++)if(sc[s]>sc[bi])bi=s;const ns=[],nb=[];for(let s=0;s<S;s++){const sw=sc[bi]-P;if(sc[s]>=sw){ns.push(sc[s]+em[i][s]);nb.push(s)}else{ns.push(sw+em[i][s]);nb.push(bi)}}sc=ns;bk.push(nb)}
 const path=new Array(em.length);if(em.length){let s=0;for(let k=1;k<S;k++)if(sc[k]>sc[s])s=k;for(let i=em.length-1;i>=0;i--){path[i]=s;if(i>0)s=bk[i-1][s]}}
 // fit: o quanto os acordes escolhidos explicam o som (média, nos tempos com som). Serve ao modo Automático.
 let fs=0,fc=0;path.forEach((s,i)=>{if(s<TPL.length){fs+=em[i][s];fc++}});const fit=fc?fs/fc:0;
 const cnt=new Float32Array(TPL.length);path.forEach(s=>{if(s<TPL.length)cnt[s]++});
 const ci=(r,mi)=>{let s=0;for(let q=0;q<Q.length;q++)if(Q[q].mi===mi)s+=cnt[q*12+((r%12)+12)%12];return s};
 let key={r:0,mi:false},kb=-1;for(let r=0;r<12;r++){const dia=ci(r,false)+ci(r+2,true)+ci(r+4,true)+ci(r+5,false)+ci(r+7,false)+ci(r+9,true);
  const mj=dia+.6*ci(r,false)+.2*ci(r+7,false),mn=dia+.6*ci(r+9,true)+ci(r+4,false);
  if(mj>kb){kb=mj;key={r,mi:false}}if(mn>kb){kb=mn;key={r:(r+9)%12,mi:true}}}
 let b0=path.findIndex(s=>s<TPL.length);if(b0<0)b0=0;
 // Com contagem, o tempo 1 é a batida mais perto do fim da contagem (o áudio começa PRE s antes dela), mesmo que ele espere para entrar
 // Com metrônomo o tempo 1 é conhecido (o 1º clique depois da contagem); só com contagem, é a batida mais perto dele
 if(st.grid){if(st.grid.met&&one>=0)b0=one;else{const f0=PRE*FPS-ATQ+(st.grid.lat||0)*FPS;b0=0;for(let i=1;i<beats.length&&i<st.bpb;i++)if(Math.abs(beats[i]-f0)<Math.abs(beats[b0]-f0))b0=i}}
 let last=path.length-1;while(last>b0&&path[last]==TPL.length)last--;
 // Cauda: um compasso final com até meia barra só repetindo o acorde anterior é o som morrendo, não um compasso novo
 // ...a não ser que o leitor de notas da Melodia tenha achado um ataque forte ali (o acorde foi tocado de novo)
 const tocou=(i,j)=>!!st.BP&&st.BP.some(q=>{const f=q.t*FPS-ATQ;return q.a>=.55&&f>=beats[i]-2&&f<(j+1<beats.length?beats[j+1]:beats[beats.length-1]+per)});
 // Notas exatas: a folha vai até a última tecla, mesmo que ela seja um staccato que mal soou
 if(exata&&ok.length){const fu=ok[ok.length-1].t*FPS-ATQ;while(last<path.length-1&&beats[last+1]<=fu+per/4)last++}
 const rem=(last-b0+1)%st.bpb;if(rem>0&&rem<=st.bpb/2&&last-rem>=b0&&path.slice(last-rem+1,last+1).every(s=>s==path[last-rem])&&!tocou(last-rem+1,last))last-=rem;
 const bt=i=>((i<beats.length?beats[i]:beats[beats.length-1]+(i-beats.length+1)*per)+ATQ)/FPS;
 // Tempo de solo não ganha acorde novo: antes do acompanhamento entrar no compasso fica sem nome; depois, o acorde só continua.
 // Compasso inteiro de solo: marca solo (sem nome na pauta; em branco no Copiar cifra, e não "%", que repetiria o anterior).
 // Baixo trocado (C/E, 14/12/2026): só pelas notas da IA já limpas (ok), quando a Melodia já leu. A cada 20 ms, a nota mais
 // grave abaixo de BX; vira "/E" se ela domina o trecho do acorde (55% das leituras), é do acorde, não é a tônica, e a tônica
 // quase não aparece no grave (até 20%). Pelo áudio cru não: a fundamental grave sai fraca (violão, microfone de celular) e a
 // 2ª nota do baixo "ganha" (no teste12, som de violão com perfil de teclado caiu de 120 para 113 compassos certos).
 // No violão só a terça: num acorde batido a 6ª corda solta daria "Am/E" sem ninguém querer.
 const fimB=j=>j<beats.length?beats[j]:beats[beats.length-1]+(j-beats.length+1)*per;
 const baixo=(j0,j1,t)=>{if(!ok)return null;const h=new Float32Array(12),a=(fimB(j0)+ATQ)/FPS,b=(fimB(j1)+ATQ)/FPS;let tot=0,lidos=0;
  for(let x=a;x<b;x+=.02){tot++;let m=999;for(const q of ok)if(q.t<=x&&x<q.t+q.d&&q.m<m)m=q.m;if(m<BX){h[m%12]++;lidos++}}
  if(lidos<4||lidos<.4*tot)return null;let p=0;for(let k=1;k<12;k++)if(h[k]>h[p])p=k;const rel=(p-t.r+12)%12;
  if(!rel||!Q[t.qi].iv.includes(rel)||h[p]<.55*lidos||h[t.r]>.2*lidos)return null;
  if(prof().clef=='g8'&&rel!=3&&rel!=4)return null;return p};
 // Notas exatas: a sétima foi mesmo apertada? Vale se ela soa em metade do trecho do acorde e foi tocada junto com outra tecla
 // (nota de passagem da melodia sozinha não vira G7). Pelo som isso é incerto, por isso o modelo prefere a tríade.
 const setima=(j0,j1,t)=>{if(!exata||t.qi>1)return t;const a=(fimB(j0)+ATQ)/FPS,b=(fimB(j1)+ATQ)/FPS;let s=0;
  for(const q of ok)if(q.m%12==(t.r+10)%12&&ok.some(p=>p.m%12!=q.m%12&&Math.abs(p.t-q.t)<.06))s+=Math.max(0,Math.min(b,q.t+Math.max(q.d,EX_MIN))-Math.max(a,q.t));
  return s>=.5*(b-a)?TPL[(t.qi+2)*12+t.r]:t};
 let nSom=0,nSolo=0;
 const bars=[];for(let i=b0;i<=last;i+=st.bpb){const ch=[];let pv=-1,so=0;for(let k=0;k<st.bpb;k++){const s=path[i+k];if(s===undefined)break;
  if(s<TPL.length){nSom++;if(!acc[i+k]){nSolo++;so++;continue}if(s!==pv)ch.push({pos:k,t:TPL[s]})}else if(k==0)ch.push({pos:0,t:null});pv=s}
  if(so&&ch.every(c=>!c.t))ch.splice(0,9,{pos:0,t:null,solo:true});
  ch.forEach((c,j)=>{if(!c.t)return;const k1=j+1<ch.length?ch[j+1].pos:st.bpb,c0=c.t=setima(i+c.pos,i+k1,c.t),bx=baixo(i+c.pos,i+k1,c0);if(bx!=null)c.t={r:c.t.r,qi:c.t.qi,v:c.t.v,b:c.t.b,bx}});
  bars.push({t0:bt(i),t1:bt(i+st.bpb),ch,notes:[]})}
 if(ok&&ok.length>=4&&nSolo>nSom/2)key=tomNotas(ok)||key;
 const beatPos=f=>{let lo=0,hi=beats.length-1;if(f<=beats[0])return(f-beats[0])/per;if(f>=beats[hi])return hi+(f-beats[hi])/per;while(hi-lo>1){const m=(lo+hi)>>1;if(beats[m]<=f)lo=m;else hi=m}return lo+(f-beats[lo])/(beats[hi]-beats[lo])};
 if(st.BP)notasIA(bars,beatPos,b0,ok);else if(BPS.fail){
 const fx=F.flux,on=[];for(let i=1;i<n-1;i++){let m=0,c=0;for(let j=Math.max(0,i-20);j<=Math.min(n-1,i+20);j++){m+=fx[j];c++}if(fx[i]>1.6*m/c&&fx[i]>=fx[i-1]&&fx[i]>=fx[i+1]&&F.rms[i+1]>thr&&(!on.length||i-on[on.length-1]>4))on.push(i)}
 on.push(n);for(let k=0;k+1<on.length;k++){const a=on[k];let e=on[k+1];const h={};let v=0;for(let f=a+2;f<e;f++){if(F.rms[f]<thr){e=f;break}if(F.pitch[f]>0){h[F.pitch[f]]=(h[F.pitch[f]]||0)+1;v++}}
  if(v<3)continue;let m=-1,bc=0;for(const q in h)if(h[q]>bc){bc=h[q];m=+q}if(bc<v*.4)continue;
  const s=Math.round(beatPos(a)*2)/2-b0,d=Math.max(.5,Math.round((beatPos(e)-beatPos(a))*2)/2),bi=Math.floor(s/st.bpb);
  if(bars[bi]){const pos=s-bi*st.bpb,nt=bars[bi].notes;if(!nt.length||nt[nt.length-1].pos!=pos)nt.push({pos,dur:Math.min(d,st.bpb-pos),m})}}}
 st.A={bars,bpm,key,fit};st.edits=0}
