// Teoria: nomes das notas, moldes de acorde, tom pelas notas (Krumhansl-Kessler) e nome do acorde na escrita.
import {st} from './estado.js';

// Tom pelas notas (perfis de Krumhansl-Kessler), usado quando a música é quase toda solo e não há acordes para contar
export const KK=[[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17]];

export function tomNotas(ok){const h=new Float32Array(12);for(const q of ok)h[q.m%12]+=q.d*q.a;let best=-2,key=null;
 const cor=(a,b)=>{const ma=a.reduce((s,v)=>s+v)/12,mb=b.reduce((s,v)=>s+v)/12;let s=0,sa=0,sb=0;for(let i=0;i<12;i++){s+=(a[i]-ma)*(b[i]-mb);sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2}return s/Math.sqrt(sa*sb||1)};
 // Nota fora da escala do tom desconta (a melodia do tio em Lá maior tinha Ré natural e o perfil sozinho deu Mi maior)
 const tot=h.reduce((s,v)=>s+v)||1,ESC=[[0,2,4,5,7,9,11],[0,2,3,5,7,8,10,11]];
 for(let r=0;r<12;r++)for(let mi=0;mi<2;mi++){let fora=0;for(let i=0;i<12;i++)if(!ESC[mi].includes((i-r+12)%12))fora+=h[i];
  const c=cor(h,KK[mi].map((_,i)=>KK[mi][(i-r+12)%12]))-2*fora/tot;if(c>best){best=c;key={r,mi:!!mi}}}return key}

export const SH=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],FL=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];

export const Q=[{s:'',iv:[0,4,7],b:0},{s:'m',iv:[0,3,7],b:0},{s:'7',iv:[0,4,7,10],b:-.04},{s:'m7',iv:[0,3,7,10],b:-.04}];

export const TPL=[];Q.forEach((q,qi)=>{for(let r=0;r<12;r++){const v=new Float32Array(12);q.iv.forEach((i,j)=>[0,0,7,0,4].forEach((o,hh)=>v[(r+i+o)%12]+=(j==0?1:.85)*.6**hh));let n=Math.hypot(...v);TPL.push({r,qi,v:v.map(x=>x/n),b:q.b})}});

export const flatKey=k=>{const r=(k.r+st.tr+120)%12;return k.mi?[2,7,0,5,10,3].includes(r):[5,10,3,8,1,6].includes(r)};

export const nm=(r,fl)=>(fl?FL:SH)[(r+st.tr+120)%12];

export const chName=(t,fl)=>t?nm(t.r,fl)+Q[t.qi].s:'—';

// Tom para a voz de quem canta (14/12/2026, ideia 15). mel = [grave, agudo] da melodia no tom original (MIDI, como soa);
// voz = [grave, agudo] confortável de quem canta. Tenta as transposições de −6 a +6 (e a melodia uma oitava acima ou abaixo,
// como homem cantando música escrita para voz de mulher) e fica com a de menor custo: semitom fora da voz pesa muito (10),
// longe do meio da voz pesa pouco (0,15 por semitom), e mudar o tom ou a oitava custa um pouquinho (0,3 por semitom, 0,5 a
// oitava), para não sugerir troca à toa. Devolve {k (a transposição), oit (−12, 0, 12), lo, hi (a melodia já na voz), fora}.
export function tomVoz(mel,voz){let best=null;const mv=(voz[0]+voz[1])/2,mm=(mel[0]+mel[1])/2;
 for(const oit of[0,-12,12])for(let k=-6;k<=6;k++){const s=k+oit,lo=mel[0]+s,hi=mel[1]+s,fora=Math.max(0,voz[0]-lo)+Math.max(0,hi-voz[1]);
  const c=fora*10+Math.abs(mm+s-mv)*.15+Math.abs(k)*.3+(oit?.5:0);if(!best||c<best.c-1e-9)best={c,k,oit,lo,hi,fora}}
 return best}
