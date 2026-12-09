// Novidades (05/12/2026, ideia do autor): a cada atualização, um mini tutorial do que mudou, um passo por melhoria, com
// um desenho, como fazer e "Mostrar onde fica". Aparece uma vez por versão (localStorage 'partitura.novidades' = NOV.id);
// "Pular" também conta como visto. Quem nunca usou o app não vê (para ele nada é novidade). Rever: botão na aba Sobre.
// Para a próxima atualização: trocar NOV.id e os passos. Desenhos: SVG fixo daqui (nada vindo de fora).
import {$} from './dom.js';
import {aba} from './app.js';

const ic=p=>`<svg viewBox="0 0 120 72" aria-hidden="true">${p}</svg>`;
export const NOV={id:'2026-12-09',passos:[
 {t:'Tempo dentro do looper',d:'O looper agora é o primeiro cartão do Estúdio. Lá dentro, no alto, o bloco Tempo junta tudo o que antes ficava fora: digite o andamento (ou use − e +), toque em Bater ritmo, escolha 4/4 ou 3/4, ligue o Clique ou a Bateria e troque o ritmo dela ali mesmo. Vale para o app inteiro. Depois de gravar a 1ª camada, andamento e compasso ficam travados até você apagar as camadas.',
  img:ic('<rect x="14" y="6" width="92" height="60" rx="10" fill="none" stroke="currentColor" stroke-width="2.5"/><rect x="22" y="14" width="50" height="16" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M28 22h6M61 22h6M64 19v6" stroke="currentColor" stroke-width="2"/><text x="47" y="26.5" text-anchor="middle" font-size="11" font-weight="800" fill="currentColor" font-family="Archivo,sans-serif">96</text><rect x="78" y="14" width="20" height="16" rx="5" fill="var(--acc)"/><rect x="22" y="36" width="24" height="14" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><text x="34" y="46.5" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" font-family="Inter,sans-serif">3/4</text><rect x="52" y="36" width="46" height="14" rx="5" fill="var(--acc)"/><path d="M24 58h74" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('treino');$('lpBtn').click();setTimeout(()=>{$('lpTm').scrollIntoView({block:'center'});$('lpBpm').focus()},80)}}]};

export const NOV_1={id:'2026-12-06e',passos:[
 {t:'Cara nova: Ouvido Fino',d:'O app ganhou nome, ícone e uma tela mais limpa. Em cima, os 4 instrumentos em botões grandes (toque de novo no Teclado para escolher o timbre); embaixo, o Gravar. Contagem, andamento, entrada de som, Abrir arquivo e Gravações ficam em Ajustes. A folha agora é sempre papel claro, até no tema escuro. O sininho do topo reabre estas novidades.',
  img:ic('<rect x="34" y="2" width="52" height="68" rx="8" fill="none" stroke="currentColor" stroke-width="2.5"/><g fill="none" stroke="currentColor" stroke-width="2"><rect x="40" y="10" width="9" height="9" rx="2"/><rect x="51" y="10" width="9" height="9" rx="2"/><rect x="62" y="10" width="9" height="9" rx="2"/><rect x="73" y="10" width="7" height="9" rx="2"/><path d="M40 39h40" stroke-width="1.5"/></g><rect x="40" y="24" width="40" height="11" rx="5.5" fill="var(--acc)"/><circle cx="47" cy="29.5" r="2.5" fill="#fff"/><g stroke="currentColor" stroke-width="1"><path d="M42 50h36M42 54h36M42 58h36M42 62h36"/></g><circle cx="55" cy="58" r="2.6" fill="var(--acc)"/><circle cx="66" cy="54" r="2.6" fill="var(--acc)"/><path d="M98 16a8 8 0 0 1 16 0c0 9 4 11 4 11H94s4-2 4-11M103 31a3 3 0 0 0 6 0" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linecap="round"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('folha');$('ajB').scrollIntoView({block:'center'});$('ajB').focus()}},
 {t:'Bateria para a missa: balada, valsa e guarânia',d:'Três ritmos novos no cartão Bateria: balada 6/8, valsa e guarânia, cada um já no andamento sugerido. Valsa e guarânia são de 3 tempos: ao escolher, o app passa para 3/4, e o looper grava em 3/4 também. Ligue “Virada a cada 4 compassos” para ouvir uma virada de caixa e tons no fim de cada 4º compasso, com o prato no 1 seguinte. E toda a bateria ganhou som de sala: o controle Ambiente, ao lado do Volume, diz quanto (0 deixa seca).',
  img:ic('<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><ellipse cx="40" cy="30" rx="22" ry="7"/><path d="M18 30v18c0 4 10 7 22 7s22-3 22-7V30"/><path d="M24 10l26 14M56 10L30 24"/></g><g fill="var(--acc)"><circle cx="82" cy="48" r="5"/><circle cx="96" cy="48" r="5"/><circle cx="110" cy="48" r="5"/></g><path d="M78 30h36" stroke="var(--acc)" stroke-width="3" stroke-linecap="round"/><text x="96" y="24" font-size="11" text-anchor="middle" fill="currentColor" font-family="Archivo,sans-serif" font-weight="700">3/4</text>'),
  ir:'Mostrar onde fica',fn:()=>{aba('treino');$('bCard').scrollIntoView({block:'center'});$('bRit').focus()}},
 {t:'Pedal no looper',d:'Ligue um pedal Bluetooth de virar página e grave sem tirar as mãos do instrumento. Um pedal grava (loop ou camada) e o outro toca e para. Se o seu pedal usar outras teclas, toque em “Aprender pedal” e aperte os dois.',
  img:ic('<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 58h92"/><rect x="22" y="36" width="34" height="22" rx="6"/><rect x="64" y="36" width="34" height="22" rx="6"/><path d="M30 36l6-12h10l4 12M72 36l6-12h10l4 12"/><path d="M52 14c4-4 12-4 16 0M47 9c7-7 19-7 26 0" stroke="var(--acc)"/></g><circle cx="39" cy="47" r="4" fill="var(--acc)"/><path d="M77 43l8 4-8 4z" fill="currentColor"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('treino');$('lpBtn').click();setTimeout(()=>{$('lpPdW').scrollIntoView({block:'center'});$('lpPd').focus()},80)}},
 {t:'Exportar camadas separadas',d:'Além do Exportar com tudo junto, agora dá para levar cada camada num arquivo próprio. Todas começam juntas e têm o tamanho do loop, já com o volume que você deixou: é só alinhar no começo em outro programa e mixar. No celular, vão juntas pelo compartilhar; no computador, num .zip.',
  img:ic('<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="10" width="60" height="12" rx="3"/><rect x="12" y="30" width="60" height="12" rx="3"/><rect x="12" y="50" width="60" height="12" rx="3"/><path d="M18 16h8l3-3 3 6 3-3h8M18 36h4l3 4 3-8 3 4h10M18 56h12l3-3 3 3h6"/><path d="M80 36h12M98 22v28M90 42l8 8 8-8" stroke="var(--acc)"/></g>'),
  ir:'Mostrar onde fica',fn:()=>{aba('treino');$('lpBtn').click();setTimeout(()=>{const b=$('lpExpS');b.scrollIntoView({block:'center'});b.focus();if(b.disabled)$('msg').textContent='Grave um loop primeiro: depois o “Exportar camadas separadas” fica liberado.'},80)}},
 {t:'Importar áudio no looper',d:'Recebeu uma base de um colega? No looper, toque em “Importar áudio” e escolha o arquivo (ou várias camadas, ou o .zip exportado pelo app): ele vira camada e você grava por cima. Com o looper vazio, o arquivo vira o loop, no número de compassos mais perto da duração.',
  img:ic('<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 8h22l8 8v26H10z"/><path d="M32 8v8h8"/><path d="M17 30l3-5 3 8 3-6 3 3"/><rect x="66" y="22" width="46" height="11" rx="3"/><rect x="66" y="40" width="46" height="11" rx="3"/><rect x="66" y="58" width="46" height="11" rx="3"/></g><path d="M44 27h14M52 21l6 6-6 6" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="66" y="22" width="46" height="11" rx="3" fill="var(--acc)" opacity=".35"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('treino');$('lpBtn').click();setTimeout(()=>{const b=$('lpImpB');b.scrollIntoView({block:'center'});b.focus()},80)}}]};
// Versão anterior (06/12/2026, guardada aqui como exemplo para as próximas)
export const NOV_0={id:'2026-12-06d',passos:[
 {t:'Afinador do baixo',d:'Com o Baixo escolhido, o afinador mostra as cordas do baixo (E1 A1 D2 G2) e acende a mais perto do que você tocou. Com Voz ou Teclado, mostra só a nota. A 5ª corda (B0) é grave demais para o afinador.',
  img:ic('<path d="M32 38a28 28 0 0 1 56 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M60 38l9-21" stroke="var(--acc)" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="38" r="4" fill="var(--acc)"/><g stroke="currentColor"><path d="M8 48h104" stroke-width="1.5"/><path d="M8 55h104" stroke-width="2.5"/><path d="M8 62h104" stroke-width="3.5"/></g><path d="M8 69h104" stroke="var(--acc)" stroke-width="4.5"/>'),
  ir:'Mostrar onde fica',fn:()=>{aba('treino');$('iBx').click();$('tunBtn').click()}}]};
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
