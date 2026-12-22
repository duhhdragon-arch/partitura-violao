// Loops guardados no aparelho (05/12/2026, pedido do tio: "manter o último loop gravado" e "salvar o projeto").
// O último loop (id 'atual') se guarda sozinho a cada mudança e volta ao abrir o looper, mesmo depois de recarregar a página.
// Os projetos têm nome e ficam até alguém apagar. Tudo no IndexedDB deste site: nada sai do aparelho.
// Duas tabelas: lpMeta (lista leve, para mostrar sem carregar o som) e lpSom (camadas em Int16 escaladas pelo pico, como
// as Gravações). Guarda o trecho BRUTO de cada camada (com a folga), então Adiantar/Atrasar continuam valendo depois.
import {$} from './dom.js';
import {gvOpen,gvReq,gvFim,gvData,nomeArq} from './guardar.js';
import {clampB} from './gravar.js';
import {LP,lpBuf,lpMix,lpUI,lpMsg,lpHalt,lpReamostra,LP_VMAX,LP_CONT_MAX,LP_NMAX} from './looper.js';

// Int16 do bruto, calculado uma vez por camada (o bruto não muda depois de gravado; reamostrar zera o cache)
const lpI16=l=>{if(!l.i16){let pk=0;for(const v of l.raw)pk=Math.max(pk,Math.abs(v));pk=pk||1;const a=new Int16Array(l.raw.length);
 for(let i=0;i<a.length;i++)a[i]=Math.round(l.raw[i]/pk*32767);l.i16=a;l.pk=pk}return l.i16};
// lat: o atraso com que o loop foi ouvido. Ao abrir com outro atraso (outro fone), a camada é deslocada para soar igual.
const lpPacote=()=>({v:1,modo:LP.modo,livre:LP.modo=='cont'&&!!LP.livre,len:LP.len,bpm:LP.bpm,bpb:LP.bpb,n:LP.n,sr:LP.lsr,lat:LP.lat,
 layers:LP.layers.map(l=>({d:lpI16(l).buffer,pk:l.pk,off0:l.off0,adj:l.adj||0,vol:l.vol??1,on:!!l.on,...(l.imp?{imp:1,k:l.k,nome:l.nome}:{})}))}); // imp: camada importada de arquivo (sem atraso nem folga; k = fator do lote)
const lpResumo=(id,nome)=>({id,nome,quando:Date.now(),modo:LP.modo,livre:LP.modo=='cont'&&!!LP.livre,bpm:LP.bpm,n:LP.n,c:LP.layers.length,s:Math.round(LP.len/LP.lsr),
 proj:id==='atual'&&LP.proj?{id:LP.proj.id,nome:LP.proj.nome}:null});
export async function lpGuarda(id,nome){const d=await gvOpen(),t=d.transaction(['lpMeta','lpSom'],'readwrite');
 t.objectStore('lpMeta').put(lpResumo(id,nome));t.objectStore('lpSom').put(lpPacote(),id);await gvFim(t)}
export async function lpApaga(id){const d=await gvOpen(),t=d.transaction(['lpMeta','lpSom'],'readwrite');
 t.objectStore('lpMeta').delete(id);t.objectStore('lpSom').delete(id);await gvFim(t)}
export async function lpLista(){const d=await gvOpen();return(await gvReq(d.transaction('lpMeta').objectStore('lpMeta').getAll())).filter(m=>m.id!=='atual').sort((a,b)=>b.quando-a.quando)}

// Guardar o último loop: espera 0,7 s sem mudança (arrastar o fader não grava a cada passo). Uma gravação por vez, na fila.
let lpAuT=0,lpAuP=Promise.resolve();
export function lpAuto(){clearTimeout(lpAuT);lpAuT=setTimeout(lpAutoJa,700)}
export function lpAutoJa(){clearTimeout(lpAuT);lpAuT=0;
 lpAuP=lpAuP.then(()=>{if(LP.layers.length)return lpGuarda('atual','Último loop');LP.proj=null;return lpApaga('atual')})
  .catch(e=>{console.warn('Looper:',e);if(e&&e.name=='QuotaExceededError')lpMsg('O aparelho está sem espaço: o último loop não ficou guardado.')});return lpAuP}
// Fechar o looper ou sair para outro app (o Android pode fechar a aba) grava o que estiver pendente na hora
// Estúdio (22/12/2026): embaixo de "Looper", o que está guardado ("Último loop: 4 compassos · 2 camadas"). Números do próprio
// banco, conferidos, e só por textContent.
export async function lpSubUI(){const e=$('lpSub');if(!e||typeof indexedDB=='undefined')return;let m=null;
 try{const d=await gvOpen();m=await gvReq(d.transaction('lpMeta').objectStore('lpMeta').get('atual'))}catch(err){m=null}
 const c=m&&Number.isInteger(m.c)&&m.c>0?m.c:0,nn=m&&Number.isInteger(m.n)&&m.n>0?m.n:0,ss=m&&Number.isFinite(m.s)?Math.round(m.s):0;
 e.textContent=!c?'Grave alguns compassos e toque por cima':'Último loop: '+(m.modo=='cont'?ss+' s':nn+(nn==1?' compasso':' compassos'))+' · '+c+(c==1?' camada':' camadas')}
$('lp').addEventListener('close',()=>{(lpAuT?lpAutoJa():lpAuP).then(lpSubUI,lpSubUI)});
if(typeof document!='undefined'&&document.readyState)lpSubUI();
document.addEventListener?.('visibilitychange',()=>{if(document.hidden&&lpAuT)lpAutoJa()});

// O que vem do banco é conferido antes de usar (arquivo corrompido ou de uma versão futura não pode travar o looper)
function lpValida(p){if(!p||typeof p!='object'||!Array.isArray(p.layers))return null;
 const modo=p.modo=='cont'?'cont':'loop',bpm=clampB(p.bpm),bpb=p.bpb==3?3:4,n=Number.isInteger(p.n)&&p.n>=1&&p.n<=LP_NMAX?p.n:modo=='cont'?4:0,sr=+p.sr,lat=+p.lat; // n livre desde a importação (base de 6, 12… compassos)
 if(!n||!(sr>=8000&&sr<=192000)||!(lat>=0&&lat<=600)||!p.layers.length||p.layers.length>64)return null;
 const len=modo=='cont'?(Number.isInteger(p.len)&&p.len>=.5*sr&&p.len<=(LP_CONT_MAX+1)*sr?p.len:0):Math.round(n*bpb*60/bpm*sr);if(!len||len>(LP_CONT_MAX+1)*sr)return null;
 const min=len+Math.round(.3*sr);
 // camada importada: o bruto tem o tamanho do loop (sem a folga de 0,3 s das gravadas); k entre 0 e 6, nome só texto
 const L=p.layers.map(c=>{const imp=!!(c&&c.imp);return c&&c.d instanceof ArrayBuffer&&c.d.byteLength%2==0&&c.d.byteLength/2>=(imp?len-2:min)&&c.d.byteLength/2<=len+Math.round(2*sr)+(imp?0:min)&&+c.pk>0&&Number.isInteger(c.off0)&&(!imp||+c.k>0&&+c.k<=6)?
  {d:c.d,pk:+c.pk,off0:c.off0,adj:Math.max(-240,Math.min(240,Math.round(+c.adj||0))),vol:Number.isFinite(+c.vol)?Math.max(0,Math.min(LP_VMAX,+c.vol)):1,on:c.on!==false,
   ...(imp?{imp:true,k:+c.k,nome:typeof c.nome=='string'?c.nome.slice(0,60):'arquivo'}:{})}:null});
 return L.every(Boolean)?{modo,livre:modo=='cont'&&p.livre===true,len,bpm,bpb,n,sr,lat,layers:L}:null}

// Abre um loop guardado no looper (precisa do áudio ligado: a taxa e o atraso de agora). auto: o último, ao abrir o looper.
export async function lpRestaura(id,auto){if(!LP.ctx)return false;let m,p;
 try{const d=await gvOpen(),t=d.transaction(['lpMeta','lpSom']);[m,p]=await Promise.all([gvReq(t.objectStore('lpMeta').get(id)),gvReq(t.objectStore('lpSom').get(id))])}
 catch(e){if(!auto)lpMsg('Não consegui abrir esse loop.');return false}
 const L=lpValida(p);if(!m||!L){if(!auto)lpMsg('Esse loop não abriu (está danificado).');return false}
 if(!LP.ctx||LP.take||LP.cal)return false;lpHalt();
 const sr=LP.ctx.sampleRate,r=sr/L.sr,dl=Math.round((L.lat-LP.lat)/1000*sr);
 const cont=L.modo=='cont';Object.assign(LP,{modo:L.modo,livre:!!L.livre,bpm:L.bpm,bpb:L.bpb,n:L.n,nb:cont?L.bpb:L.n*L.bpb,lsr:sr,len:cont?Math.round(L.len*r):Math.round(L.n*L.bpb*60/L.bpm*sr),click:false});
 LP.layers=L.layers.map(c=>{const a=new Int16Array(c.d),k=c.pk/32767;let raw=new Float32Array(a.length);for(let i=0;i<a.length;i++)raw[i]=a[i]*k;
  const ly={raw,off0:c.off0,adj:c.adj,vol:c.vol,on:c.on};if(c.imp)Object.assign(ly,{imp:true,k:c.k,nome:c.nome});
  if(r!==1){ly.raw=lpReamostra(raw,r);ly.off0=Math.round(c.off0*r)}else{ly.i16=a;ly.pk=c.pk}
  if(!c.imp)ly.off0+=dl;ly.buf=lpBuf(ly);return ly}); // importada não passou pelo microfone: o atraso não mexe nela
 LP.ofBpm=null;
 const pj=id==='atual'?m.proj:{id,nome:m.nome};LP.proj=pj&&typeof pj.nome=='string'&&typeof pj.id=='string'?{id:pj.id,nome:pj.nome.slice(0,60)}:null;
 lpMix();lpUI();const c=LP.layers.length,cam=c+(c==1?' camada':' camadas');
 lpMsg(auto?`Voltou ${cont?"a última gravação":"o último loop"} (${cam}, ${LP.bpm} bpm${LP.proj?', projeto “'+LP.proj.nome+'”':''}). Toque ▶ para ouvir; “Apagar tudo” começa do zero.`:`Projeto “${LP.proj.nome}” aberto: ${cam}, ${LP.bpm} bpm.`);
 if(!auto)lpAuto();return true}

// Nome do arquivo exportado: o do projeto, se tiver
export const lpNome=()=>LP.proj?nomeArq(LP.proj.nome):LP.modo=='cont'?`Gravacao-${LP.livre?'livre':LP.bpm+'bpm'}-${LP.layers.filter(l=>l.on).length}camadas.wav`:`Loop-${LP.bpm}bpm-${LP.n}compassos-${LP.layers.filter(l=>l.on).length}camadas.wav`;
// Começo do nome das camadas separadas (sem .wav): "<projeto ou loop>-camada-N.wav", e o .zip "<…>-camadas.zip"
export const lpBase=()=>LP.proj?nomeArq(LP.proj.nome).slice(0,-4):LP.modo=='cont'?`Gravacao-${LP.livre?'livre':LP.bpm+'bpm'}`:`Loop-${LP.bpm}bpm-${LP.n}compassos`;

// ---- Janela "Projetos": salvar o loop atual com nome, abrir e apagar os guardados
const lpOcup=()=>!!(LP.take||LP.cal);
async function pjMostra(){const el=$('lpPjL'),has=LP.layers.length>0;$('lpPjS').hidden=!has;
 if(has&&!$('lpPjN').value)$('lpPjN').value=LP.proj?LP.proj.nome:`Loop ${LP.bpm} bpm · ${new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}`;
 let L=[];try{L=await lpLista()}catch(e){el.innerHTML='<p class="gvE">Este navegador não deixou guardar (modo anônimo?).</p>';return}
 el.textContent='';if(!L.length){el.innerHTML='<p class="gvE">Nenhum projeto salvo ainda.</p>';return}
 for(const m of L){const row=document.createElement('div'),o=document.createElement('button'),x=document.createElement('button'),b=document.createElement('b'),sm=document.createElement('small');
  row.className='gvI';o.type='button';o.className='gvO';o.setAttribute('aria-current',!!LP.proj&&LP.proj.id===m.id);
  b.textContent=String(m.nome); // nome digitado: sempre como texto, nunca como HTML
  sm.textContent=`${gvData(m.quando)} · ${+m.bpm} bpm · ${m.modo=='cont'?(m.livre===true?'contínua sem metrônomo, ':'contínua, ')+Math.floor(m.s/60)+':'+String(m.s%60).padStart(2,'0'):+m.n+' compassos'} · ${+m.c} ${m.c==1?'camada':'camadas'}`;o.append(b,sm);
  o.addEventListener('click',async()=>{if(lpOcup())return;if(LP.layers.length&&!(LP.proj&&LP.proj.id===m.id)&&!confirm(`Abrir “${m.nome}”? O loop que está no looper agora sai (se quiser, salve antes).`))return;
   $('lpPj').close();await lpRestaura(m.id,false)});
  x.type='button';x.textContent='✕';x.title='Apagar este projeto';x.setAttribute('aria-label','Apagar '+m.nome);
  x.addEventListener('click',async()=>{if(!confirm(`Apagar o projeto “${m.nome}” deste aparelho?`))return;await lpApaga(m.id).catch(()=>{});if(LP.proj&&LP.proj.id===m.id){LP.proj=null;lpUI();lpAuto()}pjMostra()});
  row.append(o,x);el.append(row)}}
$('lpPjB').addEventListener('click',()=>{if(lpOcup())return;$('lpPjN').value='';pjMostra();$('lpPj').showModal()});
$('lpPjG').addEventListener('click',async()=>{const nome=$('lpPjN').value.trim().slice(0,60);if(!nome||!LP.layers.length||lpOcup()){$('lpPjN').focus();return}
 let id=LP.proj&&LP.proj.nome===nome?LP.proj.id:null;
 if(!id){const L=await lpLista().catch(()=>[]),ig=L.find(m=>m.nome===nome);if(ig){if(!confirm(`Já existe “${nome}”. Trocar pelo loop atual?`))return;id=ig.id}}
 id=id||'p'+Date.now();
 // Pede ao navegador para não apagar estes dados quando faltar espaço (no Chrome costuma aceitar quando o app está na tela inicial)
 try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
 try{await lpGuarda(id,nome);LP.proj={id,nome};lpUI();lpAutoJa();$('lpPj').close();lpMsg(`Projeto “${nome}” salvo neste aparelho.`)}
 catch(e){alert(e&&e.name=='QuotaExceededError'?'O aparelho está sem espaço para salvar. Apague projetos ou gravações antigas.':'Não consegui salvar o projeto.')}});
