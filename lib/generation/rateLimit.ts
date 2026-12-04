/**
 * 서버 한 프로세스 안에서 모델 호출 수를 1분 창으로 제한한다.
 * 공급자 한도(429)에 닿기 전에 앱이 먼저 멈추고, 공급자가 429를 주면 그 뒤 잠시 호출을 막는다.
 * 메모리에만 두므로 서버를 다시 켜면 초기화된다. 로컬 시연용 단일 서버를 전제로 한다.
 */
export const WINDOW_MS = 60_000
export const DEFAULT_PER_MINUTE = 10
export const DEFAULT_COOLDOWN_MS = 30_000

export class CallLimiter {
  private stamps: number[] = []
  private blockedUntil = 0

  constructor(
    private readonly perMinute: () => number,
    private readonly now: () => number = Date.now,
  ) {}

  private prune(t: number) {
    this.stamps = this.stamps.filter(s => t - s < WINDOW_MS)
  }

  /** 지금 n번을 더 부를 수 있는지만 본다. 기록하지 않는다. */
  canTake(n = 1): boolean {
    const t = this.now()
    if (t < this.blockedUntil) return false
    this.prune(t)
    return this.stamps.length + n <= this.perMinute()
  }

  /** 한 번을 쓸 수 있으면 기록하고 true. */
  take(): boolean {
    if (!this.canTake(1)) return false
    this.stamps.push(this.now())
    return true
  }

  /** 공급자가 429를 주면 ms 동안 새 호출을 막는다. */
  block(ms: number) {
    this.blockedUntil = Math.max(this.blockedUntil, this.now() + ms)
  }

  /** n번을 부를 수 있게 되기까지 남은 시간(ms). 지금 가능하면 0. */
  waitMs(n = 1): number {
    const t = this.now()
    if (t < this.blockedUntil) return this.blockedUntil - t
    this.prune(t)
    const over = this.stamps.length + n - this.perMinute()
    if (over <= 0) return 0
    const freeAt = this.stamps[Math.min(over, this.stamps.length) - 1] + WINDOW_MS
    return Math.max(0, freeAt - t)
  }
}

export function perMinuteFromEnv(): number {
  const n = Number(process.env.MIRROR_RPM)
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_PER_MINUTE
}

/** 공급자 429 본문의 retryDelay("23s")를 읽는다. 없으면 기본 대기시간. */
export function retryDelayMs(body: string): number {
  const match = body.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/)
  const seconds = match ? Number(match[1]) : NaN
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds * 1000) : DEFAULT_COOLDOWN_MS
}

export function rateLimitMessage(waitMs: number): string {
  const seconds = Math.max(1, Math.ceil(waitMs / 1000))
  return `요청이 많아요. 약 ${seconds}초 뒤에 다시 시도해 주세요.`
}

/** 서버 전체에서 함께 쓰는 모델 호출 제한기. 분당 횟수는 MIRROR_RPM(기본 10)으로 바꾼다. */
export const modelLimiter = new CallLimiter(perMinuteFromEnv)
