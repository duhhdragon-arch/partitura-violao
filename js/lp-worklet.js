// Looper: processador de áudio que roda na thread de áudio. Junta blocos do microfone (2048 amostras) e manda
// cada um carimbado com currentFrame, o quadro exato do relógio do áudio. Arquivo próprio (e não Blob URL) para a
// Content-Security-Policy poder ser só script-src 'self'. Carregado por lpMic() em js/app.js.
class R extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(4096);this.n=0;this.f=0}
process(i){const c=i[0]&&i[0][0];if(!c)return true;if(this.n+c.length>this.b.length){this.port.postMessage({f:this.f,d:this.b.slice(0,this.n)});this.n=0}
if(!this.n)this.f=currentFrame;this.b.set(c,this.n);this.n+=c.length;if(this.n>=2048){this.port.postMessage({f:this.f,d:this.b.slice(0,this.n)});this.n=0}return true}}
registerProcessor('lp-rec',R);
