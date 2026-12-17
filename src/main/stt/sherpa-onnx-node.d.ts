// The package ships no declarations; this covers only what the worker uses.
declare module 'sherpa-onnx-node' {
  interface Waveform {
    samples: Float32Array
    sampleRate: number
  }
  interface Stream {
    acceptWaveform(wave: Waveform): void
  }
  interface LiveStream extends Stream {
    inputFinished(): void
  }
  export class OnlineRecognizer {
    constructor(config: object)
    createStream(): LiveStream
    isReady(stream: LiveStream): boolean
    decode(stream: LiveStream): void
    getResult(stream: LiveStream): { text: string }
  }
  export class OfflineRecognizer {
    constructor(config: object)
    createStream(): Stream
    decode(stream: Stream): void
    getResult(stream: Stream): { text: string }
  }
  /** `enableExternalBuffer` must be false inside Electron. */
  export function readWave(
    file: string,
    enableExternalBuffer: boolean
  ): Waveform
}
