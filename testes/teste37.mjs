// Tablatura e braço (núcleo, Node). Toda nota no lugar certo, uma por corda, mão que alcança; escolha da pessoa respeitada;
// exercícios do treino sempre dentro das 5 casas. Uso: node testes/teste37.mjs
import {CORDAS,tabDe,bracoJanela,bracoOitava,naCorda} from '../js/braco.js';
let ruim=0;const ok=(n,c,x='')=>{if(!c)ruim++;console.log(c?'ok   ':'FALHA',n,c?'':x)};
const casas=t=>{const r=[-1,-1,-1,-1,-1,-1];t.forEach(x=>{r[x.c]=x.f});return r.join(' ')},linha=ms=>tabDe(ms.map(m=>({ms:[m]}))).map(t=>t.map(x=>(6-x.c)+':'+x.f).join()).join(' ');
const vale=(ev,T)=>T.every((t,i)=>new Set(t.map(x=>x.c)).size==t.length&&t.every(x=>CORDAS[x.c]+x.f==x.m&&ev[i].ms.includes(x.m))&&(()=>{const p=t.filter(x=>x.f).map(x=>x.f);return!p.length||Math.max(...p)-Math.min(...p)<=4})());
// Acordes abertos: as posições de sempre
for(const[n,ms,q]of[['C',[48,52,55,60,64],'-1 3 2 0 1 0'],['Am',[45,52,57,60,64],'-1 0 2 2 1 0'],['F',[41,48,53,57,60,65],'1 3 3 2 1 1'],['G',[43,47,50,55,59,67],'3 2 0 0 0 3'],['Em',[40,47,52,55,59,64],'0 2 2 0 0 0'],['D',[50,57,62,66],'-1 -1 0 2 3 2']]){const r=casas(tabDe([{ms}])[0]);ok(n,r==q,r)}
{const r=linha([48,50,52,53,55,57,59,60,62,64]);ok('escala de Dó na 1ª posição',r=='5:3 4:0 4:2 4:3 3:0 3:2 2:0 2:1 2:3 1:0',r)}
{const T=tabDe([72,74,76,77,76,74,72].map(m=>({ms:[m]}))),p=T.flat().map(x=>x.f);ok('melodia aguda sem pular de casa',Math.max(...p)-Math.min(...p)<=5,p.join())}
{const A=[[48,52,55],[52,55,60,64],[45,52,57],[41,48,53]],ev=[...A,[57,72,76],...A].map(ms=>({ms})),T=tabDe(ev),p=T.filter((_,i)=>i!=4).flat().map(x=>x.f);ok('uma nota aguda solta não leva a música para cima',Math.max(...p)<=3&&vale(ev,T),T.map(t=>t.map(x=>x.f).join('-')).join('  '))}
// Escolha da pessoa: Mi agudo na 2ª corda, casa 5; as vizinhas acompanham
{const ev=[{ms:[62]},{ms:[64],cd:{64:4}},{ms:[65]}],T=tabDe(ev);ok('corda escolhida',T[1][0].c==4&&T[1][0].f==5&&vale(ev,T),JSON.stringify(T))}
ok('corda impossível é ignorada',tabDe([{ms:[41],cd:{41:5}}])[0][0].f==1);
ok('abaixo do Mi grave fica de fora',tabDe([{ms:[39]}])[0].length==0&&tabDe([{ms:[30,64]}])[0].length==1);
ok('vazio',tabDe([]).length==0);
{const t=tabDe([{ms:[40,41,42,43,60,64,67,72]}])[0];ok('não cabe: tira o mínimo e continua tocável',t.length>=2&&vale([{ms:[40,41,42,43,60,64,67,72]}],[t]),JSON.stringify(t))}
// Sorteio: 400 músicas de notas e acordes; sempre tocável; nada some quando é uma nota só
{let s=7;const r=n=>(s=(s*1103515245+12345)%2147483648)%n;let mau=0,some=0;const t0=Date.now();
 for(let k=0;k<400;k++){const ev=Array.from({length:40},()=>({ms:Array.from({length:r(4)?1:1+r(6)},()=>40+r(49))})),T=tabDe(ev);if(!vale(ev,T))mau++;ev.forEach((e,i)=>{if(e.ms.length==1&&T[i].length!=1)some++})}
 ok('400 músicas sorteadas',!mau&&!some,mau+' '+some);console.log('      16000 eventos em',Date.now()-t0,'ms')}
// Treino: todas as faixas que o ouSorteia pode dar (43 a 80, salto de até 19) cabem em 5 casas depois do bracoOitava
{let mau=0;for(let lo=43;lo<=79;lo++)for(let hi=lo+1;hi<=Math.min(80,lo+19);hi++){if(lo<52&&hi>68)continue;const a=bracoOitava([lo,hi]);if(bracoJanela(a)!=0||a.some(m=>!CORDAS.some((_,c)=>{const f=naCorda(m,c);return f>=0&&f<=4})))mau++}ok('treino cabe nas 5 casas',!mau,mau)}
ok('janela sobe quando precisa',bracoJanela([60,72])>0);
console.log(ruim?'COM FALHA':'TUDO OK');process.exit(ruim?1:0);
