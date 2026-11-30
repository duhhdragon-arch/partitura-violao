// Gravações guardadas no aparelho, Cancelar e Compartilhar (28/11/2026), via Chrome DevTools Protocol.
// Uso: node testes/teste8.js <pasta que contém partitura-violao/> <porta do Chrome> [pasta das capturas]
// Chrome: --headless=new --mute-audio --remote-debugging-port=<porta> --user-data-dir=<perfil NOVO>
//         --use-fake-ui-for-media-stream --use-fake-device-for-media-stream --autoplay-policy=no-user-gesture-required
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(process.argv[2]), port = +process.argv[3], out = process.argv[4];
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  let p = path.resolve(path.join(root, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(root)) { r.writeHead(403); return r.end(); }
  try { if (fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); } catch {}
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let falhas = 0; const ok = (c, txt) => { console.log((c ? 'ok   ' : 'FALHA') + ' ' + txt); if (!c) falhas++; };
(async () => {
  await new Promise((r) => srv.listen(8765, '127.0.0.1', r));
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pend = {}, erros = [];
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
    if (d.method == 'Runtime.exceptionThrown') erros.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); });
  const cmd = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (e) => (await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
  const shot = async (nome) => { if (!out) return; const s = await cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, nome), Buffer.from(s.result.data, 'base64')); };
  const esperaAnalise = async () => { for (let i = 0; i < 60; i++) { await sleep(250); if (await ev(`!!(__P.st.A&&!/Analisando/.test(document.getElementById('msg').textContent))`)) return; } };
  await cmd('Page.enable'); await cmd('Runtime.enable');
  const csp = await require('./csp.js')(ws, cmd);
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1000, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cmd('Page.navigate', { url: 'http://127.0.0.1:8765/partitura-violao/' }); await sleep(2500); await esperaAnalise();
  ok(await ev(`__P.st.demo===true`), 'perfil novo abre na demo');
  ok(await ev(`document.getElementById('recX').hidden`), 'Cancelar escondido fora da gravação');

  // 1) Cancelar: grava 2 s e cancela. A demo continua e nada é guardado.
  await ev(`document.getElementById('rec').click()`); await sleep(2000);
  ok(await ev(`!document.getElementById('recX').hidden`), 'Cancelar aparece durante a gravação');
  await shot('t8-gravando.png');
  await ev(`document.getElementById('recX').click()`); await sleep(400);
  ok(await ev(`__P.st.demo===true&&/cancelada/.test(document.getElementById('msg').textContent)`), 'cancelar mantém a folha e avisa');
  ok(await ev(`document.getElementById('recX').hidden&&document.getElementById('live').hidden`), 'painel ao vivo some ao cancelar');
  ok(await ev(`(async()=>{await new Promise(r=>setTimeout(r,300));return (await new Promise(r=>{const q=indexedDB.open('partitura');q.onsuccess=()=>{const d=q.result;if(!d.objectStoreNames.contains('meta'))return r(0);const g=d.transaction('meta').objectStore('meta').count();g.onsuccess=()=>r(g.result)};q.onerror=()=>r(-1)}))})()`) === 0, 'nada guardado depois de cancelar');

  // 2) Grava ~6 s e para: vira a gravação guardada
  await ev(`document.getElementById('rec').click()`); await sleep(7000);
  await ev(`document.getElementById('rec').click()`); await sleep(800); await esperaAnalise();
  const ttl = await ev(`document.getElementById('ttl').textContent`);
  ok(await ev(`__P.st.gravado===true&&!__P.st.demo`), 'parar gera a folha da gravação: ' + ttl);
  const n0 = await ev(`__P.st.buf.length`);
  // corrige o 1º acorde pelo diálogo (como o tio faria)
  await ev(`document.querySelector('#score .hit').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(200);
  await ev(`document.querySelector('#pkR button[data-r="2"]').click()`); await ev(`document.getElementById('pk').close('ok')`); await sleep(500);
  const ch0 = await ev(`JSON.stringify(__P.st.A.bars.map(b=>b.ch))`);
  ok(await ev(`__P.st.edits>0`), 'acorde corrigido');

  // 3) Recarrega a página (o que o Android faz ao voltar do WhatsApp): a gravação volta, com a correção
  await cmd('Page.reload'); await sleep(2500); await esperaAnalise(); await sleep(300);
  ok(await ev(`!__P.st.demo&&document.getElementById('ttl').textContent`) === ttl, 'depois de recarregar abre a última gravação');
  ok(await ev(`/última gravação/.test(document.getElementById('msg').textContent)`), 'avisa que abriu a última gravação: ' + await ev(`document.getElementById('msg').textContent`));
  ok(await ev(`__P.st.buf.length`) === n0, 'áudio com o mesmo tamanho');
  ok(await ev(`JSON.stringify(__P.st.A.bars.map(b=>b.ch))`) === ch0, 'acordes (com a correção) iguais aos de antes');
  ok(await ev(`__P.st.gravado===true&&!document.getElementById('shr').disabled`), 'Compartilhar ligado na gravação reaberta');

  // 4) Lista de gravações
  await ev(`document.getElementById('gvBtn').click()`); await sleep(400);
  ok(await ev(`document.querySelectorAll('#gvL .gvI').length`) === 1, 'lista mostra 1 gravação');
  ok(await ev(`document.querySelector('#gvL .gvO').getAttribute('aria-current')`) === 'true', 'a da tela está marcada');
  await shot('t8-lista.png');
  await ev(`document.getElementById('gvDemo').click()`); await sleep(300); await esperaAnalise();
  ok(await ev(`__P.st.demo===true`), '"Ver o exemplo" abre a demo');
  await ev(`document.getElementById('gvBtn').click()`); await sleep(400);
  await ev(`document.querySelector('#gvL .gvO').click()`); await sleep(300); await esperaAnalise();
  ok(await ev(`!__P.st.demo&&document.getElementById('ttl').textContent`) === ttl, 'abrir pela lista volta a gravação');

  // 5) Compartilhar: o clique pelo CDP não conta como gesto do usuário, então o Web Share (quando existe) recusa com
  // NotAllowedError, e sem Web Share o app baixa direto. Nos dois casos tem que baixar, com nome limpo e explicando.
  await ev(`document.getElementById('shr').click()`); await sleep(400);
  const m5 = await ev(`document.getElementById('msg').textContent`);
  ok(/(baixado: |Baixei o arquivo )Gravacao-de-\d\d\d\d\.wav/.test(m5), 'compartilhar sem conseguir baixa o arquivo, com nome limpo: ' + m5);

  // 6) Limite de 8: guarda mais 9 gravações curtas pelo mesmo caminho do app (gvNovo); sobram 8
  for (let i = 0; i < 9; i++) await ev(`(async()=>{document.getElementById('ttl').textContent='Teste ${i}';const x=new Float32Array(22050*2);for(let k=0;k<x.length;k++)x[k]=Math.sin(k*.05)*.3;await __P.gvNovo(x,true)})()`);
  await sleep(300);
  ok(await ev(`__P.gvList().then(L=>L.length)`) === 8, 'guarda só as últimas 8');
  ok(await ev(`__P.gvList().then(L=>L.some(m=>m.ttl==${JSON.stringify(ttl)}))`) === false, 'a mais antiga saiu');

  // 7) Apagar pela lista
  await ev(`window.confirm=()=>true;document.getElementById('gv').open||document.getElementById('gvBtn').click()`); await sleep(400);
  await ev(`document.querySelector('#gvL .gvI button:last-child').click()`); await sleep(500);
  ok(await ev(`document.querySelectorAll('#gvL .gvI').length`) === 7, 'apagar pela lista tira 1');

  // 8) Entrada de som: depois de liberar o microfone a lista mostra os nomes; a gravação diz por onde o som entra;
  // entrada que sumiu (cabo desligado) volta para a padrão com aviso
  await ev(`document.getElementById('gv').close()`);
  const ops = await ev(`[...document.getElementById('inSel').options].map(o=>o.value?o.textContent:'(padrão)')`);
  ok(ops.length >= 2 && ops.slice(1).every((t) => !/libere/.test(t)), 'lista de entradas com nomes: ' + ops.join(' / '));
  await ev(`(()=>{const s=document.getElementById('inSel');s.value=s.options[1].value;s.dispatchEvent(new Event('change'))})()`);
  ok(await ev(`localStorage.getItem('partitura.in')===document.getElementById('inSel').options[1].value`), 'escolha guardada no aparelho');
  await ev(`document.getElementById('rec').click()`); await sleep(1500);
  ok(/Som entrando por: /.test(await ev(`document.getElementById('msg').textContent`)), 'gravação diz por onde o som entra: ' + (await ev(`document.getElementById('msg').textContent`)).split('Som entrando por: ')[1]);
  await ev(`document.getElementById('recX').click()`); await sleep(300);
  await ev(`localStorage.setItem('partitura.in','id-que-nao-existe')`); await cmd('Page.reload'); await sleep(2500); await esperaAnalise();
  ok(await ev(`document.getElementById('inSel').value`) === 'id-que-nao-existe', 'entrada guardada aparece mesmo desligada');
  await ev(`document.getElementById('rec').click()`); await sleep(1500);
  ok(await ev(`!document.getElementById('recX').hidden`) && /não está ligada agora|Som entrando/.test(await ev(`document.getElementById('msg').textContent`)), 'entrada sumida: grava pela padrão');
  ok(await ev(`localStorage.getItem('partitura.in')`) === '', 'e volta a escolha para a padrão');
  await ev(`document.getElementById('recX').click()`); await sleep(300);

  ok(erros.length == 0, 'sem erros de JS na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
  if (csp.relata()) falhas++;
  console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO OK');
  ws.close(); srv.close(); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
