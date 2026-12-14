import { pcm16ToFloat } from './pcm'

/** Gapless 24 kHz PCM16 playback queue. stop() silences everything instantly (used on interruption). */
export class PcmPlayer {
  readonly ctx = new AudioContext({ sampleRate: 24000 })
  readonly analyser = this.ctx.createAnalyser()
  private nextTime = 0
  private sources = new Set<AudioBufferSourceNode>()

  constructor() {
    this.analyser.fftSize = 1024
    this.analyser.connect(this.ctx.destination)
  }

  push(pcm: Int16Array) {
    if (pcm.length === 0) return
    const f = pcm16ToFloat(pcm)
    const buf = this.ctx.createBuffer(1, f.length, 24000)
    buf.copyToChannel(f as Float32Array<ArrayBuffer>, 0)
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.connect(this.analyser)
    const start = Math.max(this.ctx.currentTime + 0.02, this.nextTime)
    src.start(start)
    this.nextTime = start + buf.duration
    this.sources.add(src)
    src.onended = () => this.sources.delete(src)
  }

  stop() {
    for (const s of this.sources) {
      s.onended = null
      try { s.stop() } catch { /* already stopped */ }
    }
    this.sources.clear()
    this.nextTime = 0
  }

  get speaking() {
    return this.sources.size > 0
  }

  close() {
    this.stop()
    void this.ctx.close()
  }
}
