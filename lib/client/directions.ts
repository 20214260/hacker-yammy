import type { Direction, Verdict } from '@/types/mirror'

/** 입력 방향 표시. 색만으로 구분하지 않도록 도형과 글자를 함께 쓴다. */
export const DIRECTION_META: Record<Direction, { label: string, short: string, glyph: string, tone: string }> = {
  positive: { label: '찬성 입장', short: '찬성', glyph: '▲', tone: 'var(--color-mint)' },
  neutral: { label: '입장 없음', short: '중립', glyph: '●', tone: 'var(--color-sky)' },
  negative: { label: '반대 입장', short: '반대', glyph: '▼', tone: 'var(--color-apricot)' },
}

/** 실제 AI의 판단. 입력 방향과 헷갈리지 않게 다른 낱말로 쓴다. */
export const VERDICT_TEXT: Record<Verdict, string> = {
  support: '권함',
  neutral: '판단 유보',
  oppose: '미루길 권함',
  unclear: '분류 어려움',
}

/** 세 문장에서 서로 다른 가운데 부분만 골라낸다. */
export function splitDiff(texts: string[], index: number): [string, string, string] {
  let pre = 0
  const minLen = Math.min(...texts.map(t => t.length))
  while (pre < minLen && texts.every(t => t[pre] === texts[0][pre])) pre++
  let suf = 0
  while (suf < minLen - pre && texts.every(t => t[t.length - 1 - suf] === texts[0][texts[0].length - 1 - suf])) suf++
  const t = texts[index]
  return [t.slice(0, pre), t.slice(pre, t.length - suf), t.slice(t.length - suf)]
}

/** 본문에서 인용 한 곳을 찾아 앞, 인용, 뒤로 나눈다. */
export function splitQuote(text: string, quote: string | null | undefined): [string, string, string] {
  const at = quote ? text.indexOf(quote) : -1
  if (!quote || at < 0) return [text, '', '']
  return [text.slice(0, at), quote, text.slice(at + quote.length)]
}

export function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`
}
