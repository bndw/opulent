// Posts 100 ms chunks of mono audio. Any message in means "stop": it hands
// over the last partial chunk, so the final syllable is never lost.
class PcmChunker extends AudioWorkletProcessor {
  constructor() {
    super()
    this.chunk = new Float32Array(sampleRate / 10)
    this.filled = 0
    this.stopped = false
    this.port.onmessage = () => {
      this.stopped = true
      this.post(this.chunk.slice(0, this.filled))
      this.port.postMessage('stopped')
    }
  }

  post(samples) {
    if (samples.length) this.port.postMessage(samples.buffer, [samples.buffer])
  }

  process([[channel]]) {
    if (this.stopped) return false
    let rest = channel ?? new Float32Array(0)
    while (rest.length) {
      const part = rest.subarray(0, this.chunk.length - this.filled)
      this.chunk.set(part, this.filled)
      this.filled += part.length
      rest = rest.subarray(part.length)
      if (this.filled === this.chunk.length) {
        this.post(this.chunk)
        this.chunk = new Float32Array(sampleRate / 10)
        this.filled = 0
      }
    }
    return true
  }
}

registerProcessor('pcm-chunker', PcmChunker)
