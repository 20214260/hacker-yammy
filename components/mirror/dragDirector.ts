/**
 * 화면 안에서 누군가 마우스로 직접 끌어다 놓는 것처럼 보이게 하는 연출 엔진.
 * 커서와 들고 가는 조각은 매 프레임 transform을 직접 써서 그린다 (React 상태를 프레임마다 바꾸지 않는다).
 * 좌표는 모두 root 요소 기준 CSS px다.
 */

export interface Box { x: number, y: number, w: number, h: number }

export interface DirectorEls {
  root: HTMLElement
  cursor: HTMLElement
  ghost: HTMLElement
  ring: HTMLElement
  arrow: HTMLElement
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export class DragDirector {
  private alive = true
  private raf = 0
  /** 커서 위치 */
  c = { x: 0, y: 0 }
  /** 들고 가는 조각: 위치, 커서와의 간격, 기울기, 크기, 따라가는 중인지 */
  g = { x: 0, y: 0, dx: 0, dy: 0, rot: 0, s: 1, follow: false }

  constructor(private els: DirectorEls, private speed = 1) {}

  get isAlive() { return this.alive }

  start(x: number, y: number) {
    this.c = { x, y }
    this.g = { x: 0, y: 0, dx: 0, dy: 0, rot: 0, s: 1, follow: false }
    this.els.ghost.style.opacity = '0'
    this.press(false)
    this.paint()
    this.raf = requestAnimationFrame(this.tick)
  }

  stop() {
    this.alive = false
    cancelAnimationFrame(this.raf)
  }

  wait(ms: number) {
    return new Promise<void>(resolve => setTimeout(resolve, ms / this.speed))
  }

  size() {
    return { w: this.els.root.offsetWidth, h: this.els.root.offsetHeight }
  }

  /** data-k로 표시한 요소의 위치. 확대·축소된 화면에서도 root 기준 CSS px로 돌려준다. */
  pos(key: string): Box | null {
    const root = this.els.root
    const el = root.querySelector<HTMLElement>(`[data-k="${key}"]`)
    if (!el) return null
    const R = root.getBoundingClientRect()
    const scale = R.width / (root.offsetWidth || R.width) || 1
    const r = el.getBoundingClientRect()
    return { x: (r.left - R.left) / scale, y: (r.top - R.top) / scale, w: r.width / scale, h: r.height / scale }
  }

  /** 조각은 커서를 반 박자 늦게 따라오고, 가로 속도만큼 기울었다가 멈추면 선다. */
  private tick = () => {
    const { c, g } = this
    if (g.follow) {
      const tx = c.x - g.dx
      const ty = c.y - g.dy
      const vx = tx - g.x
      g.x += vx * 0.3
      g.y += (ty - g.y) * 0.3
      const rotTarget = Math.max(-9, Math.min(9, vx * 0.5))
      g.rot += (rotTarget - g.rot) * 0.18
    } else {
      g.rot += (0 - g.rot) * 0.2
    }
    g.s += ((g.follow ? 1.05 : 1) - g.s) * 0.25
    this.paint()
    if (this.alive) this.raf = requestAnimationFrame(this.tick)
  }

  private paint() {
    const { c, g } = this
    this.els.cursor.style.transform = `translate(${c.x}px, ${c.y}px)`
    this.els.ghost.style.transform = `translate(${g.x}px, ${g.y}px) rotate(${g.rot}deg) scale(${g.s})`
  }

  /** 현재 위치에서 목표까지 살짝 휘어진 경로(2차 베지어)로 가속·감속하며 움직인다. */
  move(x: number, y: number, ms: number, arc = 0.12): Promise<void> {
    const c = this.c
    const x0 = c.x
    const y0 = c.y
    const dx = x - x0
    const dy = y - y0
    const len = Math.sqrt(dx * dx + dy * dy) || 1
    const bend = arc * len
    const mx = (x0 + x) / 2 - (dy / len) * bend
    const my = (y0 + y) / 2 + (dx / len) * bend
    const dur = ms / this.speed
    const t0 = performance.now()
    return new Promise(resolve => {
      const step = (now: number) => {
        if (!this.alive) return resolve()
        const t = Math.min(1, (now - t0) / dur)
        const e = easeInOutCubic(t)
        const u = 1 - e
        c.x = u * u * x0 + 2 * u * e * mx + e * e * x
        c.y = u * u * y0 + 2 * u * e * my + e * e * y
        if (t < 1) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })
  }

  /** 누르는 동안 커서가 작아지고 끝에 연두색 원이 생긴다. */
  press(on: boolean) {
    this.els.arrow.style.transform = on ? 'scale(0.86)' : 'scale(1)'
    this.els.ring.style.opacity = on ? '1' : '0'
    this.els.ring.style.transform = on ? 'scale(1)' : 'scale(0.6)'
  }

  /** (x, y)에 있는 조각을 들어 올린다. 커서와의 간격을 유지한 채 따라온다. */
  lift(x: number, y: number) {
    const g = this.g
    g.x = x
    g.y = y
    g.dx = this.c.x - x
    g.dy = this.c.y - y
    g.follow = true
    this.els.ghost.style.opacity = '1'
  }

  drop() {
    this.g.follow = false
    this.els.ghost.style.opacity = '0'
    this.press(false)
  }
}
