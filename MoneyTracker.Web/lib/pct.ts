// People type 5 for 5 %, never 0.05. Returns the number the user typed, or null when invalid / out of range.
export function parsePct(input: string, max = 100): number | null {
  const v = parseFloat(String(input).replace(',', '.').replace('%', ''))
  return Number.isNaN(v) || v < 0 || v > max ? null : v
}
