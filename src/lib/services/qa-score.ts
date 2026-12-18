export function tokenOverlapScore(query: string, fields: string[]): number {
  const qTokens = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2)
  if (qTokens.length === 0) return 0

  const haystack = fields.join(' ').toLowerCase()
  let score = 0
  for (const tok of qTokens) {
    if (haystack.includes(tok)) {
      score += tok.length >= 4 ? 12 : 6
    }
  }
  return score
}
