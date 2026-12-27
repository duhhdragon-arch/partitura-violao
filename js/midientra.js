// Entrada MIDI pelo cabo (27/12/2026): o tio ligou o teclado no USB, mas o app ouvia pelo microfone do notebook.
// Aqui fica só o acesso às portas (Web MIDI); quem junta as notas é o MidiVivo (midiler.js) e quem grava é o gravar.js.
// Segurança (menor privilégio): sysex:false (sysex são mensagens de fábrica, que podem até regravar o teclado), nada é
// enviado ao teclado, e as portas só ficam abertas durante a gravação. O pedido de permissão só aparece depois de um toque.
// O nome do teclado vem de fora: só entra na tela por textContent.
export const temMidi=()=>typeof navigator!='undefined'&&typeof navigator.requestMIDIAccess=='function';
let mdAcc=null,mdOuve=null,mdMudou=()=>{};
// "Midi Through" (Linux) é uma porta interna do sistema, não um teclado
const mdPortas=()=>mdAcc?[...mdAcc.inputs.values()].filter(p=>p.state!='disconnected'&&!/midi through/i.test(p.name||'')):[];
export const midiNomes=()=>[...new Set(mdPortas().map(p=>String(p.name||'Teclado MIDI').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,60)||'Teclado MIDI'))];
export const midiAoMudar=f=>{mdMudou=f};
export async function midiLiga(){if(!mdAcc){mdAcc=await navigator.requestMIDIAccess({sysex:false});
  mdAcc.onstatechange=e=>{const p=e&&e.port;if(p&&p.type=='output')return;if(mdOuve){if(p&&p.state=='disconnected')mdOuve.saiu(p.id);else mdLiga().catch(()=>{})}mdMudou()}}
 return midiNomes()}
// Já liberado numa visita anterior: conecta sem perguntar. Se não, não pede nada (o pedido é só no toque).
export async function midiSeLiberado(){try{if(!temMidi()||!navigator.permissions)return false;const p=await navigator.permissions.query({name:'midi'});if(p.state!='granted')return false;await midiLiga();return true}catch(e){return false}}
// Liga o ouvinte em cada porta e a abre. No Windows uma porta pode estar presa por outro programa: devolve quantas abriram.
async function mdLiga(){let n=0;for(const p of mdPortas()){if(p.onmidimessage){n++;continue}
  p.onmidimessage=e=>{if(mdOuve)mdOuve.msg(p.id,e.data,(e.timeStamp>0?e.timeStamp:performance.now())/1000)};
  try{await p.open();n++}catch(e){p.onmidimessage=null}}return n}
// o: {msg(porta, bytes, segundos no relógio de performance.now()), saiu(porta)}
export async function midiAbre(o){mdOuve=o;const n=await mdLiga();if(!n)midiFecha();return n}
export function midiFecha(){mdOuve=null;if(mdAcc)for(const p of mdAcc.inputs.values())if(p.onmidimessage){p.onmidimessage=null;try{const r=p.close();if(r&&r.catch)r.catch(()=>{})}catch(e){}}}
