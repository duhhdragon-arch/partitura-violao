// SERVICE WORKER DE EMERGÊNCIA do Partitura. Não é usado no dia a dia: fica guardado aqui, fora da raiz.
//
// Quando usar: se um dia for publicada uma versão quebrada ou comprometida e os celulares continuarem presos nela por
// causa do cache do modo offline.
// Como usar: copiar este arquivo POR CIMA do sw.js da raiz e publicar. Cada aparelho, ao abrir o app, baixa o sw.js novo
// (o navegador confere o sw.js a cada abertura, sem cache HTTP), apaga o cache do offline e se desregistra.
// Para voltar ao normal: restaurar o sw.js de verdade (git checkout do anterior), TROCAR o CACHE (vN+1) e publicar.
//
// O que ele faz: apaga só os caches com o prefixo 'partitura-' (nunca os do outro app, que está no mesmo origin) e se
// desregistra. NÃO mexe no IndexedDB nem no localStorage: gravações, músicas, setlists e preferências ficam.
// Não força recarregar a página: o app registra o sw.js toda vez que abre, e recarregar daqui faria um loop
// (registra, apaga, recarrega, registra...). Sem fetch handler, tudo vem da rede enquanto ele estiver publicado.
const PREFIXO = 'partitura-';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIXO)) await caches.delete(k);
  await self.registration.unregister();
})()));
