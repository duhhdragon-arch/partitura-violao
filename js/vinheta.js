// Vinheta do estúdio Dragon Ventura (09/12/2026, pedido do autor: todo app nosso abre com ela).
// Port da versão Flutter (diario_de_bordo/lib/abertura_estudio.dart), que veio do Surto (surto/scripts/abertura.gd).
// Dragão em pixel art desenhado em código, nome com glitch e "S T U D I O S". Nada vem de fora (a CSP não muda).
// Para não atrasar quem abre o app para tocar: 2 s (o original tem 3), só uma vez por sessão (sessionStorage),
// um toque ou tecla pula, e com "reduzir animações" do aparelho mostra o desenho parado e some.
// Script clássico no <head> (não módulo): marca <html class="vin"> antes de a página aparecer, sem piscar o app.
// window.vinFim: promessa que resolve quando a vinheta sai (as Novidades esperam por ela; a janela delas ficaria por cima).
(function () {
  'use strict';
  var CH = 'partitura.vinheta', html = document.documentElement, mostra = false;
  try {
    mostra = window.top === window && !/[?&]semvinheta\b/.test(location.search) && sessionStorage.getItem(CH) !== '1';
  } catch (e) { mostra = false; }
  var fim, calmo; window.vinFim = new Promise(function (r) { fim = r; });
  // vinCalmo (09/12/2026, travadinha no celular): resolve quando o desenho já está completo (~1,1 s). O app deixa para esse
  // momento a conta pesada da abertura (~1 s de processador num celular lento: montar a demonstração ou a última gravação).
  // Se o processador parar ali, a imagem já está pronta e parada; antes, a animação congelava no meio.
  window.vinCalmo = new Promise(function (r) { calmo = r; });
  if (!mostra) { fim(); calmo(); return; }
  html.classList.add('vin');

  var DUR = 2.0, ESC = 3.0 / DUR; // linha do tempo do original (3 s) comprimida
  var FUNDO = '#0d1217';
  // Cada letra é um pixel: # corpo, d sombra, s espinhos, h chifre, o olho, n narina, w dentes, m boca, f fogo, y miolo do fogo
  var DR = [
    '..........h................',
    '.........hh....h...........',
    '........hh....hh...........',
    '.......########............',
    '......##########...........',
    '.....###o########..........',
    '....s##############........',
    '....s###############n......',
    '...s#################......',
    '...s#####wmwmwmwmw.........',
    '..s######mmmmmmmmm.fyyff...',
    '..s######mwmwmwmwm.ffyyyff.',
    '..s################.fyff...',
    '.s#######dddddddddd........',
    '.s########.................',
    's#########.................',
    '##########d................'];
  var COR = { '#': [230, 64, 56], d: [140, 26, 31], h: [242, 217, 179], o: [255, 230, 51], f: [255, 128, 26],
    y: [255, 230, 77], s: [255, 153, 51], n: [89, 13, 20], w: [247, 242, 230], m: [64, 8, 15] };
  // Ordem em que os pixels nascem: embaralhada, mas sempre a mesma (semente fixa 2026, como no Godot)
  var sem = 2026, rnd = function () { sem = (sem * 1103515245 + 12345) % 2147483648; return sem / 2147483648; };
  var NASCE = []; DR.forEach(function (l) { for (var i = 0; i < l.length; i++) NASCE.push(rnd() * 0.7); });
  var rgb = function (c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  var cl = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };

  function desenha(g, W, H, t) {
    g.fillStyle = FUNDO; g.fillRect(0, 0, W, H);
    var cols = 27, lins = 17, px = Math.floor(Math.min(W * 0.62 / cols, H * 0.4 / lins, 16)) || 1;
    var ox = Math.round((W - cols * px) / 2), oy = Math.round(H * 0.42 - lins * px), k = 0;
    // 1) os pixels aparecem e crescem; o fogo entra depois e tremula
    for (var li = 0; li < lins; li++) for (var co = 0; co < DR[li].length; co++, k++) {
      var ch = DR[li][co]; if (ch === '.' || t < NASCE[k]) continue;
      var c = COR[ch];
      if (ch === 'f' || ch === 'y') {
        if (t < 0.9) continue;
        var q = 0.5 + 0.5 * Math.sin(t * 25 + co);
        c = [c[0] + (255 - c[0]) * q, c[1] + (51 - c[1]) * q, c[2] + (26 - c[2]) * q].map(Math.round);
      }
      var tam = px * cl((t - NASCE[k]) / 0.15);
      g.fillStyle = rgb(c, 1); g.fillRect(ox + co * px + (px - tam) / 2, oy + li * px + (px - tam) / 2, tam, tam);
    }
    // 2) nome com glitch: ciano e vermelho deslocados que se juntam no branco
    var fs = Math.min(W * 0.085, 46), yN = oy + lins * px + px * 2.2 + fs;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (t > 0.8) {
      var a = cl((t - 0.8) / 0.3), tr = (t < 1.3 || t % 1.1 < 0.06) ? fs * 0.125 * Math.sin(t * 90) : 0;
      g.font = '800 ' + fs + 'px Archivo, "Arial Black", sans-serif';
      if ('letterSpacing' in g) g.letterSpacing = (fs * 0.06) + 'px';
      g.fillStyle = 'rgba(51,204,255,' + a * 0.8 + ')'; g.fillText('DRAGON VENTURA', W / 2 + tr + fs * 0.06, yN + fs * 0.05);
      g.fillStyle = rgb(COR['#'], a); g.fillText('DRAGON VENTURA', W / 2 - tr, yN);
      g.fillStyle = 'rgba(255,255,255,' + a * 0.9 + ')'; g.fillText('DRAGON VENTURA', W / 2, yN);
    }
    // 3) "S T U D I O S" entre dois traços
    if (t > 1.2) {
      var a2 = cl((t - 1.2) / 0.4), fs2 = fs * 0.47, y2 = yN + fs * 0.95;
      g.font = '600 ' + fs2 + 'px Inter, Arial, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '0px';
      g.fillStyle = 'rgba(191,217,230,' + a2 + ')'; g.fillText('S T U D I O S', W / 2, y2);
      var larg = g.measureText('S T U D I O S').width, gap = larg / 2 + fs2 * 0.8, comp = fs2 * 3.2, yl = y2 - fs2 * 0.35;
      g.strokeStyle = 'rgba(230,64,56,' + a2 + ')'; g.lineWidth = 2.5; g.beginPath();
      g.moveTo(W / 2 - gap - comp, yl); g.lineTo(W / 2 - gap, yl); g.moveTo(W / 2 + gap, yl); g.lineTo(W / 2 + gap + comp, yl); g.stroke();
    }
  }

  function inicia() {
    var el = document.createElement('div'); el.id = 'vin'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Dragon Ventura Studios');
    var cv = document.createElement('canvas'); el.appendChild(cv); document.body.appendChild(el);
    var g = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0;
    var mede = function () { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false; };
    mede(); addEventListener('resize', mede);
    var parado = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now(), saiu = false;
    function sai() {
      if (saiu) return; saiu = true;
      try { sessionStorage.setItem(CH, '1'); } catch (e) {}
      removeEventListener('resize', mede); html.classList.remove('vin'); el.classList.add('sai');
      calmo(); setTimeout(function () { el.remove(); fim(); }, parado ? 150 : 350);
    }
    // toque ou tecla pula (o toque não "atravessa" para o botão de baixo: a vinheta consome o pointerdown)
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); sai(); });
    addEventListener('keydown', function k() { removeEventListener('keydown', k, true); sai(); }, true);
    if (parado) { desenha(g, W, H, 3); calmo(); setTimeout(sai, 1200); return; }
    // Espera o navegador "respirar" antes de começar (3 quadros seguidos sem engasgo, no máximo 0,9 s): no celular lento,
    // o começo do carregamento (montar a página, ler os módulos) dá travadas de ~300 ms que cortariam o dragão nascendo.
    var ini = t0, ant = t0, bons = 0;
    (function quadro(agora) {
      if (saiu) return;
      if (bons < 3) {
        bons = agora - ant < 40 ? bons + 1 : 0; ant = agora;
        if (bons < 3 && agora - ini < 900) { desenha(g, W, H, 0); requestAnimationFrame(quadro); return; }
        bons = 3; t0 = agora;
      }
      var t = (agora - t0) / 1000;
      desenha(g, W, H, Math.max(0, t) * ESC);
      if (t >= 1.1) calmo(); // tudo já apareceu (dragão, nome e STUDIOS)
      if (t >= DUR) sai(); else requestAnimationFrame(quadro);
    })(t0);
  }
  if (document.fonts && document.fonts.load) { document.fonts.load('800 40px Archivo'); document.fonts.load('600 20px Inter'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicia); else inicia();
})();
