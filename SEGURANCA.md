# Modelo de ameaças do Ouvido Fino

Este documento descreve o que o Ouvido Fino protege, contra o quê, como e o que ainda fica em aberto. Segue as quatro perguntas do [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/): *no que estamos trabalhando? o que pode dar errado? o que fazemos a respeito? fizemos um bom trabalho?* As ameaças estão organizadas por [STRIDE](https://learn.microsoft.com/pt-br/azure/security/develop/threat-modeling-tool-threats) (falsificação de identidade, adulteração, repúdio, vazamento de informação, negação de serviço, elevação de privilégio).

Revisado em 14/12/2026. Vale para o código desta pasta, publicado em https://duhhdragon-arch.github.io/partitura-violao/.

## 1. No que estamos trabalhando

Um app web estático (HTML, CSS e módulos JavaScript, sem build) servido pelo GitHub Pages. Ele escuta um instrumento pelo microfone, ou abre um arquivo de áudio, e escreve a partitura. **Não há servidor nosso, conta de usuário nem banco de dados remoto.** Todo o processamento (FFT, detecção de acordes, leitor de notas por IA) roda no navegador.

### O que vale proteger

| Ativo | Onde fica | Por que importa |
|---|---|---|
| Áudio do microfone (voz, música) | Memória da aba; gravações no IndexedDB do aparelho | Voz é dado pessoal (LGPD) |
| Gravações, loops e projetos | IndexedDB `partitura` (só no aparelho) | Trabalho de quem usa |
| Preferências e históricos | `localStorage` com prefixo `partitura.*` | Integridade do app |
| O próprio código publicado | Repositório no GitHub → GitHub Pages | Quem altera o código controla o que roda no celular de todos |
| A confiança de quem usa | A promessa "o áudio não sai do aparelho" | Se for quebrada, o app perde o motivo de existir |

### Fronteiras de confiança

```
 [Conta GitHub do autor] --push--> [GitHub Pages] --HTTPS--> [Navegador de quem usa]
                                                                 |
              entradas não confiáveis -------------------------->|
              - arquivo de áudio/vídeo/.zip escolhido            |
              - dados já guardados no aparelho (podem ter        |
                sido adulterados por extensão ou outro app       |
                do mesmo endereço)                               |
              - outro site tentando abrir o app num iframe       |
                                                                 v
                                     [Microfone]  [IndexedDB/localStorage]
```

Tudo o que atravessa uma seta de "entrada não confiável" é tratado como suspeito: validado, limitado em tamanho e escrito na tela só como texto.

## 2. O que pode dar errado (STRIDE) e 3. o que fazemos a respeito

### S: falsificação de identidade

| Ameaça | Controle | Situação |
|---|---|---|
| Outro site abre o app num iframe invisível e induz a pessoa a tocar em "Gravar" (*clickjacking*) | Aberto dentro de um iframe de outra origem, o app esconde tudo e mostra só um link para abrir direto (`js/dom.js`, `html.moldura`) | Testado com uma página "atacante" em outra origem |
| Página falsa imitando o app | Fora do nosso controle; o endereço é sempre `duhhdragon-arch.github.io` com HTTPS | Risco aceito |

### T: adulteração

| Ameaça | Controle | Situação |
|---|---|---|
| Alguém altera o código no repositório | 2FA na conta do autor; *push protection* de segredos; mudanças revisadas pelo autor antes do push | Ver seção 5 |
| Biblioteca de terceiros comprometida (cadeia de suprimentos) | Só uma dependência (`bp/`: TensorFlow.js 3.21.0 + modelo Basic Pitch), versão fixa, baixada com verificação de integridade do npm, **hospedada aqui** (nada de CDN), hash SHA-256 anotado | Atualização só manual, lendo o que mudou |
| Cache offline preso numa versão quebrada ou comprometida | Service worker com "rede primeiro" para o código; `emergencia/sw.js` pronto para apagar o cache e se desregistrar sem tocar nas gravações | Testado |
| Dados guardados no aparelho adulterados (extensão, outro app do mesmo endereço) | Tudo o que é lido do `localStorage`/IndexedDB passa por validação de tipo, faixa e chave (`lpValida`, `ouLe`, `vzValida`, `pedValida`, `ntValida`…); chaves como `__proto__` são recusadas | Testado com dados envenenados (HTML, números absurdos, `__proto__`) |

### R: repúdio

Não se aplica: não há contas, transações nem ações entre pessoas. Nenhum log é coletado.

### I: vazamento de informação

| Ameaça | Controle | Situação |
|---|---|---|
| O áudio ir para algum servidor | Nenhuma requisição externa: fontes, modelo de IA e código servidos pelo próprio site; a CSP (`default-src 'self'`) bloqueia qualquer envio para outro endereço | Conferido listando os recursos carregados (nenhum fora da origem) |
| Visitante identificado por terceiros (IP mandado ao Google Fonts, por exemplo) | Fontes baixadas e servidas daqui desde 25/11/2026 | — |
| Microfone esquecido ligado | Afinador, looper, treino de ouvido e "Tom para a minha voz" param as trilhas ao fechar, ao trocar de aba e com a página em segundo plano | Testado (estado `ended` das trilhas) |
| Gravações lidas por quem pega o aparelho | IndexedDB não é criptografado; protegido só pelo bloqueio do aparelho | Risco aceito e explicado na tela ("fica só neste aparelho") |
| Outro app no mesmo endereço (`duhhdragon-arch.github.io`) lendo os dados | Os dois apps do autor dividem a origem; chaves e caches com prefixo, e cada app só apaga o que é seu | Risco aceito: os dois são do mesmo autor |

### D: negação de serviço

| Ameaça | Controle | Situação |
|---|---|---|
| Arquivo enorme ou longo travando a aba | Limites antes de ler: 60 MB, 10 min (conferido no cabeçalho do WAV antes de decodificar), 16 arquivos por vez, 64 camadas | Testado com 61 MB e WAV de 11 min |
| "Zip bomb" | O importador só aceita `.zip` sem compressão (o formato que o próprio app gera): nada é descompactado. Até 32 entradas, soma ≤ 60 MB, CRC-32 conferido | Testado com zip comprimido, 33 entradas e CRC errado |
| Áudio comprimido muito longo (MP3/Opus de taxa baixa) | O navegador decodifica antes de o app ver a duração | **Risco residual**: no pior caso a aba trava; nada sai do aparelho |

### E: elevação de privilégio

| Ameaça | Controle | Situação |
|---|---|---|
| XSS: um nome de arquivo, título de música, ou nome de projeto virar código | Textos de fora entram na página só por `textContent`/`setAttribute`; CSP `script-src 'self'` sem `unsafe-inline` nem `unsafe-eval` (script injetado, `onclick` e `onerror` não rodam) | Testado com `<img onerror>` e `<b>` em nomes de projeto, arquivo e dados guardados |
| Caminho do zip escapando da pasta (`../../`) | Só o nome final é usado, entradas com `..` são puladas e nada é gravado em disco | Testado |
| Estilo injetado | `style-src-elem 'self'` bloqueia `<style>` injetado | Testado |
| Permissão de microfone usada sem a pessoa saber | O navegador pede a permissão; o app só liga o microfone depois de um toque num botão | — |
| Site mexendo no teclado MIDI (sysex pode regravar o firmware) | Acesso pedido com `sysex: false`, só leitura, depois de um toque; portas abertas só durante a gravação; mensagens e nome do teclado tratados como não confiáveis | Testado com teclado simulado (teste39 e teste40) |

## 4. Riscos que sobram (aceitos e conhecidos)

1. **CSP por `<meta>`, não por cabeçalho.** O GitHub Pages não deixa mandar cabeçalhos HTTP. Por isso não há `frame-ancestors` (substituído pela proteção em JavaScript do item S), nem `Permissions-Policy`, nem HSTS próprio. Com domínio próprio atrás de um CDN, viram cabeçalhos de verdade.
2. **`style-src 'unsafe-inline'` para atributos `style`.** A partitura usa `style=` no SVG. Não permite rodar código, mas permite mudar a aparência se algum HTML fosse injetado (o que a escrita por `textContent` já evita).
3. **O WebAssembly do Long.js** (dentro do TensorFlow.js) é bloqueado de propósito pela CSP; a biblioteca cai no JavaScript e a Melodia sai igual. Os testes tratam esse bloqueio como o único esperado.
4. **Decodificação de áudio comprimido** sem limite de duração prévio (item D).
5. **Dados no aparelho sem criptografia** (item I).
6. **Conta do GitHub como ponto único de falha.** Quem controlar a conta publica o código que roda no celular de todos. É o ativo mais valioso; ver a seção 5.

## 5. Fizemos um bom trabalho?

Como conferimos:

- **Testes automatizados de ataque** no Chrome (DevTools Protocol): dados envenenados no `localStorage`/IndexedDB, nomes com HTML, arquivos e zips maliciosos, iframe de outra origem. Os testes 8, 11, 16, 17, 19, 20, 21 e 23 terminam conferindo que **nenhuma** violação inesperada de CSP aconteceu (`testes/csp.js`).
- **Revisão de cada mudança** que lida com entrada de fora: validar ao ler, limitar antes de processar, escrever como texto.
- **Conta e repositório** (conferido pela API do GitHub em 14/12/2026): *secret scanning* e *push protection* ligados (um push com chave ou senha é recusado) e relato privado de vulnerabilidade ligado. Nada de segredo no código: o app não tem nenhum. O 2FA da conta é conferido pelo autor nas configurações da conta (a API não mostra).

### Se o app ganhar servidor (ideia futura de "sala online")

O modelo muda bastante, e estas regras valem desde o primeiro dia:

- só a chave pública no app; a chave de serviço nunca no cliente;
- toda regra de acesso no banco (*Row Level Security*); esconder um botão na tela não protege nada;
- links de arquivo assinados e com prazo; código de sala longo, aleatório e com expiração;
- voz é dado pessoal: consentimento explícito, apagar a conta apaga tudo, prazo de guarda definido (LGPD).

## Como relatar um problema de segurança

Abra um relato privado pela aba **Security → Report a vulnerability** do repositório no GitHub. Por favor, não abra uma *issue* pública com detalhes antes da correção.
