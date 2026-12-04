import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * 판단 비교의 불투명 크리스탈. 넓은 면 3개가 답변 3개다.
 * 드래그하거나 step()으로 돌리면 가장 가까운 면에 멈추고, 그 면이 답변 색으로 물든다.
 * 세 면을 모두 보면 onComplete를 부르고, 가운데로 작아진 채 천천히 돈다.
 * 값(형상, 재질, 조명, 감쇠 계수)은 확정 시안과 같다. 바꾸지 않는다.
 */

export interface SceneFace { tone: string }

export interface SceneEvents {
  /** 면 i가 정면에 멈췄다 */
  onLand: (index: number) => void
  /** 세 면을 모두 봤다 (0.9초 뒤 호출) */
  onComplete: () => void
}

const BIG_HALF = THREE.MathUtils.degToRad(44)
const R = 1.0
const H = 1.05
const TOP = 1.0
const BOT = 0.62
const VIEW_OFFSET = THREE.MathUtils.degToRad(-20)
const STEP = (Math.PI * 2) / 3
const faceAngle = (i: number) => THREE.MathUtils.degToRad(i * 120)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

function ring(y: number, scale: number) {
  const pts: number[] = []
  for (let i = 0; i < 3; i++) pts.push(faceAngle(i) - BIG_HALF, faceAngle(i) + BIG_HALF)
  return pts.map(a => new THREE.Vector3(Math.cos(a) * R * scale, y, Math.sin(a) * R * scale))
}

function buildGeometry() {
  const upper = ring(H, 1.0)
  const lower = ring(-H, 0.94)
  const shoulderTop = ring(H + 0.34, 0.7)
  const crownTop = ring(H + 0.72, 0.34)
  const shoulderBot = ring(-H - 0.24, 0.62)
  const apexTop = new THREE.Vector3(0.06, H + TOP, -0.04)
  const apexBot = new THREE.Vector3(-0.04, -H - BOT, 0.03)
  const pos: number[] = []
  const groups: Array<[number, number, number]> = []
  // 바깥을 향하도록 a, c, b 순서로 감는다
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z)
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { tri(a, b, c); tri(a, c, d) }
  const push = (mat: number, fn: () => void) => { const start = pos.length / 3; fn(); groups.push([start, pos.length / 3 - start, mat]) }

  for (let k = 0; k < 6; k++) {
    const n = (k + 1) % 6
    const big = k % 2 === 0
    push(big ? 1 + k / 2 : 0, () => quad(lower[k], lower[n], upper[n], upper[k]))
    push(0, () => {
      quad(upper[k], upper[n], shoulderTop[n], shoulderTop[k])
      quad(shoulderTop[k], shoulderTop[n], crownTop[n], crownTop[k])
      tri(crownTop[k], crownTop[n], apexTop)
      quad(lower[n], lower[k], shoulderBot[k], shoulderBot[n])
      tri(shoulderBot[n], shoulderBot[k], apexBot)
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  // 면마다 명암: 위는 밝게, 아래는 어둡게, 약간의 흔들림
  const nrm = g.getAttribute('normal')
  const p = g.getAttribute('position')
  const col: number[] = []
  for (let v = 0; v < nrm.count; v += 3) {
    const ny = nrm.getY(v)
    const jitter = Math.abs((Math.sin(v * 12.9898) * 43758.5453) % 1)
    for (let j = 0; j < 3; j++) {
      const shade = 0.6 + ny * 0.28 + jitter * 0.16 + p.getY(v + j) * 0.13
      col.push(shade, shade, shade * 1.05)
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  groups.forEach(([s, c, m]) => g.addGroup(s, c, m))
  return g
}

export class CrystalScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  private holder = new THREE.Group()
  private faceMats: THREE.MeshPhysicalMaterial[]
  private snapAngles: number[]
  private angle: number
  private target: number
  private velocity = 0
  private dragging = false
  private lastX = 0
  private lastT = 0
  private landed = -1
  private seen = new Set<number>()
  private complete = false
  private offsetX = 0
  private offsetY = 0
  private scale = 1
  private raf = 0
  private clock = new THREE.Clock()
  private resizeObserver: ResizeObserver
  private disposed = false
  private completeTimer: ReturnType<typeof setTimeout> | undefined
  private readonly ink = new THREE.Color('#16224A')

  constructor(private canvas: HTMLCanvasElement, private halo: HTMLElement | null, private faces: SceneFace[], private events: SceneEvents, private reduce = false) {
    // WebGL이 없으면 여기서 예외가 난다. 호출한 쪽이 정적 화면으로 대신한다.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.95
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()

    this.camera.position.set(0, 0.9, 9.2)
    this.camera.lookAt(0, 0.1, 0)

    const key = new THREE.DirectionalLight('#FFF3DC', 2.6)
    key.position.set(-3, 5, 4)
    const rim = new THREE.DirectionalLight('#9FB8FF', 3.2)
    rim.position.set(4, 2, -3)
    const top = new THREE.SpotLight('#FFFFFF', 18, 20, 0.45, 0.7)
    top.position.set(1.5, 6, 3)
    this.scene.add(key, rim, top, new THREE.HemisphereLight('#FFF8EC', '#8C7F66', 0.35))

    const base: THREE.MeshPhysicalMaterialParameters = {
      roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
      iridescence: 0.35, iridescenceIOR: 1.45, iridescenceThicknessRange: [260, 520],
      envMapIntensity: 1.35, flatShading: true, vertexColors: true,
      specularIntensity: 0.7, specularColor: new THREE.Color('#FFFFFF'),
    }
    const shell = new THREE.MeshPhysicalMaterial({ ...base, color: this.ink.clone() })
    this.faceMats = faces.map(() => new THREE.MeshPhysicalMaterial({ ...base, color: this.ink.clone(), emissive: new THREE.Color('#000000') }))
    const crystal = new THREE.Mesh(buildGeometry(), [shell, ...this.faceMats])
    crystal.add(new THREE.LineSegments(new THREE.EdgesGeometry(crystal.geometry, 1),
      new THREE.LineBasicMaterial({ color: '#F4F7FF', transparent: true, opacity: 0.5 })))
    this.holder.add(crystal)
    this.holder.rotation.x = 0.16
    this.scene.add(this.holder)

    this.snapAngles = faces.map((_, i) => faceAngle(i) - Math.PI / 2 + VIEW_OFFSET)
    this.angle = this.snapAngles[0] + THREE.MathUtils.degToRad(60) // 처음엔 면과 면 사이
    this.target = this.angle

    canvas.addEventListener('pointerdown', this.onDown)
    canvas.addEventListener('pointermove', this.onMove)
    canvas.addEventListener('pointerup', this.onUp)
    canvas.addEventListener('pointercancel', this.onUp)
    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(canvas)
    this.resize()
    this.raf = requestAnimationFrame(this.frame)
  }

  /** 한 면씩 돌린다. d = -1 또는 1 */
  step(d: number) { this.target = this.nearestSnap(this.target) + d * STEP }

  reset() {
    clearTimeout(this.completeTimer)
    this.completeTimer = undefined
    this.complete = false
    this.seen.clear()
    this.landed = -1
    this.target = this.nearestSnap(this.angle) + THREE.MathUtils.degToRad(60)
  }

  dispose() {
    this.disposed = true
    clearTimeout(this.completeTimer)
    cancelAnimationFrame(this.raf)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('pointerdown', this.onDown)
    this.canvas.removeEventListener('pointermove', this.onMove)
    this.canvas.removeEventListener('pointerup', this.onUp)
    this.canvas.removeEventListener('pointercancel', this.onUp)
    this.scene.traverse(o => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach(x => x.dispose()); else mat?.dispose()
    })
    this.scene.environment?.dispose()
    this.renderer.dispose()
  }

  private nearestSnap(a: number) {
    let best = a
    let bestD = Infinity
    for (const s of this.snapAngles) {
      const c = s + Math.round((a - s) / (Math.PI * 2)) * Math.PI * 2
      const d = Math.abs(c - a)
      if (d < bestD) { bestD = d; best = c }
    }
    return best
  }

  private frontIndex(a: number) {
    let best = 0
    let bestD = Infinity
    this.snapAngles.forEach((s, i) => { const d = Math.abs(wrap(a - s)); if (d < bestD) { bestD = d; best = i } })
    return best
  }

  private onDown = (e: PointerEvent) => {
    this.dragging = true
    this.lastX = e.clientX
    this.lastT = performance.now()
    this.velocity = 0
    this.canvas.setPointerCapture(e.pointerId)
    this.canvas.parentElement?.classList.add('is-dragging')
  }

  private onMove = (e: PointerEvent) => {
    if (!this.dragging) return
    const now = performance.now()
    const dx = (e.clientX - this.lastX) * 0.011
    this.angle += dx
    this.velocity = dx / Math.max(1, now - this.lastT) * 16
    this.lastX = e.clientX
    this.lastT = now
    this.target = this.angle
  }

  private onUp = () => {
    if (!this.dragging) return
    this.dragging = false
    this.canvas.parentElement?.classList.remove('is-dragging')
    this.target = this.complete ? this.angle + this.velocity * 18 : this.nearestSnap(this.angle + this.velocity * 9)
  }

  private resize = () => {
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private land(i: number) {
    if (this.landed === i) return
    this.landed = i
    this.seen.add(i)
    this.events.onLand(i)
    if (this.seen.size === this.faces.length && !this.completeTimer) {
      this.completeTimer = setTimeout(() => {
        if (this.disposed) return
        this.complete = true
        this.events.onComplete()
      }, this.reduce ? 0 : 900)
    }
  }

  private frame = () => {
    if (this.disposed) return
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const t = this.clock.elapsedTime
    if (!this.dragging) {
      if (this.complete) this.target += dt * 0.35
      this.angle += (this.target - this.angle) * (1 - Math.exp(-dt * 7))
    }
    const k = 1 - Math.exp(-dt * 4)
    const sideX = this.camera.aspect > 1.2 ? -1.55 : 0 // 좁은 화면에서는 카드가 아래로 가므로 가운데
    this.offsetX += ((this.complete ? 0 : sideX) - this.offsetX) * k
    this.offsetY += ((this.complete ? 0.12 : 0) - this.offsetY) * k
    this.scale += ((this.complete ? 0.5 : 1) - this.scale) * k
    this.holder.rotation.y = this.angle
    this.holder.position.set(this.offsetX, this.offsetY + (this.reduce ? 0 : Math.sin(t * 1.1) * 0.06), 0)
    this.holder.rotation.z = this.reduce ? 0 : Math.sin(t * 0.7) * 0.025
    this.holder.scale.setScalar(this.scale)

    // 정면 면이 그 답변의 색으로 비친다
    const front = this.frontIndex(this.angle)
    const facing = Math.abs(wrap(this.angle - this.snapAngles[front])) < 0.35
    this.faceMats.forEach((m, i) => {
      const tone = new THREE.Color(this.faces[i].tone)
      const shown = this.seen.has(i)
      const isFront = i === front && facing
      m.color.lerp(this.ink.clone().lerp(tone, shown ? 0.58 : 0), 0.12)
      m.emissive.lerp(tone.clone().multiplyScalar(isFront ? 0.16 : this.complete && shown ? 0.06 : 0), 0.12)
    })
    this.halo?.style.setProperty('--halo', facing || this.seen.has(front) ? this.faces[front].tone : 'transparent')

    if (!this.dragging && !this.completeTimer && Math.abs(this.angle - this.target) < 0.004
      && Math.abs(wrap(this.angle - this.snapAngles[front])) < 0.01) this.land(front)

    this.renderer.render(this.scene, this.camera)
    this.raf = requestAnimationFrame(this.frame)
  }
}
