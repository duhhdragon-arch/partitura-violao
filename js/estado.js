// Estado do app e constantes da análise (sem tela). O resto do app importa daqui.

export const SR=22050,N=4096,HOP=512,FPS=SR/HOP;

export const PRE=.12; // segundos de áudio mantidos antes do fim da contagem (quem entra um pouco adiantado não perde o ataque)

// O quadro i analisa o som de i*HOP até i*HOP+N. Como o volume é comprimido (log), o ataque de uma nota já aparece no
// envelope de ataques quando ela entra na janela: o pico fica ATQ quadros (~150 ms) ANTES da hora real da nota.
// Medido com violão, piano e órgão sintetizados. Serve para converter segundos <-> quadros de batida.
export const ATQ=6.5;

// Nome do acorde com as notas da IA: IA_W = quanto do chroma vem das notas (o resto vem do áudio); IA_MEL = peso das
// notas a partir do C4 (melodia) em relação às de baixo (mão esquerda / baixo do violão)
export const IA_W=.6,IA_MEL=.3;

// Solo sem acompanhamento (tio, 29/11/2026: "nessa parte não tem harmonia, só que o aplicativo tenta uma harmonia").
// Com as notas da IA, um tempo só tem acompanhamento se duas notas diferentes soam juntas em pelo menos SOLO_F dele.
// Uma nota sozinha de piano tem oitava, quinta e terça nos harmônicos, e o chroma do áudio "vê" um acorde que não existe.
export const SOLO_F=.35;

// Perfis de instrumento. clef: 'g8' (sol com 8, soa oitava abaixo) | 'grand' (pauta dupla do teclado)
// tr: semitons somados para escrever; lo/hi: faixa MIDI do pitch; wC: peso das trocas de acorde no ritmo; pen: penalidade Viterbi
export const INS={
 violao:{n:'Violão',clef:'g8',tr:12,lo:40,hi:88,wC:0,pen:.12},
 // Guitarra (25/12/2026): mesma afinação, escrita e análise do violão; mudam o som gerado e o nome
 guitarra:{n:'Guitarra',clef:'g8',tr:12,lo:40,hi:88,wC:0,pen:.12},
 piano:{n:'Piano',clef:'grand',tr:0,lo:36,hi:96,wC:.4,pen:.12},
 orgao:{n:'Órgão',clef:'grand',tr:0,lo:36,hi:96,wC:1.2,pen:.15},
 strings:{n:'Strings',clef:'grand',tr:0,lo:36,hi:96,wC:2,pen:.18},
 pad:{n:'Pad',clef:'grand',tr:0,lo:36,hi:96,wC:2,pen:.18},
 // Automático (05/12/2026, tio: "não precisar escolher o timbre"): os números do Órgão, que nos testes acertam quase
 // tudo (teste12: 600/600; troca a cada 2 tempos só falha em strings/pad). Com contagem, a tela também tenta o Piano e
 // fica com quem achou o andamento mais perto do contado (analiseAuto, app.js). Sem o filtro de "tubos" do órgão.
 auto:{n:'Teclado (automático)',clef:'grand',tr:0,lo:36,hi:96,wC:1.2,pen:.15},
 // Voz (05/12/2026): uma nota por vez, só Melodia, uma pauta. Grave (mediana abaixo do G3) é escrita uma oitava acima, com 8.
 voz:{n:'Voz',clef:'voz',tr:0,lo:40,hi:84,wC:0,pen:.12},
 // Baixo (05/12/2026): uma nota por vez, só Melodia, clave de fá escrita uma oitava acima do som (como se escreve para
 // baixo). Faixa: B0 (5 cordas) a G4 (casa 24 da corda Sol).
 baixo:{n:'Baixo',clef:'f',tr:12,lo:23,hi:67,wC:0,pen:.12}};

let saved=null;try{saved=localStorage.getItem('partitura.ins')}catch(e){}

export const okIns=k=>Object.prototype.hasOwnProperty.call(INS,k);

let svMode=null;try{svMode=localStorage.getItem('partitura.mode')}catch(e){}

// Tablatura embaixo da pauta (só com violão ou guitarra, na Melodia)
let svTab=null;try{svTab=localStorage.getItem('partitura.tab')}catch(e){}

export const st={mode:svMode=='melodia'?'melodia':'cifra',tr:0,bpb:4,buf:null,F:null,A:null,lagMul:1,ctx:null,src:null,t0:0,raf:0,ins:okIns(saved)?saved:'auto',BP:null,lastKb:'auto',tab:svTab==='1',demo:false,pre:''};

export const prof=()=>INS[st.ins];
// Instrumentos de uma nota por vez (Voz, Baixo): a tela liga a Melodia e a limpeza da IA usa as regras de melodia
export const mono=()=>st.ins=='voz'||st.ins=='baixo';
export const teclado=k=>k!='violao'&&k!='guitarra'&&k!='voz'&&k!='baixo';
// Violão ou guitarra (6 cordas): formas de acorde, afinador e tablatura
export const cordas=(k=st.ins)=>k=='violao'||k=='guitarra';
// Como escrever (só a pauta): a voz grave sai uma oitava acima, com clave de sol com 8 (st.vozGrave, calculado no render)
export const trEsc=()=>st.ins=='voz'&&st.vozGrave?12:prof().tr;
// Em qual pauta do sistema a nota vai (0 = de cima, 1 = clave de fá no piano): a que a IA escolheu (sf) ou pela altura escrita.
// Um lugar só para o desenho (pauta.js), a janela da nota (app.js) e o MusicXML.
export const pautaDe=(nt,grand)=>nt.sf!==undefined?(grand?nt.sf:0):grand&&nt.m+st.tr+trEsc()<60?1:0;
export const melGrand=()=>prof().clef=='grand'&&st.mode=='melodia'&&st.ins!='voz';

export const temTab=()=>st.tab&&st.mode=='melodia'&&cordas();

// Leitor de notas com IA (melodiaIA, na tela): busy = lendo agora; fail = 'webgl' | 'rede' | false
export const BPS={busy:false,fail:false};
