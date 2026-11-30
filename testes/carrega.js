// Junta o núcleo (js/*.js, módulos ES) e a tela (js/app.js) num script só, sem import/export, para os testes Node
// que rodam com stubs de DOM e (0,eval). Aceita também um index.html antigo, com o script dentro.
// Uso: const js = require('<projeto>/testes/carrega.js')('<projeto>/index.html')
const fs = require('fs'), path = require('path');
const NUCLEO = ['estado', 'harmonia', 'dsp', 'ritmo', 'melodia', 'analise']; // ordem das dependências
module.exports = (html) => {
  const dentro = fs.readFileSync(html, 'utf8').match(/<script>(\n\{[\s\S]*)<\/script>/); // formato antigo: <script> e { na linha de baixo
  if (dentro) return dentro[1];
  const js = (f) => path.join(path.dirname(html), 'js', f);
  const tira = (s) => s.replace(/\r\n/g, '\n').replace(/^import [^\n]*\n/gm, '').replace(/^export /gm, '');
  return NUCLEO.filter((m) => fs.existsSync(js(m + '.js'))).map((m) => tira(fs.readFileSync(js(m + '.js'), 'utf8')))
    .concat(tira(fs.readFileSync(js('app.js'), 'utf8'))).join('\n');
};
