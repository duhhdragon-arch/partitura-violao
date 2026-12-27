// Service worker do Partitura: deixa o app abrir sem internet (igreja, ensaio, lugar sem sinal).
//
// Estratégia:
// - Código do app (index.html, css/, js/): "rede primeiro". Com internet, sempre pega a versão nova;
//   sem internet (ou se a rede demorar mais de 4 s), usa a cópia guardada. Por isso não é preciso
//   mudar o CACHE a cada atualização do app. Desde 30/11/2026 o app tem vários arquivos: se só a
//   página fosse "rede primeiro", o celular podia juntar um index.html novo com um js/app.js velho
//   e quebrar. Pede com cache:'no-cache' para o navegador conferir com o servidor (ETag) em vez de
//   usar a cópia do cache HTTP (o GitHub Pages deixa guardar por 10 min).
// - Fontes, ícone e manifest: "cache primeiro" (quase nunca mudam).
//
// ATENÇÃO: o Repertório Palco está no MESMO origin (duhhdragon-arch.github.io) e o CacheStorage é
// por origin, não por pasta. Por isso cada app só apaga caches com o PRÓPRIO prefixo.
// Mudar CACHE quando a lista ARQUIVOS mudar (arquivo novo ou removido) e SEMPRE que algo em bp/ mudar:
// o leitor de notas (bp/) é guardado na primeira vez que a Melodia abre e depois vem só do cache
// ("cache primeiro", ignorando ?v=), então sem trocar CACHE o aparelho continua com a versão velha.
const PREFIXO = 'partitura-';
const CACHE = PREFIXO + 'v20';
const ARQUIVOS = [
  './', './css/app.css', './js/app.js', './js/estado.js', './js/harmonia.js', './js/dsp.js',
  './js/ritmo.js', './js/melodia.js', './js/analise.js', './js/lp-worklet.js',
  './js/dom.js', './js/sintese.js', './js/pauta.js', './js/braco.js', './js/gravar.js', './js/bateria.js', './js/guardar.js', './js/afinador.js', './js/looper.js', './js/lpsalva.js', './js/novidades.js', './js/tema.js', './js/vinheta.js', './js/ouvido.js', './js/progr.js', './js/midi.js', './js/midiler.js', './js/midientra.js', './js/musicxml.js', './js/voz.js',
  './manifest.json', './icon.svg', './fonts.css',
  './fonts/archivo-latin.woff2', './fonts/archivo-latin-ext.woff2',
  './fonts/inter-latin.woff2', './fonts/inter-latin-ext.woff2',
  './fonts/noto-music-music.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(
    ks.filter((k) => k.startsWith(PREFIXO) && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

const comPrazo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), ms))]);

// Rede primeiro, guardando a cópia em `chave` (sem ?v= e afins)
const redePrimeiro = (url, chave) => (async () => {
  const c = await caches.open(CACHE);
  const rede = fetch(url, { cache: 'no-cache', credentials: 'same-origin' })
    .then((r) => { if (r.ok) c.put(chave, r.clone()); return r; });
  try { return await comPrazo(rede, 4000); } catch {
    return (await c.match(chave)) || rede; // sem cópia guardada: espera a rede mesmo
  }
})();

self.addEventListener('fetch', (e) => {
  const req = e.request;
  // Só cuida do que é deste app: GET, mesmo origin e dentro da pasta dele
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const u = new URL(req.url);
  const rel = u.pathname.slice(new URL(self.registration.scope).pathname.length);

  if (req.mode === 'navigate' || rel === '' || rel === 'index.html') {
    e.respondWith(redePrimeiro(req.url, './'));
    return;
  }
  if (/^(css|js)\//.test(rel)) {
    e.respondWith(redePrimeiro(u.origin + u.pathname, './' + rel));
    return;
  }

  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok) c.put(req, r.clone());
    return r;
  }));
});
