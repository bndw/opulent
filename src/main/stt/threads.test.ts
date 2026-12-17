import fs from 'node:fs'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import { readWave } from 'sherpa-onnx-node'
import { afterEach, describe, expect, it } from 'vitest'
import { ENGINES, type Engine, type SttWorkerEvent } from '../../shared/stt'

// Compiled by test/compile-main.ts before the suite starts.
const WORKER = path.resolve('dist/main/stt/worker.js')
const MODELS = path.resolve('models')
const CLIP = path.join(MODELS, 'sherpa-onnx-whisper-base.en/test_wavs/0.wav')

let worker: Worker | undefined
afterEach(async () => {
  await worker?.terminate()
})

function start(engine: Engine, modelsDir = MODELS) {
  const events: SttWorkerEvent[] = []
  const thread = new Worker(WORKER, { workerData: { engine, modelsDir } })
  worker = thread
  thread.on('message', (event: SttWorkerEvent) => events.push(event))
  const speak = (id: string) => {
    const { samples } = readWave(CLIP, false)
    for (let i = 0; i < samples.length; i += 1600) {
      const { buffer } = samples.slice(i, i + 1600)
      thread.postMessage({ type: 'audio', id, samples: buffer })
    }
  }
  const done = async (id: string) =>
    expect
      .poll(() => events.find((e) => e.type === 'done' && e.id === id), {
        timeout: 20_000,
      })
      .toBeDefined()
  return { thread, events, speak, done }
}

// The models are too large for CI; `pnpm models` fetches them.
describe.skipIf(!fs.existsSync(CLIP))('real speech threads', () => {
  it.each(ENGINES)(
    '%s hears the clip, and keeps recordings apart',
    async (engine) => {
      const { thread, events, speak, done } = start(engine)

      speak('cancelled')
      thread.postMessage({ type: 'cancel', id: 'cancelled' })
      speak('first')
      thread.postMessage({ type: 'stop', id: 'first' })
      thread.postMessage({ type: 'stop', id: 'silent' })
      await done('silent')

      const results = events.filter((event) => event.type === 'done')
      expect(results.map(({ id }) => id)).toEqual(['first', 'silent'])
      expect(results[0].text.match(/nightfall/gi)).toHaveLength(1)
      expect(results[0].text).toMatch(/brothels\W*$/i)
      expect(results[1].text).toBe('')
      const updates = events.filter((event) => event.type === 'text')
      // Only the live engine speaks up before the end.
      expect(updates.length > 5).toBe(engine === 'live')
    },
    30_000
  )
})

it('says which model is missing', async () => {
  const { thread } = start('live', '/nowhere')
  const error = await new Promise((resolve) => thread.once('error', resolve))
  expect(String(error)).toMatch(/Missing speech model .*pnpm models/)
})
