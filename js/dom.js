// Atalhos de tela usados por todos os módulos.

// Proteção contra clickjacking (30/11/2026): se outro site abrir o app dentro de um iframe (para fazer alguém clicar em
// Gravar sem perceber, por exemplo), a página fica escondida e sem clique (CSS html.moldura) e só aparece um link para
// abrir o app direto. O jeito certo seria o cabeçalho frame-ancestors, mas o GitHub Pages não deixa mandar cabeçalho e a
// CSP em <meta> não aceita essa regra. Não apaga nada: o resto do app inicia normal, só invisível.
if(typeof window!='undefined'&&window.top!==window.self){document.documentElement.classList.add('moldura');const a=document.createElement('a');a.id='moldura';a.href=location.href;a.target='_blank';a.rel='noopener';a.textContent='Este app foi aberto dentro de outro site. Toque aqui para abrir o Partitura direto.';document.body.append(a)}


export const $=id=>document.getElementById(id);
// Reinicia uma animação curta de CSS (o reflow no meio faz o navegador "esquecer" a anterior)
export function pop(e){e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}
