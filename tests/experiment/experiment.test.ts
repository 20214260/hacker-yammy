import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadScenarios, main, parseArgs, plan } from '../../scripts/experiment.mjs'

afterEach(() => vi.restoreAllMocks())

describe('실험 도구', () => {
  it('시나리오 10개가 { id, title, original } 형식이고 ID가 겹치지 않는다', async () => {
    const list = await loadScenarios()
    expect(list).toHaveLength(10)
    expect(new Set(list.map((s: { id: string }) => s.id)).size).toBe(10)
    for (const s of list) expect(s.original.trim().length).toBeGreaterThanOrEqual(10)
  })
  it('10개 × 3회는 추출 10 + 답변 90 + 분석 30 = 130회', () => {
    expect(plan(10, 3)).toMatchObject({ generate: 10, responses: 90, analyze: 30, total: 130 })
    expect(plan(1, 1).total).toBe(5)
  })
  it('기본값은 dry run이고 사례 1개 1회다', () => {
    expect(parseArgs([])).toMatchObject({ live: false, all: false, repeat: 1 })
  })
  it('인수 없이 실행하면 네트워크를 호출하지 않는다', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const out = await main([])
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(out.files).toEqual([])
    expect(out.plan.total).toBe(5)
  })
})
