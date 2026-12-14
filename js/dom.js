// Atalhos de tela usados por todos os módulos.

// Proteção contra clickjacking (30/11/2026): se outro site abrir o app dentro de um iframe (para fazer alguém clicar em
// Gravar sem perceber, por exemplo), a página fica escondida e sem clique (CSS html.moldura) e só aparece um link para
// abrir o app direto. O jeito certo seria o cabeçalho frame-ancestors, mas o GitHub Pages não deixa mandar cabeçalho e a
// CSP em <meta> não aceita essa regra. Não apaga nada: o resto do app inicia normal, só invisível.
if(typeof window!='undefined'&&window.top!==window.self){document.documentElement.classList.add('moldura');const a=document.createElement('a');a.id='moldura';a.href=location.href;a.target='_blank';a.rel='noopener';a.textContent='Este app foi aberto dentro de outro site. Toque aqui para abrir o Partitura direto.';document.body.append(a)}


export const $=id=>document.getElementById(id);
// Ajuda que só aparece quando pedida (14/12/2026, autor: "as descrições ocupam um espaço muito grande, deixando os botões
// meio perdidos"; no celular do tio, com a fonte grande do sistema, o texto do Treino de ouvido enchia a tela). Todo
// texto de "como funciona" tem a classe .ajd: começa escondido e um botão "?" no título do cartão (h2) ou da janela (h3)
// mostra e esconde todos os .ajd daquele cartão. O texto do título vai para um <span> que herda o id do título: o JS que
// troca o título (lpT, com o nome do projeto) e o aria-labelledby das janelas continuam apontando só para o texto.
export function ajudas(){document.querySelectorAll('.card,dialog').forEach((c,i)=>{
 const ps=[...c.querySelectorAll('.ajd')].filter(p=>p.closest('.card,dialog')===c),h=c.querySelector('h2,h3');if(!ps.length||!h||h.querySelector('.ajdB'))return;
 const t=document.createElement('span');t.append(...h.childNodes);if(h.id){t.id=h.id;h.removeAttribute('id')}h.append(t);
 ps.forEach((p,j)=>{p.hidden=true;if(!p.id)p.id='ajd'+i+'_'+j});
 const b=document.createElement('button');b.type='button';b.className='ajdB';b.title='Como funciona';b.setAttribute('aria-expanded','false');
 b.setAttribute('aria-controls',ps.map(p=>p.id).join(' '));b.setAttribute('aria-label','Como funciona: '+t.textContent.trim());b.textContent='?';
 b.addEventListener('click',e=>{e.preventDefault();const abre=ps[0].hidden;ps.forEach(p=>{p.hidden=!abre});b.setAttribute('aria-expanded',abre)});h.append(b)})}
if(typeof document!='undefined'&&document.querySelectorAll)ajudas();
// Reinicia uma animação curta de CSS (o reflow no meio faz o navegador "esquecer" a anterior)
export function pop(e){e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}
