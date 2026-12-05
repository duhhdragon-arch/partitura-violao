// Novidades (05/12/2026, ideia do autor): a cada atualização, um mini tutorial do que mudou, um passo por melhoria, com
// um desenho, como fazer e "Mostrar onde fica". Aparece uma vez por versão (localStorage 'partitura.novidades' = NOV.id);
// "Pular" também conta como visto. Quem nunca usou o app não vê (para ele nada é novidade). Rever: botão na aba Sobre.
// Para a próxima atualização: trocar NOV.id e os passos. Desenhos: SVG fixo daqui (nada vindo de fora).
import {$} from './dom.js';
import {aba} from './app.js';

const ic=p=>`<svg viewBox="0 0 120 72" aria-hidden="true">${p}</svg>`;
export const NOV={id:'2026-12-05e',passos:[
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
// Versão anterior (05/12/2026, guardada aqui como exemplo para as próximas)
export const NOV_0={id:'2026-12-05',passos:[
 {t:'Volume de cada camada',d:'No looper, cada camada ganhou um fader, como numa mesa de som. Arraste para cima ou para baixo (até 150%). Tocar no número da camada continua silenciando. A exportação sai com esses volumes.',
  img:ic('<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M30 10v52M60 10v52M90 10v52" opacity=".35"/></g><g fill="var(--acc)"><circle cx="30" cy="24" r="7"/><circle cx="60" cy="44" r="7"/><circle cx="90" cy="16" r="7"/></g>'),
  ir:'Abrir o looper',fn:()=>{aba('treino');$('lpBtn').click()}},
 {t:'O loop não se perde mais',d:'O último loop fica guardado no aparelho e volta sozinho quando você abre o looper, mesmo depois de fechar o app. Para guardar vários, toque em “Projetos” e dê um nome.',
  img:ic('<path d="M14 18a6 6 0 0 1 6-6h22l8 8h50a6 6 0 0 1 6 6v30a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M44 42a16 16 0 1 0 6-12" fill="none" stroke="var(--acc)" stroke-width="4" stroke-linecap="round"/><path d="M48 22l2 9-9 1" fill="none" stroke="var(--acc)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
  ir:'Abrir o looper',fn:()=>{aba('treino');$('lpBtn').click()}},
 {t:'Corrigir uma nota da Melodia',d:'Na Partitura, com “Melodia” ligada, toque na nota que saiu errada: suba ou desça ½ tom ou uma oitava, ouça e toque em Aplicar. Também dá para apagar. As corrigidas ficam coloridas e ficam guardadas com a gravação.',
  img:ic('<g stroke="currentColor" stroke-width="2" opacity=".45"><path d="M6 20h108M6 30h108M6 40h108M6 50h108M6 60h108"/></g><ellipse cx="40" cy="45" rx="8" ry="5.5" transform="rotate(-20 40 45)" fill="currentColor"/><path d="M47.5 44V14" stroke="currentColor" stroke-width="2.5"/><ellipse cx="80" cy="30" rx="8" ry="5.5" transform="rotate(-20 80 30)" fill="var(--acc)"/><path d="M87.5 29V0" stroke="var(--acc)" stroke-width="2.5"/><path d="M62 52l10-12m0 0h-8m8 0v8" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  ir:'Mostrar na Partitura',fn:()=>{aba('folha');$('mM').click();const s=document.querySelector('#pFolha .sheet');s&&s.scrollIntoView({block:'start'})}}]};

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
