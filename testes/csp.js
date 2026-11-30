// Content-Security-Policy nos testes do Chrome: junta toda violação, em qualquer carregamento da página (um
// "binding" do DevTools sobrevive às recargas, um listener comum não). Chamar antes do primeiro Page.navigate.
// Uso: const csp = await require('./csp.js')(ws, cmd);  ...  no fim: csp.relata() (devolve quantos bloqueios INESPERADOS)
// Esperado: o TensorFlow.js (bp/tf.min.js) traz o Long.js, que tenta compilar um WebAssembly minúsculo só para
// acelerar inteiros de 64 bits, dentro de try/catch, e cai na versão em JavaScript se não der. A política não libera
// 'wasm-unsafe-eval' de propósito; a Melodia sai igual (teste6, 30/11/2026).
const ESPERADOS = [/^script-src wasm-eval \S*\/bp\/tf\.min\.js:/];
module.exports = async (ws, cmd) => {
  const v = [];
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.method === 'Runtime.bindingCalled' && d.params.name === '__csp') v.push(d.params.payload);
  });
  await cmd('Runtime.addBinding', { name: '__csp' });
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source:
    "addEventListener('securitypolicyviolation',e=>{try{__csp(e.violatedDirective+' '+(e.blockedURI||'')+' '+(e.sourceFile||'')+':'+e.lineNumber)}catch(_){}})" });
  return { v, relata: () => {
    const u = [...new Set(v)], ruins = u.filter((x) => !ESPERADOS.some((r) => r.test(x)));
    console.log(ruins.length ? 'CSP BLOQUEOU: ' + ruins.join(' | ') : 'CSP: nenhum bloqueio inesperado' + (u.length ? ' (esperado: wasm do tf.min.js)' : ''));
    return ruins.length;
  } };
};
