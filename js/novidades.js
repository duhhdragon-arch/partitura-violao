// Novidades (05/12/2026, ideia do autor): a cada atualização, um mini tutorial do que mudou, um passo por melhoria, com
// um desenho, como fazer e "Mostrar onde fica". Aparece uma vez por versão (localStorage 'partitura.novidades' = NOV.id);
// "Pular" também conta como visto. Quem nunca usou o app não vê (para ele nada é novidade). Rever: botão na aba Sobre.
// Para a próxima atualização: trocar NOV.id e os passos. Desenhos: SVG fixo daqui (nada vindo de fora).
import {$} from './dom.js';
import {aba} from './app.js';

const ic=p=>`<svg viewBox="0 0 120 72" aria-hidden="true">${p}</svg>`;
export const NOV={id:'2026-12-06d',passos:[
 {t:'Afinador do baixo',d:'Com o Baixo escolhido, o afinador mostra as cordas do baixo (E1 A1 D2 G2) e acende a mais perto do que você tocou. Com Voz ou Teclado, mostra só a nota. A 5ª corda (B0) é grave demais para o afinador.',
  img:ic('<path d="M32 38a28 28 0 0 1 56 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M60 38l9-21" stroke="var(--acc)" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="38" r="4" fill="var(--acc)"/><g stroke="currentColor"><path d="M8 48h104" stroke-width="1.5"/><path d="M8 55h104" stroke-width="2.5"/><path d="M8 62h104" stroke-width="3.5"/></g><path d="M8 69h104" stroke="var(--acc)" stroke-width="4.5"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('treino');$('iBx').click();$('tunBtn').click()}}]};
// Versão anterior (06/12/2026, guardada aqui como exemplo para as próximas)
export const NOV_0={id:'2026-12-06c',passos:[
 {t:'Bateria para acompanhar',d:'No Estúdio agora tem bateria: rock, rock pop, rock 6/8, forró, vaneirão e samba, tocados aqui mesmo. Escolha o ritmo e toque em Tocar. Cada ritmo entra no andamento sugerido, e o − e o + mudam quando quiser (é o mesmo andamento do metrônomo). No looper, a bateria ligada toca junto como guia e não entra na gravação: use fone de ouvido.',
  img:ic('<ellipse cx="60" cy="54" rx="28" ry="9" fill="none" stroke="currentColor" stroke-width="3"/><path d="M32 54V40M88 54V40" stroke="currentColor" stroke-width="3"/><ellipse cx="60" cy="40" rx="28" ry="9" fill="var(--acc)"/><path d="M8 18h22M90 18h22M19 18v42M101 18v42" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M46 6l10 26M76 6 66 32" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('treino');$('bCard').scrollIntoView({block:'center'});$('bTocar').focus()}}]};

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
