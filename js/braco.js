// Braço do violão e da guitarra (25/12/2026; pedido de quem aprende os dois: "no treino aparece o teclado" e "não tem
// tablatura"). Núcleo, sem tela: onde cada nota fica no braço e a escolha de corda e casa da tablatura.
// Cordas por índice 0 a 5 = da 6ª (Mi grave) à 1ª (Mi agudo), afinação padrão. Alturas em MIDI, como SOAM.
export const CORDAS=[40,45,50,55,59,64],CASA_MAX=24;
export const naCorda=(m,c)=>{const f=m-CORDAS[c];return f>=0&&f<=CASA_MAX?f:-1};
// ---- Tablatura. A mesma nota existe em vários lugares do braço, e pelo som não dá para saber onde a pessoa tocou: a conta
// procura o caminho em que a mão anda menos (programação dinâmica). Estado = uma casa para cada nota + a posição da mão p
// (dedo 1 na casa p; os dedos cobrem p a p+3, com esforço p+4). Corda solta não prende a mão.
const MAX_EST=70;
// Jeitos de tocar as notas ms juntas: [{fs:[{m,c,f}], p, k: custo parado}]. fx = {altura: corda} escolhida pela pessoa.
function jeitos(ms,fx){const L=[];
 const vai=(i,us,fs)=>{if(i==ms.length){const pr=fs.filter(x=>x.f>0).map(x=>x.f),lo=pr.length?Math.min(...pr):0,hi=pr.length?Math.max(...pr):0;
   if(hi-lo>4)return;const n=pr.length,dedos=n-(n>4?pr.filter(f=>f==lo).length-1:0);if(dedos>4)return; // mais de 4 notas presas: só com pestana
   for(let p=Math.max(1,hi-4);p<=(n?lo:15);p++)L.push({fs:[...fs],p,k:p*.4+(hi>p+3?1.5:0)+(n>4?.5:0)+Math.max(0,hi-15)*.5+fs.reduce((s,x)=>s+x.f*.01,0)});return}
  const m=ms[i],so=fx&&Number.isInteger(fx[m])&&naCorda(m,fx[m])>=0?fx[m]:-1;
  for(let c=0;c<6;c++){if(us>>c&1||(so>=0&&c!=so))continue;const f=naCorda(m,c);if(f<0)continue;if(f>0&&fs.some(x=>x.f>0&&Math.abs(x.f-f)>4))continue;
   fs.push({m,c,f});vai(i+1,us|1<<c,fs);fs.pop()}};
 vai(0,0,[]);return L.sort((a,b)=>a.k-b.k).slice(0,MAX_EST)}
// Notas que não cabem juntas (arquivo de piano, nota abaixo do Mi grave): sai o mínimo, primeiro as do meio; ficam a mais
// grave e a mais aguda, que são o baixo e a melodia.
function cabe(ms0,fx){let ms=[...new Set(ms0)].filter(m=>CORDAS.some((_,c)=>naCorda(m,c)>=0)).sort((a,b)=>a-b);
 while(ms.length>6)ms.splice(ms.length>>1,1);
 while(ms.length){let L=jeitos(ms,fx);if(!L.length&&fx)L=jeitos(ms,null);if(L.length)return L;
  const me=(ms.length-1)/2,O=ms.map((_,i)=>i).sort((a,b)=>Math.abs(a-me)-Math.abs(b-me));
  for(const i of O){const L=jeitos(ms.filter((_,j)=>j!=i),fx);if(L.length)return L}
  ms.splice(O[0],1)}
 return null}
// Andar com a mão: perto custa por casa; salto grande custa pouco mais que um médio, senão uma única nota aguda (ou
// inventada pela IA) prendia a música inteira lá em cima no braço (aconteceu com a demo do violão lida pela IA: casas 8 a 17)
const anda=d=>d?.6+Math.min(d,3)+Math.max(0,d-3)*.25:0;
// ev: [{ms:[alturas], cd?:{altura: corda}}] na ordem da música → um [{m,c,f}] por item (vazio = nada cabe no braço)
export function tabDe(ev){const E=ev.map(e=>cabe(e.ms,e.cd)),vol=[];let ant=null;
 E.forEach((L,i)=>{if(!L){vol.push(null);return}
  const meio=s=>s.fs.reduce((a,x)=>a+x.c,0)/s.fs.length;
  const at=L.map(s=>{const mc=meio(s);let b=0,q=-1;if(ant){b=1e9;ant.forEach((a,j)=>{const d=Math.abs(s.p-a.s.p),v=a.t+anda(d)+.12*Math.abs(mc-a.mc);if(v<b){b=v;q=j}})}return{s,mc,t:b+s.k,q}});
  vol.push(at);ant=at});
 const out=ev.map(()=>[]);let j=-1;
 for(let i=vol.length-1;i>=0;i--){const at=vol[i];if(!at)continue;if(j<0)j=at.reduce((b,a,k)=>a.t<at[b].t?k:b,0);out[i]=at[j].s.fs;j=at[j].q}
 return out}
// ---- Braço do treino: 5 casas por vez. ini 0 = cordas soltas + casas 1 a 4; todas as notas de Mi2 (40) a Sol♯4 (68) cabem aí.
export const BR_N=5;
export function bracoJanela(ms){for(let w=0;w<=12;w++){if(ms.every(m=>CORDAS.some(s=>m-s>=w&&m-s<w+BR_N)))return w}return 0}
// Exercício no braço: se passa do Sol♯4 e cabe uma oitava abaixo, desce (o violão soa mais grave que o meio do piano)
export const bracoOitava=ms=>Math.max(...ms)>68&&Math.min(...ms)>=52?ms.map(m=>m-12):ms;
