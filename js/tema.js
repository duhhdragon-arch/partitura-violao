// Tema de cores (23/12/2026, ideia do autor; os mesmos nomes do Corda Viva). Script comum, não módulo, no <head>: roda antes do
// primeiro desenho, senão a tela piscaria na cor errada. As cores ficam no começo do css/app.css (:root[data-tema=...]).
// Segurança: o localStorage pode ser mexido por fora (e é dividido com o Repertório Palco, mesmo origin), então só vale nome
// desta lista (allowlist). 'auto' = segue o aparelho, como sempre foi.
(function(){
 'use strict';
 var CH='partitura.tema',TEMAS=['auto','claro','escuro','madeira','neon'],raiz=document.documentElement,atual='auto';
 try{var v=localStorage.getItem(CH);if(TEMAS.indexOf(v)>=0)atual=v}catch(e){}
 function aplica(){raiz.setAttribute('data-tema',atual);if(!document.body)return;
  document.querySelectorAll('#tema button').forEach(function(b){b.setAttribute('aria-pressed',String(b.value===atual))});
  var m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(document.body).backgroundColor} // barra do celular na cor do fundo
 aplica();
 matchMedia('(prefers-color-scheme: dark)').addEventListener('change',aplica);
 document.addEventListener('DOMContentLoaded',function(){aplica();
  document.getElementById('tema').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||TEMAS.indexOf(b.value)<0)return;
   atual=b.value;try{localStorage.setItem(CH,atual)}catch(err){}aplica()})});
})();
