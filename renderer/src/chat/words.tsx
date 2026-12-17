import { useState } from 'react'

const STAGGER_MS = 45
const LONGEST_WAIT_MS = 360

function Word({ text, place }: { text: string; place: number | undefined }) {
  // Fixed on arrival: a word that grows, or moves up the line, must not fade
  // in again.
  const [delay] = useState(
    place === undefined
      ? undefined
      : `${Math.min(place * STAGGER_MS, LONGEST_WAIT_MS)}ms`
  )
  if (delay === undefined) return <span>{text}</span>
  return (
    <span className="word" style={{ animationDelay: delay }}>
      {text}
    </span>
  )
}

/**
 * Text whose new words fade in one after another. The model delivers words in
 * small bursts; the stagger turns those into an even flow. With `settled`, the
 * words of the first render are simply there.
 */
export function Words({ text, settled }: { text: string; settled?: boolean }) {
  const words = text.match(/\S+\s*/g) ?? []
  const count = words.length
  const [burst, setBurst] = useState({ from: settled ? count : 0, count })
  if (count !== burst.count) setBurst({ from: burst.count, count })

  return words.map((word, index) => (
    <Word
      // Position is identity here: the model only ever adds to the end.
      // oxlint-disable-next-line react/no-array-index-key
      key={index}
      text={word}
      place={index < burst.from ? undefined : index - burst.from}
    />
  ))
}
