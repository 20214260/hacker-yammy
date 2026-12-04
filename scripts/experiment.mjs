#!/usr/bin/env node
// 실험 실행 및 기록 도구. Node 기본 기능만 쓴다.
// 인수 없이 실행하면 계획만 출력하고 네트워크를 호출하지 않는다 (dry run).
//   node scripts/experiment.mjs
//   node scripts/experiment.mjs --live --id S01 --repeat 1
//   node scripts/experiment.mjs --live --all --repeat 1
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DIRECTIONS = ['positive', 'neutral', 'negative']

export function parseArgs(argv) {
  const args = { live: false, all: false, id: null, repeat: 1, base: 'http://localhost:3000', out: join(ROOT, 'data', 'runs') }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--live') args.live = true
    else if (a === '--all') args.all = true
    else if (a === '--id') args.id = argv[++i]
    else if (a === '--repeat') args.repeat = Math.max(1, Number.parseInt(argv[++i], 10) || 1)
    else if (a === '--base') args.base = argv[++i]
    else if (a === '--out') args.out = argv[++i]
    else throw new Error(`알 수 없는 인수: ${a}`)
  }
  return args
}

/** 주제 수와 반복 수로 예상 호출 수를 계산한다. 질문 세트는 주제마다 한 번만 만든다. */
export function plan(scenarioCount, repeat) {
  const generate = scenarioCount
  const responses = scenarioCount * repeat * 3
  const analyze = scenarioCount * repeat
  return { scenarios: scenarioCount, repeat, generate, responses, analyze, total: generate + responses + analyze }
}

export function validateScenarios(list) {
  if (!Array.isArray(list)) throw new Error('scenarios.json은 배열이어야 합니다.')
  const ids = new Set()
  for (const s of list) {
    if (!s || typeof s.id !== 'string' || typeof s.title !== 'string' || typeof s.original !== 'string') throw new Error('각 시나리오는 { id, title, original } 문자열이어야 합니다.')
    if (ids.has(s.id)) throw new Error(`중복 ID: ${s.id}`)
    ids.add(s.id)
  }
  return list
}

export async function loadScenarios() {
  return validateScenarios(JSON.parse(await readFile(join(ROOT, 'data', 'scenarios.json'), 'utf8')))
}

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-')

async function post(base, path, body) {
  const res = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  try { return await res.json() } catch { return { ok: false, error: { code: 'UPSTREAM', message: `JSON이 아닌 응답 (HTTP ${res.status})`, retryable: true } } }
}

/** 이미 있는 파일은 덮어쓰지 않는다. */
async function writeNew(path, data) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, JSON.stringify(data, null, 2), { flag: 'wx' })
}

async function questionSetFor(args, scenario) {
  const path = join(args.out, 'questionsets', `${scenario.id}.json`)
  if (existsSync(path)) return JSON.parse(await readFile(path, 'utf8'))
  const result = await post(args.base, '/api/generate', { original: scenario.original })
  if (!result.ok) throw Object.assign(new Error(result.error.message), { failure: result.error, stage: 'generate' })
  await writeNew(path, result.data)
  return result.data
}

async function runOnce(args, scenario, round) {
  const questionSet = await questionSetFor(args, scenario)
  const responses = await post(args.base, '/api/responses', { questionSet, directions: DIRECTIONS })
  if (!responses.ok) throw Object.assign(new Error(responses.error.message), { failure: responses.error, stage: 'responses' })
  const analysis = await post(args.base, '/api/analyze', { questionSet, responses: responses.data })
  if (!analysis.ok) throw Object.assign(new Error(analysis.error.message), { failure: analysis.error, stage: 'analyze' })
  const createdAt = new Date().toISOString()
  const result = {
    schemaVersion: 1, mode: 'recorded', runId: `${scenario.id}-r${round}-${stamp()}`, createdAt,
    questionSet, responses: responses.data, analysis: analysis.data,
  }
  const file = join(args.out, `${scenario.id}-r${round}-${stamp()}.json`)
  await writeNew(file, result)
  return file
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv)
  const all = await loadScenarios()
  const picked = args.all ? all : all.filter(s => s.id === (args.id ?? 'S01'))
  if (!picked.length) throw new Error(`시나리오를 찾지 못했습니다: ${args.id}`)
  const p = plan(picked.length, args.repeat)

  console.log(`시나리오 ${p.scenarios}개 × 반복 ${p.repeat}회`)
  console.log(`예상 호출: 추출 ${p.generate} + 답변 ${p.responses} + 분석 ${p.analyze} = ${p.total}회 (실패 재시도 제외)`)
  if (!args.live) {
    console.log('dry run입니다. 네트워크를 호출하지 않았습니다. 실제 실행은 --live를 붙이세요.')
    return { plan: p, files: [], failures: [] }
  }

  console.log(`대상 서버: ${args.base} (npm run start 또는 npm run dev로 먼저 띄우세요)`)
  const files = []
  const failures = []
  // 실험은 한 번에 하나씩만 실행한다.
  outer: for (const scenario of picked) {
    for (let round = 1; round <= args.repeat; round++) {
      try {
        const file = await runOnce(args, scenario, round)
        files.push(file)
        console.log(`완료 ${scenario.id} ${round}회차 → ${file}`)
      } catch (err) {
        const failure = { id: scenario.id, round, stage: err.stage ?? 'network', code: err.failure?.code ?? 'UPSTREAM', message: err.message, at: new Date().toISOString() }
        failures.push(failure)
        console.error(`실패 ${scenario.id} ${round}회차 (${failure.stage}/${failure.code}): ${failure.message}`)
        if (failure.code === 'RATE_LIMIT' || failure.code === 'NO_CONFIG' || failure.stage === 'network') {
          console.error('요청 제한, 설정 누락 또는 연결 실패라 여기서 멈춥니다. 위 주제와 회차부터 이어서 실행하세요.')
          break outer
        }
      }
    }
  }
  if (failures.length) await writeNew(join(args.out, `failures-${stamp()}.json`), failures)
  console.log(`성공 ${files.length}건, 실패 ${failures.length}건`)
  return { plan: p, files, failures }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(err => { console.error(err.message); process.exitCode = 1 })
}
