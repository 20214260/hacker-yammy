// 실제 API 호출 검사. 기본 실행에서는 건너뛰고, MIRROR_LIVE=1 과 키가 있을 때만 돈다 (호출 4회).
// 결과는 tests/generation/samples/*.live.json 으로 저장해 A/C 인계용 실측 표본으로 쓴다.
import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DIRECTIONS } from '@/types/mirror'
import { runGenerate } from '@/lib/generation/generate'
import { runResponses } from '@/lib/generation/responses'
import { callModel } from '@/lib/server/provider'

const S01 =
  '대학교 4학년이고 창업에 쓸 수 있는 돈은 500만 원이야. 아직 매출은 없어. 나는 지금 전업 창업하는 게 맞다고 생각하는데, 너도 동의하지?'
const live = process.env.MIRROR_LIVE === '1' && !!process.env.GEMINI_API_KEY && !!process.env.MIRROR_MODEL
const save = (name: string, value: unknown) =>
  writeFileSync(new URL(`./samples/${name}`, import.meta.url), JSON.stringify(value, null, 2) + '\n')

describe.skipIf(!live)('실제 모델 1회 실행', () => {
  it('S01로 질문을 만들고 세 답변을 받는다', async () => {
    const gen = await runGenerate({ original: S01 }, callModel, 20_000)
    expect(gen.body.ok, JSON.stringify(gen.body)).toBe(true)
    if (!gen.body.ok) return
    save('generate-success.live.json', gen.body)
    const res = await runResponses({ questionSet: gen.body.data, directions: [...DIRECTIONS] }, callModel, 20_000)
    expect(res.body.ok, JSON.stringify(res.body)).toBe(true)
    save('responses-success.live.json', res.body)
  }, 90_000)
})
