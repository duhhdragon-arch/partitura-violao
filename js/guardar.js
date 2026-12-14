// Guardar e levar: compartilhar WAV, Gravações (IndexedDB) e "Salvar no Repertório".
import {SR,okIns,st,prof} from './estado.js';
import {flatKey,nm,chName} from './harmonia.js';
import {wav} from './dsp.js';
import {midiDe} from './midi.js';
import {xmlDe} from './musicxml.js';
import {$} from './dom.js';
import {R,clampB} from './gravar.js';
import {run,setSub,showDemo,stop,setIns,aba,vaiFolha} from './app.js';

// Nome do arquivo só com letras sem acento, números, ponto, _ e - (alguns apps recusam nome com acento ou ":")
export const nomeArq=t=>(t.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w .-]+/g,'').trim().replace(/\s+/g,'-').slice(0,60)||'gravacao')+'.wav';
// Feedback do tio (28/11/2026): "tentei compartilhar, não compartilhou". Se o compartilhar falhar, baixa o arquivo e diz o porquê.
// Manda um arquivo pelo compartilhar do celular; se não der, baixa. msg: onde escrever o resultado (página ou looper).
// No computador, baixa direto (05/12/2026: no Windows o compartilhar abre a janela do sistema e o WhatsApp do PC recebe só o
// texto, sem o áudio). O compartilhar fica para celular e tablet (iPad se diz "Macintosh", mas tem tela de toque).
const ua=navigator.userAgent||'',celular=/Android|iPhone|iPad|Mobile/i.test(ua)||navigator.maxTouchPoints>1&&/Macintosh/.test(ua);
if(!celular){const t=[...($('shr').childNodes||[])].find(n=>n.nodeType==3&&n.textContent.trim());if(t)t.textContent='Baixar áudio';$('shr').title='Baixa o áudio desta gravação (WAV, na pasta Downloads)'}
export async function enviaArq(arq,msg){const nome=arq.name,o=/\.wav$/i.test(nome)?'Áudio':'Arquivo';
 const baixar=m=>{const a=document.createElement('a'),u=URL.createObjectURL(arq);a.href=u;a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);msg(m)};
 if(!celular){baixar(`${o} baixado: ${nome} (fica na pasta Downloads). No WhatsApp do computador, use o clipe → Documento.`);return}
 if(navigator.canShare&&navigator.canShare({files:[arq]})){try{await navigator.share({files:[arq]});msg(o+' enviado para o app escolhido.')}
  catch(e){if(e.name!='AbortError')baixar(`O celular não deixou compartilhar (${e.name}). Baixei o arquivo ${nome} (fica em Downloads): no WhatsApp, mande como Documento.`)}return}
 baixar(`${o} baixado: ${nome} (fica em Downloads). No WhatsApp, mande como Documento.`)}
// Vários arquivos de uma vez (camadas separadas do looper, 06/12/2026). No celular, todos juntos pelo compartilhar, se o
// navegador aceitar (canShare com a lista). Senão, e no computador, num .zip só (baixar um por um faz o navegador pedir
// licença para "vários downloads" e alguns bloqueiam).
export async function enviaVarios(arqs,zipNome,msg){
 if(celular&&navigator.canShare&&navigator.canShare({files:arqs})){try{await navigator.share({files:arqs});msg(`${arqs.length} arquivos enviados para o app escolhido.`);return}
  catch(e){if(e.name=='AbortError')return}}
 enviaArq(new File([await zipStore(arqs)],zipNome,{type:'application/zip'}),msg)}
// ZIP sem compressão ("store", método 0), feito aqui mesmo, sem biblioteca: WAV quase não comprime e assim o código fica curto.
// Cada arquivo: cabeçalho local (30 bytes + nome) + dados; no fim, o diretório central (46 bytes + nome por arquivo) e o
// registro final (22 bytes). CRC-32 é o mesmo do PNG/Ethernet (polinômio 0xEDB88320). Nomes em UTF-8 (bit 11), sem pastas.
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
export const crc32=b=>{let c=~0;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(~c)>>>0};
export async function zipStore(arqs){const te=new TextEncoder(),d=new Date(),partes=[],cd=[];let off=0;
 const hora=d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1,dia=(Math.max(1980,d.getFullYear())-1980)<<9|(d.getMonth()+1)<<5|d.getDate();
 for(const a of arqs){const b=new Uint8Array(await a.arrayBuffer()),nm=te.encode(a.name),c=crc32(b),h=new DataView(new ArrayBuffer(30)),k=new DataView(new ArrayBuffer(46));
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(10,hora,true);h.setUint16(12,dia,true);
  h.setUint32(14,c,true);h.setUint32(18,b.length,true);h.setUint32(22,b.length,true);h.setUint16(26,nm.length,true);
  k.setUint32(0,0x02014b50,true);k.setUint16(4,20,true);k.setUint16(6,20,true);k.setUint16(8,0x800,true);k.setUint16(12,hora,true);k.setUint16(14,dia,true);
  k.setUint32(16,c,true);k.setUint32(20,b.length,true);k.setUint32(24,b.length,true);k.setUint16(28,nm.length,true);k.setUint32(42,off,true);
  partes.push(h,nm,b);cd.push(k,nm);off+=30+nm.length+b.length}
 let tam=0;for(const x of cd)tam+=x.byteLength;const e=new DataView(new ArrayBuffer(22));
 e.setUint32(0,0x06054b50,true);e.setUint16(8,arqs.length,true);e.setUint16(10,arqs.length,true);e.setUint32(12,tam,true);e.setUint32(16,off,true);
 return new Blob([...partes,...cd,e],{type:'application/zip'})}
$('shr').addEventListener('click',()=>{if(!st.buf||st.demo)return;
 const nome=nomeArq($('ttl').textContent);enviaArq(new File([wav(st.buf,SR)],nome,{type:'audio/wav'}),m=>{$('msg').textContent=m})});
// Baixar MIDI (14/12/2026, ideia 17): a folha como está (correções e transposição incluídas) num .mid, ver js/midi.js.
// Sem as notas lidas (só a Cifra aberta), vai só a harmonia, e a mensagem diz como levar a melodia também.
$('midi').addEventListener('click',()=>{const A=st.A;if(!A||!A.bars.length){$('msg').textContent='Ainda não há folha para exportar.';return}
 const t=$('ttl').textContent,r=midiDe(A,t.slice(0,80)),nome=nomeArq(t).replace(/\.wav$/,'.mid');
 const falta=!r.notas&&st.mode=='cifra'&&st.ins!='voz'&&st.ins!='baixo'?' Foram só os acordes: para levar a melodia também, abra a Melodia, espere ler as notas e baixe de novo.':'';
 enviaArq(new File([r.bytes],nome,{type:'audio/midi'}),m=>{$('msg').textContent=m+falta})});
// Baixar MusicXML (14/12/2026): a mesma folha com claves, armadura, cifra (C/E, Csus4) e notas, para o MuseScore. Ver js/musicxml.js.
$('mxml').addEventListener('click',()=>{const A=st.A;if(!A||!A.bars.length){$('msg').textContent='Ainda não há folha para exportar.';return}
 const t=$('ttl').textContent,r=xmlDe(A,t.slice(0,80)),nome=nomeArq(t).replace(/\.wav$/,'.musicxml');
 const falta=!r.notas&&st.mode=='cifra'&&st.ins!='voz'&&st.ins!='baixo'?' Foram só os acordes: para levar a melodia também, abra a Melodia, espere ler as notas e baixe de novo.':'';
 enviaArq(new File([r.xml],nome,{type:'application/vnd.recordare.musicxml+xml'}),m=>{$('msg').textContent=m+falta+(r.notas||r.acordes?' Abra no MuseScore (Arquivo › Abrir).':'')})});
// ---- Gravações guardadas no aparelho (IndexedDB). Feedback do tio (28/11/2026): voltando do WhatsApp, a página recarregou
// e a gravação sumiu; e apertar Gravar → Parar sem querer trocava a anterior. Agora as últimas GV_MAX ficam guardadas aqui.
// Nada sai do aparelho. Duas "tabelas": meta (lista leve) e som (Int16 escalado pelo pico, para voltar igual e a análise sair igual).
export const GV_MAX=8;let gvDB=null;
// Versão 2 (05/12/2026): + lpMeta/lpSom, os loops do looper (js/lpsalva.js). Quem já tinha a v1 só ganha as duas novas.
export function gvOpen(){if(!gvDB){gvDB=new Promise((ok,no)=>{if(!window.indexedDB)return no(new Error('sem IndexedDB'));const q=indexedDB.open('partitura',2);
 q.onupgradeneeded=()=>{const d=q.result,tem=n=>d.objectStoreNames.contains(n);
  if(!tem('meta'))d.createObjectStore('meta',{keyPath:'id',autoIncrement:true});if(!tem('som'))d.createObjectStore('som');
  if(!tem('lpMeta'))d.createObjectStore('lpMeta',{keyPath:'id'});if(!tem('lpSom'))d.createObjectStore('lpSom')};
 q.onsuccess=()=>{const d=q.result;d.onversionchange=()=>{d.close();gvDB=null};ok(d)};q.onerror=()=>no(q.error)});gvDB.catch(()=>{gvDB=null})}return gvDB}
export const gvReq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
export const gvFim=t=>new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)});
export async function gvList(){const d=await gvOpen();return(await gvReq(d.transaction('meta').objectStore('meta').getAll())).sort((a,b)=>b.quando-a.quando)}
export async function gvDel(id){const d=await gvOpen(),t=d.transaction(['meta','som'],'readwrite');t.objectStore('meta').delete(id);t.objectStore('som').delete(id);await gvFim(t)}
// Guarda o áudio novo (a conversão para Int16 é feita já, antes de run() normalizar o x) e apaga os mais antigos
export function gvNovo(x,mic){let pk=0;for(const v of x)pk=Math.max(pk,Math.abs(v));pk=pk||1;const a=new Int16Array(x.length);for(let i=0;i<x.length;i++)a[i]=Math.round(x[i]/pk*32767);
 const m={ttl:$('ttl').textContent,pre:st.pre,grid:st.grid,ins:st.ins,bpb:st.bpb,lagMul:1,ch:null,ed:0,mic,pk,n:x.length,quando:Date.now()};
 st.gidP=(async()=>{try{const d=await gvOpen(),t=d.transaction(['meta','som'],'readwrite'),q=t.objectStore('meta').add(m);q.onsuccess=()=>t.objectStore('som').put(a.buffer,q.result);
  await gvFim(t);const L=await gvList();for(const o of L.slice(GV_MAX))await gvDel(o.id);return q.result}catch(e){console.warn('Gravações:',e);return 0}})();return st.gidP}
// Atualiza instrumento, compasso, ½×/2× e correções da gravação que está na tela
export async function gvMeta(){const id=await st.gidP;if(!id||!st.A)return;try{const d=await gvOpen(),t=d.transaction('meta','readwrite'),s=t.objectStore('meta'),g=s.get(id);
 g.onsuccess=()=>{const m=g.result;if(!m)return;Object.assign(m,{ins:st.ins,bpb:st.bpb,lagMul:st.lagMul,ch:st.edits?st.A.bars.map(b=>b.ch):null,ed:st.edits||0,nt:st.ntSalvo?st.ntSalvo.nt:null,ned:st.ntSalvo?st.ntSalvo.n:0});s.put(m)};await gvFim(t)}catch(e){}}
export async function gvAbrir(id,auto){try{const d=await gvOpen(),t=d.transaction(['meta','som']),qm=t.objectStore('meta').get(id),qs=t.objectStore('som').get(id),m=await gvReq(qm),ab=await gvReq(qs);
 if(!m||!(ab instanceof ArrayBuffer))throw new Error('não achei');const a=new Int16Array(ab),k=(+m.pk||1)/32767,x=new Float32Array(a.length);for(let i=0;i<a.length;i++)x[i]=a[i]*k;
 stop();st.buf=null;if(okIns(m.ins))setIns(m.ins);st.bpb=m.bpb==3?3:4;$('m4').setAttribute('aria-pressed',st.bpb==4);$('m3').setAttribute('aria-pressed',st.bpb==3);
 $('ttl').textContent=String(m.ttl||'Gravação');st.demo=false;st.gravado=!!m.mic;st.grid=m.grid&&+m.grid.bpm?{bpm:clampB(m.grid.bpm),met:!!m.grid.met,lat:Math.min(.7,Math.max(0,+m.grid.lat||0)),med:!!m.grid.med}:null;setSub(String(m.pre||''));st.gidP=Promise.resolve(id);
 run(x,{lagMul:+m.lagMul,ch:m.ch,ed:m.ed,nt:m.nt,ned:m.ned,msg:auto?`Abri a sua última gravação (${gvData(m.quando)}). As anteriores e o exemplo ficam em Ajustes › Gravações.`:'Gravação aberta.'});return true}
 catch(e){if(!auto)$('msg').textContent='Não consegui abrir essa gravação.';return false}}
export const gvData=q=>new Date(q).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(',',' às');
export async function gvMostra(){const el=$('gvL');let L=[];try{L=await gvList()}catch(e){el.innerHTML='<p class="gvE">Este navegador não deixou guardar gravações (modo anônimo?).</p>';return}
 const cur=await st.gidP;el.textContent='';if(!L.length){el.innerHTML='<p class="gvE">Nenhuma gravação guardada ainda. Grave ou abra um arquivo: ele aparece aqui.</p>';return}
 for(const m of L){const s=Math.round(m.n/SR),row=document.createElement('div'),o=document.createElement('button'),x=document.createElement('button'),b=document.createElement('b'),sm=document.createElement('small');
  row.className='gvI';o.type='button';o.className='gvO';o.setAttribute('aria-current',m.id===cur);b.textContent=m.ttl;sm.textContent=`${gvData(m.quando)} · ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}${m.mic?'':' · arquivo'}${m.ed?' · corrigida':''}`;o.append(b,sm);
  o.addEventListener('click',()=>{$('gv').close();vaiFolha();gvAbrir(m.id)});
  x.type='button';x.textContent='✕';x.title='Apagar esta gravação';x.setAttribute('aria-label','Apagar '+m.ttl);
  x.addEventListener('click',async()=>{if(!confirm(`Apagar "${m.ttl}" (${gvData(m.quando)}) deste aparelho?`))return;await gvDel(m.id).catch(()=>{});if(m.id===cur)st.gidP=null;gvMostra()});
  row.append(o,x);el.append(row)}}
$('gvBtn').addEventListener('click',()=>{if(R.on)return;gvMostra();$('gv').showModal()});
$('gvDemo').addEventListener('click',()=>{$('gv').close();stop();vaiFolha();showDemo()});
// ---- Salvar no Repertório Palco: a música vai no próprio link (#importar=...), em base64url.
// O fragmento (#) não é enviado a servidor nenhum. O Repertório valida tudo e pergunta antes de salvar.
export const REP=location.pathname.includes('/partitura-violao/')?new URL('../repertorio-palco/',location.href).href:'https://duhhdragon-arch.github.io/repertorio-palco/';
export const b64u=s=>{const by=new TextEncoder().encode(s);let bin='';for(let i=0;i<by.length;i+=8192)bin+=String.fromCharCode.apply(null,by.subarray(i,i+8192));return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
// Cifra no formato do Repertório: 4 compassos por linha, marca de tempo [m:ss] a cada 8; "%" = repete o compasso anterior
export function cifraRep(){const A=st.A,fl=flatKey(A.key),L=[],mmss=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 for(let i=0;i<A.bars.length;i+=4){if(i%8==0){if(i)L.push('');L.push(`[${mmss(Math.max(0,A.bars[i].t0))}]`)}
  L.push('| '+A.bars.slice(i,i+4).map(b=>b.ch.length?(b.ch.filter(c=>c.t).map(c=>chName(c.t,fl)).join(' ')||' '):'%').join(' | ')+' |')}
 return L.join('\n')}
export function pacote(titulo,artista){const A=st.A,fl=flatKey(A.key),d=new Date().toLocaleDateString('pt-BR'),I=prof();
 return{v:1,app:'partitura',titulo,artista,tom:nm(A.key.r,fl)+(A.key.mi?'m':''),bpm:String(A.bpm),cifra:cifraRep(),
  notas:`Cifra tirada no Partitura (${I.clef=='g8'?'violão':st.ins=='voz'?'voz':st.ins=='baixo'?'baixo':st.ins=='auto'?'teclado':'teclado, '+I.n.toLowerCase()}) em ${d}. Compasso ${st.bpb}/4.${st.edits?' Com acordes corrigidos à mão.':''} Conferir de ouvido.`}}
$('save').addEventListener('click',()=>{if(!st.A)return;const t=$('ttl').textContent;
 $('svNome').value=/^(Exemplo|Gravação de)/.test(t)?'':t.slice(0,200);$('svArt').value='';
 const A=st.A,fl=flatKey(A.key);$('svI').textContent=`Tom ${nm(A.key.r,fl)}${A.key.mi?'m':''} · ${A.bpm} bpm · ${A.bars.length} compassos. O Repertório abre numa aba nova e pergunta antes de salvar.`;
 $('sv').returnValue='';$('sv').showModal();$('svNome').focus()});
$('sv').addEventListener('close',()=>{if($('sv').returnValue!='ok')return;const nome=$('svNome').value.trim();if(!nome)return;
 const url=REP+'#importar='+b64u(JSON.stringify(pacote(nome,$('svArt').value.trim())));
 if(url.length>60000){$('msg').textContent='Música longa demais para mandar pelo link. Use "Copiar cifra" e cole no Repertório.';return}
 window.open(url,'_blank','noopener');$('msg').textContent='Abri o Repertório numa aba nova. Confirme lá para salvar.'});
