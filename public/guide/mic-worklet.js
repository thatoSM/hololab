// AudioWorklet: collects mic samples, resamples to 16 kHz if the context runs faster, posts Float32 blocks.
// Loaded at runtime from /guide/mic-worklet.js (plain JS, runs in the audio thread).
class MicProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.ratio = sampleRate / 16000
    this.pos = 0
    this.buf = []
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]
    if (!ch) return true
    for (let i = 0; i < ch.length; i++) {
      this.pos += 1
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio
        this.buf.push(ch[i])
      }
    }
    if (this.buf.length >= 1600) { // 100 ms at 16 kHz
      this.port.postMessage(new Float32Array(this.buf))
      this.buf = []
    }
    return true
  }
}
registerProcessor('mic-processor', MicProcessor)
