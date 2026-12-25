# Ouvido Fino: teclado, violão, guitarra, voz e baixo para a partitura

Toque teclado (piano, órgão, strings, pad) ou violão perto do microfone, ou envie uma gravação, e a página escreve a cifra numa pauta: andamento, tom, compassos e acordes. O modo Melodia escreve as notas, inclusive várias ao mesmo tempo (as duas mãos do piano, o acorde do fim da frase), com pauta dupla no teclado e tablatura no violão e na guitarra. O treino de ouvido pode ser respondido no teclado, no braço do violão ou tocando no instrumento.

Site: https://duhhdragon-arch.github.io/partitura-violao/

Tudo roda no navegador (Web Audio), sem servidor: o áudio não sai do aparelho. O leitor de notas da Melodia é o [Basic Pitch](https://github.com/spotify/basic-pitch) (Spotify) com [TensorFlow.js](https://github.com/tensorflow/tfjs), licença Apache 2.0 (`bp/LICENSE-basic-pitch.txt`), hospedado no próprio site.

Segurança e privacidade: ver o [modelo de ameaças](SEGURANCA.md) (o que o app protege, contra o quê, como foi testado e o que ainda fica em aberto). Para relatar um problema, use **Security → Report a vulnerability** neste repositório.

Licença: todos os direitos reservados (ver `LICENSE`). O código está aberto para leitura e estudo; o código de terceiros em `bp/` e `fonts/` segue as licenças próprias.
