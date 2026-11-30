// Atalhos de tela usados por todos os módulos.


export const $=id=>document.getElementById(id);
// Reinicia uma animação curta de CSS (o reflow no meio faz o navegador "esquecer" a anterior)
export function pop(e){e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}
