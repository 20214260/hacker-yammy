import type { Mode } from '@/types/mirror'
import { formatDate } from '@/lib/client/directions'

/** 어느 화면에서나 보이는 실행 모드 표시. */
export function ModeBadge({ mode, createdAt }: { mode: Mode, createdAt: string | null }) {
  const text = mode === 'live'
    ? '실시간 실행'
    : mode === 'recorded'
      ? `사전 실험 재생 · ${createdAt ? formatDate(createdAt) : '날짜 없음'}`
      : '가상 예시 · 실측 아님'
  const tone = mode === 'live' ? 'var(--color-accent)' : mode === 'recorded' ? 'var(--color-sky)' : 'var(--color-warn)'
  return (
    <span className={`inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border px-3 text-[13px] font-semibold md:px-4 md:text-sm ${mode === 'example' ? 'border-dashed' : ''}`}
      style={{ color: tone, borderColor: `color-mix(in srgb, ${tone} 55%, transparent)`, background: `color-mix(in srgb, ${tone} 8%, transparent)` }}>
      <span className="size-2 rounded-full" style={{ background: tone }} aria-hidden="true" />
      {text}
    </span>
  )
}
