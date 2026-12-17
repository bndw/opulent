import { describe, expect, it } from 'vitest'
import { SAMPLE_RATE } from '../../shared/stt'
import { concat, splitForWhisper } from './split'

const noise = (seconds: number) =>
  new Float32Array(seconds * SAMPLE_RATE).map((_, i) => (i % 2 ? 0.5 : -0.5))

describe('splitForWhisper', () => {
  it('leaves a short clip whole', () => {
    expect(splitForWhisper(noise(28))).toHaveLength(1)
  })

  it('has nothing to decode for an empty clip', () => {
    expect(splitForWhisper(new Float32Array(0))).toEqual([])
  })

  it('keeps every sample, in pieces between 5 s and 28 s', () => {
    for (const seconds of [29, 33, 57, 187]) {
      const audio = noise(seconds)
      const pieces = splitForWhisper(audio)
      expect(concat(pieces)).toEqual(audio)
      for (const piece of pieces) {
        expect(piece.length).toBeLessThanOrEqual(28 * SAMPLE_RATE)
        expect(piece.length).toBeGreaterThanOrEqual(5 * SAMPLE_RATE)
      }
    }
  })

  it('cuts in the pause', () => {
    const audio = noise(40)
    audio.fill(0, 20 * SAMPLE_RATE, 21 * SAMPLE_RATE)
    const [first] = splitForWhisper(audio)
    expect(first.length).toBeGreaterThan(20 * SAMPLE_RATE)
    expect(first.length).toBeLessThan(21 * SAMPLE_RATE)
  })
})
