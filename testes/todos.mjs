// Roda em fila os testes que só precisam do Node (os do Chrome ficam de fora). Em fila de propósito: o teste9 mede tempo
// de cálculo e falha à toa se a máquina estiver ocupada. Uso: node testes/todos.mjs   (sai com 1 se algum falhar)
// O teste2 só compara saídas a olho; aqui ele vale como "não quebrou". A saída dele vai para a pasta temporária.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LISTA = [['teste9.mjs'], ['teste3.js', 'index.html'], ['teste22.mjs'], ['teste27.mjs'], ['teste24.mjs'],
  ['teste2.js', 'index.html', path.join(os.tmpdir(), 'partitura-teste2-url.txt')], ['teste4.js', 'index.html', 'violao,piano,orgao,strings,pad']];
let falhas = 0;
for (const [arq, ...args] of LISTA) {
  const t0 = Date.now(), r = spawnSync(process.execPath, [path.join('testes', arq), ...args], { cwd: raiz, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  const ok = r.status === 0;
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${arq} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  if (!ok) { falhas++; console.log((r.stdout || '').split('\n').slice(-40).join('\n') + (r.stderr || '') + (r.error ? String(r.error) : '')); }
}
console.log(falhas ? `${falhas} TESTE(S) COM FALHA` : 'TODOS OK');
process.exitCode = falhas ? 1 : 0;
