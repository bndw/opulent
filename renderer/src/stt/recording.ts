import {
  SAMPLE_RATE,
  type Engine,
  type SttApi,
  type SttEvent,
} from '../../../src/shared/stt'

declare global {
  interface Window {
    stt: SttApi
  }
}

export interface Transcript {
  text: string
  /** From the call to `finish` until the text was here. */
  waitMs: number
}

export interface Recording {
  /** Loudness right now, 0 to 1. */
  level(): number
  finish(): Promise<Transcript>
  cancel(): void
}

let audio: Promise<AudioContext> | undefined

/** One context for the app's lifetime, so a click only has to open the mic. */
function audioContext(): Promise<AudioContext> {
  audio ??= (async () => {
    const context = new AudioContext({ sampleRate: SAMPLE_RATE })
    await context.audioWorklet.addModule('./pcm-worklet.js')
    return context
  })()
  audio.catch(() => (audio = undefined))
  return audio
}

export function warmUp(): void {
  audioContext().catch(() => {})
}

/** Opens the mic and returns the live audio graph behind it. */
async function openMic(onChunk: (samples: ArrayBuffer) => void) {
  const [context, media] = await Promise.all([
    audioContext(),
    navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: false,
        noiseSuppression: false,
      },
    }),
  ])
  await context.resume()
  const source = context.createMediaStreamSource(media)
  const analyser = new AnalyserNode(context, { fftSize: 512 })
  const chunker = new AudioWorkletNode(context, 'pcm-chunker')
  source.connect(analyser)
  source.connect(chunker)

  const stopped = new Promise<void>((resolve) => {
    chunker.port.onmessage = ({ data }: MessageEvent<ArrayBuffer | string>) => {
      if (typeof data === 'string') resolve()
      else onChunk(data)
    }
  })
  return {
    analyser,
    /** Resolves once the very last samples went through `onChunk`. */
    async close() {
      chunker.port.postMessage('stop')
      await stopped
      source.disconnect()
      for (const track of media.getTracks()) track.stop()
    },
  }
}

/** Loudness in decibels mapped to 0..1, so quiet speech still moves things. */
function loudness(analyser: AnalyserNode, buffer: Float32Array<ArrayBuffer>) {
  analyser.getFloatTimeDomainData(buffer)
  let sum = 0
  for (const sample of buffer) sum += sample * sample
  const db = 10 * Math.log10(sum / buffer.length + 1e-10)
  return Math.min(1, Math.max(0, (db + 55) / 40))
}

export async function startRecording(
  engine: Engine,
  onText: (text: string) => void
): Promise<Recording> {
  const id = crypto.randomUUID()
  let resolve!: (text: string) => void
  let reject!: (error: Error) => void
  const result = new Promise<string>((res, rej) => {
    resolve = res
    reject = rej
  })
  // Nobody awaits the result of a recording that is still running.
  result.catch(() => {})

  const unsubscribe = window.stt.onEvent((event: SttEvent) => {
    if (event.engine !== engine || event.type === 'ready') return
    if (event.type === 'error') {
      if (event.id === undefined || event.id === id) {
        reject(new Error(event.message))
      }
      return
    }
    if (event.id !== id) return
    if (event.type === 'text') onText(event.text)
    else resolve(event.text)
  })

  let mic: Awaited<ReturnType<typeof openMic>>
  let cancelled = false
  try {
    mic = await openMic((samples) => {
      if (!cancelled) window.stt.send(engine, { type: 'audio', id, samples })
    })
  } catch (error) {
    unsubscribe()
    throw error
  }
  const buffer = new Float32Array(mic.analyser.fftSize)

  return {
    level: () => loudness(mic.analyser, buffer),
    async finish() {
      const started = performance.now()
      try {
        await mic.close()
        window.stt.send(engine, { type: 'stop', id })
        const text = await result
        return { text, waitMs: Math.round(performance.now() - started) }
      } finally {
        unsubscribe()
      }
    },
    cancel() {
      cancelled = true
      unsubscribe()
      void mic.close()
      window.stt.send(engine, { type: 'cancel', id })
    },
  }
}
