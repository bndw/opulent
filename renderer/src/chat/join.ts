/** Puts `after` behind `before`, with a space unless punctuation follows. */
export function join(before: string, after: string): string {
  if (!before || !after || /\s$/.test(before) || /^[\s.,!?;:]/.test(after))
    return before + after
  return `${before} ${after}`
}
