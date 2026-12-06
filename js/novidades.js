// Novidades (05/12/2026, ideia do autor): a cada atualização, um mini tutorial do que mudou, um passo por melhoria, com
// um desenho, como fazer e "Mostrar onde fica". Aparece uma vez por versão (localStorage 'partitura.novidades' = NOV.id);
// "Pular" também conta como visto. Quem nunca usou o app não vê (para ele nada é novidade). Rever: botão na aba Sobre.
// Para a próxima atualização: trocar NOV.id e os passos. Desenhos: SVG fixo daqui (nada vindo de fora).
import {$} from './dom.js';
import {aba} from './app.js';

const ic=p=>`<svg viewBox="0 0 120 72" aria-hidden="true">${p}</svg>`;
export const NOV={id:'2026-12-06b',passos:[
 {t:'Voz: nota segurada sai inteira',d:'Antes, uma nota cantada e segurada saía picada em várias colcheias, por causa do vibrato. Agora ela sai como uma nota só, e a escorregadinha para chegar na nota não vira nota. Nota repetida de propósito, com um respiro no meio, continua saindo separada.',
  img:ic('<g stroke="currentColor" stroke-width="2" opacity=".45"><path d="M6 22h108M6 32h108M6 42h108M6 52h108M6 62h108"/></g><g opacity=".35"><ellipse cx="22" cy="47" rx="6" ry="4.5" transform="rotate(-20 22 47)" fill="currentColor"/><ellipse cx="38" cy="47" rx="6" ry="4.5" transform="rotate(-20 38 47)" fill="currentColor"/><ellipse cx="54" cy="47" rx="6" ry="4.5" transform="rotate(-20 54 47)" fill="currentColor"/></g><path d="M64 47h10m-4-4 4 4-4 4" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="94" cy="47" rx="8" ry="5.5" transform="rotate(-20 94 47)" fill="none" stroke="var(--acc)" stroke-width="3"/>'),
  ir:'Escolher Voz',fn:()=>{aba('folha');$('iVz').click();window.scrollTo({top:0})}}]};
// Versão anterior (06/12/2026, guardada aqui como exemplo para as próximas)
export const NOV_0={id:'2026-12-06',passos:[
 {t:'Voz: só a melodia, sem acordes inventados',d:'Cantando sozinho não existe acorde soando, e o app inventava vários. Agora, na Voz, sai só a melodia. Quer pôr um acorde? Toque no tempo onde ele entra, em cima da pauta, e escolha. Dica: cantando junto com um instrumento ou com o metrônomo, o andamento sai mais certo.',
  img:ic('<g stroke="currentColor" stroke-width="2" opacity=".45"><path d="M6 30h108M6 40h108M6 50h108M6 60h108M6 70h108"/></g><text x="14" y="18" font-size="16" font-weight="800" fill="currentColor" opacity=".35" text-decoration="line-through">G#7 Am</text><ellipse cx="40" cy="55" rx="7" ry="5" transform="rotate(-20 40 55)" fill="var(--acc)"/><path d="M46.5 54V28" stroke="var(--acc)" stroke-width="2.5"/><ellipse cx="80" cy="45" rx="7" ry="5" transform="rotate(-20 80 45)" fill="var(--acc)"/><path d="M86.5 44V18" stroke="var(--acc)" stroke-width="2.5"/>'),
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
