// Novidades (05/12/2026, ideia do autor): a cada atualização, um mini tutorial do que mudou, um passo por melhoria, com
// um desenho, como fazer e "Mostrar onde fica". Aparece uma vez por versão (localStorage 'partitura.novidades' = NOV.id);
// "Pular" também conta como visto. Quem nunca usou o app não vê (para ele nada é novidade). Rever: botão na aba Sobre.
// Para a próxima atualização: trocar NOV.id e os passos. Desenhos: SVG fixo daqui (nada vindo de fora).
import {$} from './dom.js';
import {aba} from './app.js';

const ic=p=>`<svg viewBox="0 0 120 72" aria-hidden="true">${p}</svg>`;
export const NOV={id:'2026-12-05f',passos:[
 {t:'Teclado no automático',d:'No Teclado, o timbre agora começa em “Automático”: o app ouve a gravação e descobre sozinho se o som é de ataque (piano) ou sustentado (órgão, cordas, pad). Não precisa escolher nada. Se quiser, os timbres continuam lá para escolher na mão.',
  img:ic('<rect x="10" y="20" width="100" height="40" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M26 20v24M42 20v24M58 20v24M74 20v24M90 20v24" stroke="currentColor" stroke-width="3"/><path d="M60 4l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="var(--acc)"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('folha');$('iT').click();const t=$('tim');t&&t.scrollIntoView({block:'center'})}},
 {t:'Agora dá para cantar',d:'Novo instrumento “Voz”: toque em Voz, grave cantando (uma nota por vez) e a melodia sai escrita na pauta. Voz grave aparece na clave de sol com um 8 embaixo, que quer dizer “soa uma oitava abaixo”, como se escreve para tenor.',
  img:ic('<path d="M40 14a12 12 0 0 1 24 0v18a12 12 0 0 1-24 0z" fill="none" stroke="var(--acc)" stroke-width="3"/><path d="M32 30a20 20 0 0 0 40 0M52 50v14M42 64h20" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round"/><ellipse cx="92" cy="50" rx="7" ry="5" transform="rotate(-20 92 50)" fill="currentColor"/><path d="M98.5 49V20l10 6" fill="none" stroke="currentColor" stroke-width="2.5"/>'),
  ir:'Escolher Voz',fn:()=>{aba('folha');$('iVz').click();window.scrollTo({top:0})}}]};
// Versão anterior (05/12/2026, guardada aqui como exemplo para as próximas)
export const NOV_0={id:'2026-12-05e',passos:[
 {t:'Abas novas: Partitura e Estúdio',d:'Gravar e Folha viraram uma aba só, “Partitura”: grave em cima e a partitura aparece logo embaixo. “Treino” agora se chama “Estúdio”: lá ficam o looper (loop ou contínua), o metrônomo e o afinador.',
  img:ic('<rect x="8" y="14" width="48" height="44" rx="8" fill="none" stroke="var(--acc)" stroke-width="3"/><path d="M22 46V26l16-4v20" fill="none" stroke="var(--acc)" stroke-width="3"/><rect x="64" y="14" width="48" height="44" rx="8" fill="none" stroke="currentColor" stroke-width="3"/><path d="M76 28h24M76 38h24M76 48h16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'),
  ir:'Abrir o Estúdio',fn:()=>aba('treino')},
 {t:'Gravação contínua, com camadas',d:'No looper, escolha “Contínua” em Modo: a gravação vai até você tocar em Parar (até 5 minutos), sem repetir. Depois, “Gravar camada” toca do começo e você grava por cima, quantas camadas quiser. Faders, apagar camada, projetos e exportar funcionam igual.',
  img:ic('<g stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".4"><path d="M10 22h100M10 38h100M10 54h100"/></g><path d="M10 22h86M10 38h70" stroke="var(--acc)" stroke-width="7" stroke-linecap="round"/><circle cx="104" cy="54" r="6" fill="#d92b1e"/>'),
  ir:'Abrir o looper',fn:()=>{aba('treino');$('lpBtn').click()}},
 {t:'Metrônomo no Estúdio',d:'Agora o metrônomo também fica no Estúdio: − e + mudam o andamento, “Bater ritmo” descobre o tempo batendo no botão e “Tocar” liga o clique. É o mesmo andamento da gravação e do looper: não precisa mais voltar na primeira aba.',
  img:ic('<path d="M44 66h32L68 8H52z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M60 50l16-30" stroke="var(--acc)" stroke-width="4" stroke-linecap="round"/><circle cx="76" cy="20" r="5" fill="var(--acc)"/><path d="M50 50h20" stroke="currentColor" stroke-width="3"/>'),
  ir:'Mostrar no Estúdio',fn:()=>{aba('treino');document.getElementById('tOuv').focus()}},
 {t:'Apagar qualquer camada',d:'No looper, embaixo de cada fader agora tem um ✕. Ele apaga só aquela camada, mesmo que não seja a última, e as outras continuam no tempo. O app pergunta antes de apagar.',
  img:ic('<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M24 8v40M60 8v40M96 8v40" opacity=".35"/></g><g fill="currentColor"><circle cx="24" cy="20" r="6"/><circle cx="96" cy="30" r="6"/></g><circle cx="60" cy="26" r="6" fill="currentColor" opacity=".35"/><path d="M52 56l16 12m0-12-16 12" stroke="var(--acc)" stroke-width="4" stroke-linecap="round"/>'),
  ir:'Abrir o looper',fn:()=>{aba('treino');$('lpBtn').click()}}]};

const CH='partitura.novidades',lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
// Já usava o app? (lido antes da inicialização do app.js, que grava o instrumento escolhido)
const veterano=['partitura.ins','partitura.mode','partitura.lat'].some(k=>lsGet(k)!==null);
let i=0;
const visto=()=>lsSet(CH,NOV.id);
function mostra(){const p=NOV.passos[i],n=NOV.passos.length;
 $('nvC').textContent=`${i+1} de ${n}`;$('nvT').textContent=p.t;$('nvD').textContent=p.d;$('nvI').innerHTML=p.img; // SVG fixo deste arquivo
 $('nvIr').textContent=p.ir;$('nvAnt').hidden=i==0;$('nvProx').textContent=i==n-1?'Entendi':'Próximo';
 $('nvPts').innerHTML=NOV.passos.map((_,j)=>`<i class="${j==i?'on':''}"></i>`).join('')}
export function abreNovidades(){i=0;mostra();if(!$('nv').open)$('nv').showModal()}
$('nvPular').addEventListener('click',()=>{visto();$('nv').close()});
$('nvAnt').addEventListener('click',()=>{if(i>0){i--;mostra()}});
$('nvProx').addEventListener('click',()=>{if(i<NOV.passos.length-1){i++;mostra()}else{visto();$('nv').close()}});
$('nvIr').addEventListener('click',()=>{const f=NOV.passos[i].fn;visto();$('nv').close();setTimeout(f,50)});
$('nv').addEventListener('close',visto); // Esc ou voltar do Android também contam como visto
$('nvBtn').addEventListener('click',abreNovidades);
// Primeira abertura depois da atualização: espera o app montar e não atrapalha se já houver uma janela aberta
if(lsGet(CH)!==NOV.id){if(!veterano)visto();
 else if(typeof window!='undefined'&&!document.documentElement.classList.contains('moldura'))setTimeout(()=>{if(lsGet(CH)!==NOV.id&&!document.querySelector('dialog[open]'))abreNovidades()},1200)}
