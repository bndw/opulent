/** `live` streams text while you speak; `whisper` answers after you stop. */
export const ENGINES = ['live', 'whisper'] as const
export type Engine = (typeof ENGINES)[number]

export const SAMPLE_RATE = 16_000

export const isEngine = (value: unknown): value is Engine =>
  ENGINES.includes(value as Engine)

/** `id` names one recording, so late results cannot land in the next one. */
export type SttRequest =
  | { type: 'audio'; id: string; samples: ArrayBuffer }
  | { type: 'stop'; id: string }
  | { type: 'cancel'; id: string }

export type SttWorkerEvent =
  | { type: 'ready' }
  /** Everything heard so far in this recording, not just the new words. */
  | { type: 'text'; id: string; text: string }
  | { type: 'done'; id: string; text: string; decodeMs: number }
  /** Without an `id` the whole engine is down. */
  | { type: 'error'; id?: string; message: string }

export type SttEvent = SttWorkerEvent & { engine: Engine }

export type EngineStatus =
  { state: 'loading' | 'ready' } | { state: 'failed'; message: string }
export type SttStatus = Record<Engine, EngineStatus>

export const STT_STATUS_CHANNEL = 'stt:status'
export const STT_SEND_CHANNEL = 'stt:send'
export const STT_EVENT_CHANNEL = 'stt:event'

/** What the preload script exposes to the renderer as `window.stt`. */
export interface SttApi {
  status(): Promise<SttStatus>
  send(engine: Engine, request: SttRequest): void
  onEvent(listener: (event: SttEvent) => void): () => void
}
