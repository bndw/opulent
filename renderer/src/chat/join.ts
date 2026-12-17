/** Adds dictated words after what is already in the box. */
export function join(before: string, dictated: string): string {
  if (!before || !dictated || /\s$/.test(before)) return before + dictated
  return `${before} ${dictated}`
}
