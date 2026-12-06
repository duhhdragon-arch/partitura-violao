// Novidades (05/12/2026, ideia do autor): a cada atualização, um mini tutorial do que mudou, um passo por melhoria, com
// um desenho, como fazer e "Mostrar onde fica". Aparece uma vez por versão (localStorage 'partitura.novidades' = NOV.id);
// "Pular" também conta como visto. Quem nunca usou o app não vê (para ele nada é novidade). Rever: botão na aba Sobre.
// Para a próxima atualização: trocar NOV.id e os passos. Desenhos: SVG fixo daqui (nada vindo de fora).
import {$} from './dom.js';
import {aba} from './app.js';

const ic=p=>`<svg viewBox="0 0 120 72" aria-hidden="true">${p}</svg>`;
export const NOV={id:'2026-12-05g',passos:[
 {t:'Novo instrumento: Baixo',d:'Toque em “Baixo” e grave a linha de baixo: as notas saem escritas na clave de fá, uma oitava acima do som, que é como se escreve para baixo. Toque uma nota por vez. Se alguma nota sair na oitava errada, toque nela na partitura e corrija.',
  img:ic('<path d="M16 60c10 0 16-6 16-14s-6-12-12-12-10 4-10 9" fill="none" stroke="var(--acc)" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="36" r="3" fill="var(--acc)"/><circle cx="40" cy="48" r="3" fill="var(--acc)"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M56 22h56M56 34h56M56 46h56M56 58h56"/></g>'),
  ir:'Escolher Baixo',fn:()=>{aba('folha');$('iBx').click();window.scrollTo({top:0})}},
 {t:'No computador: Baixar áudio',d:'No computador, o botão “Compartilhar áudio” virou “Baixar áudio”: a gravação vai direto para a pasta Downloads. Para mandar pelo WhatsApp do computador, use o clipe → Documento e escolha o arquivo. No celular continua igual, com o compartilhar.',
  img:ic('<rect x="14" y="8" width="92" height="46" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M40 66h40M60 54v12" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M60 16v26m-10-10 10 10 10-10" fill="none" stroke="var(--acc)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('folha');$('shr').scrollIntoView({block:'center'});$('shr').focus()}}]};
// Versão anterior (05/12/2026, guardada aqui como exemplo para as próximas)
export const NOV_0={id:'2026-12-05f',passos:[
 {t:'Teclado no automático',d:'No Teclado, o timbre agora começa em “Automático”: o app ouve a gravação e descobre sozinho se o som é de ataque (piano) ou sustentado (órgão, cordas, pad). Não precisa escolher nada. Se quiser, os timbres continuam lá para escolher na mão.',
  img:ic('<rect x="10" y="20" width="100" height="40" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M26 20v24M42 20v24M58 20v24M74 20v24M90 20v24" stroke="currentColor" stroke-width="3"/><path d="M60 4l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="var(--acc)"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('folha');$('iT').click();const t=$('tim');t&&t.scrollIntoView({block:'center'})}},
 {t:'Agora dá para cantar',d:'Novo instrumento “Voz”: toque em Voz, grave cantando (uma nota por vez) e a melodia sai escrita na pauta. Voz grave aparece na clave de sol com um 8 embaixo, que quer dizer “soa uma oitava abaixo”, como se escreve para tenor.',
  img:ic('<path d="M40 14a12 12 0 0 1 24 0v18a12 12 0 0 1-24 0z" fill="none" stroke="var(--acc)" stroke-width="3"/><path d="M32 30a20 20 0 0 0 40 0M52 50v14M42 64h20" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round"/><ellipse cx="92" cy="50" rx="7" ry="5" transform="rotate(-20 92 50)" fill="currentColor"/><path d="M98.5 49V20l10 6" fill="none" stroke="currentColor" stroke-width="2.5"/>'),
  ir:'Escolher Voz',fn:()=>{aba('folha');$('iVz').click();window.scrollTo({top:0})}}]};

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
