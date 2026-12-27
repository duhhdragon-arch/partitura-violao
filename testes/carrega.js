// Junta os módulos de js/ (núcleo + tela) num script só, sem import/export, para os testes Node que rodam com stubs de
// DOM e (0,eval). A tela (app.js) vai dentro de { } como antes, porque os testes acrescentam o gancho T no fim dela.
// Aceita também um index.html antigo, com o script dentro.
// Uso: const js = require('<projeto>/testes/carrega.js')('<projeto>/index.html')
const fs = require('fs'), path = require('path');
// Mesma ordem em que o navegador executa os módulos a partir de js/app.js (dependências primeiro)
const ORDEM = ['estado', 'harmonia', 'dsp', 'ritmo', 'melodia', 'analise',
  'braco', 'midi', 'midiler', 'midientra', 'musicxml', 'dom', 'sintese', 'pauta', 'guardar', 'bateria', 'gravar', 'lpsalva', 'looper', 'afinador', 'progr', 'ouvido', 'voz', 'novidades'];
module.exports = (html) => {
  const dentro = fs.readFileSync(html, 'utf8').match(/<script>(\n\{[\s\S]*)<\/script>/); // formato antigo: <script> e { na linha de baixo
  if (dentro) return dentro[1];
  const js = (f) => path.join(path.dirname(html), 'js', f);
  const tira = (s) => s.replace(/\r\n/g, '\n').replace(/^import [^\n]*\n/gm, '').replace(/^export \{[^}]*\};[^\n]*\n/gm, '').replace(/^export /gm, '');
  const app = tira(fs.readFileSync(js('app.js'), 'utf8')).trim();
  return ORDEM.filter((m) => fs.existsSync(js(m + '.js'))).map((m) => tira(fs.readFileSync(js(m + '.js'), 'utf8')))
    .concat(app.startsWith('{') ? app : '{\n' + app + '\n}').join('\n');
};

// Gancho dos testes Node (12/12/2026): troca só a ABERTURA do app.js (demo ou última gravação, que precisa de window e
// IndexedDB) pela exposição do objeto T, sem depender do que vem depois dela no arquivo (antes a regex exigia que a
// abertura fosse a última linha e quebrou quando o Estúdio ganhou código no fim). Falha alto se não achar.
// Uso: js = gancho(js, '{st,demo,frames}')
module.exports.gancho = (js, expo) => {
  const re = /(setIns\(st\.ins\);)[\s\S]*?\n(\(window\.vinCalmo[^\n]*|if\(window\.indexedDB\)[^\n]*|showDemo\(\);)\n/;
  if (!re.test(js)) throw new Error('carrega.gancho: não achei a abertura (setIns(st.ins) ... vinCalmo) no js/app.js; ajuste a regex');
  return js.replace(re, (_, a) => a + 'globalThis.T=' + expo + ';\n');
};
