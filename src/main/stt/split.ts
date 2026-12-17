import { SAMPLE_RATE } from '../../shared/stt'

const LONGEST = 28 * SAMPLE_RATE
const EARLIEST_CUT = 15 * SAMPLE_RATE
const SHORTEST_REST = 5 * SAMPLE_RATE
const QUIET = 0.2 * SAMPLE_RATE

/**
 * Cuts audio into pieces Whisper can take. It sees at most 30 s at once and
 * sherpa-onnx drops the rest, so longer audio is cut at its quietest moments.
 */
export function splitForWhisper(audio: Float32Array): Float32Array[] {
  const pieces: Float32Array[] = []
  let from = 0
  while (audio.length - from > LONGEST) {
    const latest = Math.min(LONGEST, audio.length - from - SHORTEST_REST)
    let cut = latest
    let quietest = Infinity
    for (let at = EARLIEST_CUT; at + QUIET <= latest; at += QUIET / 2) {
      let energy = 0
      for (let i = 0; i < QUIET; i++) energy += audio[from + at + i] ** 2
      if (energy < quietest) {
        quietest = energy
        cut = at + QUIET / 2
      }
    }
    pieces.push(audio.slice(from, from + cut))
    from += cut
  }
  if (from < audio.length) pieces.push(audio.slice(from))
  return pieces
}

export function concat(chunks: Float32Array[]): Float32Array {
  const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0))
  let offset = 0
  for (const chunk of chunks) {
    all.set(chunk, offset)
    offset += chunk.length
  }
  return all
}
