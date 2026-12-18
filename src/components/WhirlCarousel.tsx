/* eslint-disable */
// Whirl Carousel — Originkit

// Delivered by Originkit · stack: nextjs
"use client"
import { useEffect, useRef } from "react"
import type { CSSProperties } from "react"

/**
 * WhirlCarousel: a band of posters wrapped round a ring that you look up
 * at, spinning past the eye. The cards bend with the band, the top leans
 * away, only the front arc shows, and the band smears sideways with motion
 * blur that follows the real spin speed: heavy while it whirls in, light at
 * the idle turn, gone when it stops.
 *
 * Drawn in one WebGL2 canvas. Each card is a curved strip on the ring; the
 * blur is a box average along the band inside the card's fragment shader,
 * so the smear runs past the card edges into the gaps, as a shutter would.
 *
 * Content cycles: the ring has `Cards` slots and the image list (any length)
 * runs round them in order. A slot changes picture only while it passes
 * behind the ring, where it cannot be seen.
 */

const REF_W = 1200
const REF_H = 900
const REF_ASPECT = REF_W / REF_H

// ---------------------------------------------------------------- types

type ImageSource = string | { src?: string; srcSet?: string; alt?: string } | null | undefined

export interface PosterItem {
    image?: ImageSource
    video?: string
    kind?: "image" | "video"
    title?: string
    offsetY?: number
}

export interface OpenCardState {
    index: number
    width: number
    height: number
    settled: boolean
}

interface Placement {
    x: number
    y: number
    angle: number
    tilt: number
}

interface Entrance {
    animate: boolean
    delay: number
    duration: number
}

interface Interaction {
    drag: boolean
    sensitivity: number
    hoverSlow: number
    tapOpen: boolean
    openSize: number
    dim: number
}

interface Advanced {
    lens: number
    lean: number
    lookUp: number
    eyeHeight: number
    taper: number
    sideShade: number
    blurCap: number
    introSpin: number
    glide: number
    openTime: number
    pixelRatio: number
}

export interface WhirlCarouselProps {
    /** Posters, in order round the ring. Empty shows built-in gradients. */
    images?: Array<PosterItem | ImageSource>
    background?: string
    /** Slots round the whole ring. */
    cards?: number
    /** Gap between cards, 0–10 (3 = 30% of a card's width). */
    spacing?: number
    /** Card width at the 1200×900 reference frame, px. */
    cardWidth?: number
    /** Card height at the 1200×900 reference frame, px. */
    cardHeight?: number
    radius?: number
    /** Length of the motion smear, 0–10. 0 turns it off. */
    motionBlur?: number
    placement?: Partial<Placement>
    entrance?: Partial<Entrance>
    interaction?: Partial<Interaction>
    /** Idle turn rate, 0–10. */
    speed?: number
    direction?: "left" | "right"
    advanced?: Partial<Advanced>
    style?: CSSProperties
    /** Fires when a card opens/closes or settles flat in the center. */
    onOpenStateChange?: (state: OpenCardState | null) => void
    /** Increment to programmatically close the currently open card. */
    closeSignal?: number
}

// ---------------------------------------------------------------- defaults

const DEFAULT_PLACEMENT: Placement = { x: 0, y: 0, angle: 0, tilt: 0 }
const DEFAULT_ENTRANCE: Entrance = { animate: true, delay: 0, duration: 1.8 }
const DEFAULT_INTERACTION: Interaction = {
    drag: true,
    sensitivity: 5,
    hoverSlow: 4,
    tapOpen: true,
    openSize: 78,
    dim: 75,
}
const DEFAULT_ADVANCED: Advanced = {
    lens: 485,
    lean: 2,
    lookUp: 4,
    eyeHeight: -26,
    taper: -13,
    sideShade: 12,
    blurCap: 60,
    introSpin: 720,
    glide: 0.9,
    openTime: 0.75,
    pixelRatio: 2,
}

const DEFAULT_BACKGROUND = "#0D120E"
const DEFAULT_CARDS = 10
const DEFAULT_SPACING = 3
const DEFAULT_CARD_WIDTH = 460
const DEFAULT_CARD_HEIGHT = 440
const DEFAULT_RADIUS = 4
const DEFAULT_MOTION_BLUR = 5
const DEFAULT_SPEED = 4
const DEFAULT_DIRECTION: "left" | "right" = "left"

/** Shutter time per Motion Blur step, s. 5 → 1/16 s, the reference's smear. */
const SHUTTER_PER_STEP = 0.0125
/** Spin rate at Speed 10, °/s; the scale is quadratic so low values stay fine. */
const MAX_SPIN = 120
/** Hover ease time, s. */
const HOVER_EASE = 0.25
/** Widest an open card may be, as a share of the frame. */
const OPEN_MAX_WIDTH = 0.92
/** Brake time of the ring's turn while a card is open, s. */
const OPEN_BRAKE = 0.25
/** A press that moves less than this (screen px) and lifts within TAP_TIME ms is a tap. */
const TAP_SLOP = 6
const TAP_TIME = 600
/** Linear end of a coast, rad/s². */
const GLIDE_TAIL = 0.12
/** Physics substep, s. */
const SUBSTEP = 1 / 120
/** Mesh columns per card; the band's curve is smooth at this count. */
const SEGMENTS = 40
/** Most blur taps per pixel; longer smears raise the texture LOD instead. */
const MAX_TAPS = 20
/** Screen px between blur taps. A little stepping reads as the multi-exposure
 *  streaking of the look, and halves the taps against 1.5 px. */
const TAP_PX = 3
/** Drawing-buffer pixel cap. */
const MAX_PIXELS = 4_200_000

// ---------------------------------------------------------------- helpers

function isVideoUrl(url: string): boolean {
    return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url)
}

function imageOf(item: PosterItem | ImageSource): string {
    if (!item) return ""
    if (typeof item === "string") return item
    if ("video" in item && typeof item.video === "string" && item.video) return item.video
    if ("image" in item || "offsetY" in item) return imageOf((item as PosterItem).image)
    const o = item as { src?: string }
    return typeof o.src === "string" ? o.src : ""
}

function kindOf(item: PosterItem | ImageSource, src: string): "image" | "video" {
    if (item && typeof item === "object") {
        const p = item as PosterItem
        if (p.kind === "video" || (typeof p.video === "string" && p.video.length > 0)) return "video"
        if (p.kind === "image") return "image"
    }
    return isVideoUrl(src) ? "video" : "image"
}

function offsetOf(item: PosterItem | ImageSource): number {
    if (item && typeof item === "object" && "offsetY" in item) {
        const v = (item as PosterItem).offsetY
        return typeof v === "number" && isFinite(v) ? v : 0
    }
    return 0
}

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
const num = (v: unknown, d: number) => (typeof v === "number" && isFinite(v) ? v : d)

/** Built-in gradient posters, used when no images are given. */
const PLACEHOLDERS: Array<{ stops: string[]; angle: number; glow: [number, number, number, string] }> = [
    { stops: ["#5E0707", "#D8261A", "#F5901C", "#FBE08A"], angle: 90, glow: [0.5, 0.62, 0.45, "rgba(255,214,120,0.55)"] },
    { stops: ["#F3EADB", "#EADBC4"], angle: 90, glow: [0.58, 0.48, 0.42, "rgba(226,46,38,0.9)"] },
    { stops: ["#FF2A86", "#FF6FB8", "#FFC23A"], angle: 120, glow: [0.3, 0.3, 0.5, "rgba(255,240,250,0.35)"] },
    { stops: ["#2A0303", "#4A0606"], angle: 90, glow: [0.5, 0.5, 0.38, "rgba(255,80,30,0.95)"] },
    { stops: ["#FF5A00", "#FFB04A"], angle: 80, glow: [0.65, 0.35, 0.5, "rgba(255,240,215,0.55)"] },
    { stops: ["#D4176F", "#5A1A86"], angle: 135, glow: [0.25, 0.75, 0.5, "rgba(255,120,60,0.55)"] },
    { stops: ["#FFD200", "#FF8A00"], angle: 100, glow: [0.25, 0.8, 0.45, "rgba(214,24,24,0.85)"] },
    { stops: ["#FBEAD2", "#F4A37C"], angle: 60, glow: [0.7, 0.3, 0.45, "rgba(255,70,140,0.6)"] },
]

function paintPlaceholder(i: number): HTMLCanvasElement {
    const c = document.createElement("canvas")
    c.width = 320
    c.height = 400
    const g = c.getContext("2d")
    if (!g) return c
    const p = PLACEHOLDERS[i % PLACEHOLDERS.length]
    const a = (p.angle * Math.PI) / 180
    const cx = c.width / 2
    const cy = c.height / 2
    const len = Math.abs(c.width * Math.cos(a)) / 2 + Math.abs(c.height * Math.sin(a)) / 2
    const lin = g.createLinearGradient(cx - Math.cos(a) * len, cy - Math.sin(a) * len, cx + Math.cos(a) * len, cy + Math.sin(a) * len)
    p.stops.forEach((s, k) => lin.addColorStop(k / Math.max(1, p.stops.length - 1), s))
    g.fillStyle = lin
    g.fillRect(0, 0, c.width, c.height)
    const [gx, gy, gr, gc] = p.glow
    const R = gr * Math.max(c.width, c.height)
    const rad = g.createRadialGradient(gx * c.width, gy * c.height, 0, gx * c.width, gy * c.height, R)
    rad.addColorStop(0, gc)
    rad.addColorStop(1, gc.replace(/[\d.]+\)$/, "0)"))
    g.fillStyle = rad
    g.fillRect(0, 0, c.width, c.height)
    return c
}

function drawVideoPosterCanvas(
    doc: Document,
    video: HTMLVideoElement
): HTMLCanvasElement | null {
    const vw = video.videoWidth
    const vh = video.videoHeight
    if (!vw || !vh) return null
    const MAX = 1280
    const scale = Math.min(1, MAX / Math.max(vw, vh))
    const c = doc.createElement("canvas")
    c.width = Math.max(1, Math.round(vw * scale))
    c.height = Math.max(1, Math.round(vh * scale))
    const g = c.getContext("2d")
    if (!g) return null
    g.imageSmoothingQuality = "high"
    g.drawImage(video, 0, 0, c.width, c.height)

    // Subtle frosted play indicator at bottom-right so video moments stand out on the ring
    const minDim = Math.min(c.width, c.height)
    const r = Math.max(22, Math.round(minDim * 0.085))
    const pad = Math.max(20, Math.round(minDim * 0.065))
    const cx = c.width - pad - r
    const cy = c.height - pad - r

    g.save()
    g.beginPath()
    g.arc(cx, cy, r, 0, Math.PI * 2)
    g.fillStyle = "rgba(12, 10, 9, 0.68)"
    g.fill()
    g.lineWidth = Math.max(2, r * 0.08)
    g.strokeStyle = "rgba(251, 191, 36, 0.85)"
    g.stroke()

    const tri = r * 0.42
    g.beginPath()
    g.moveTo(cx - tri * 0.42, cy - tri * 0.62)
    g.lineTo(cx + tri * 0.72, cy)
    g.lineTo(cx - tri * 0.42, cy + tri * 0.62)
    g.closePath()
    g.fillStyle = "#ffffff"
    g.fill()
    g.restore()

    return c
}

// ---------------------------------------------------------------- shaders

const VS = `#version 300 es
precision highp float;
in vec2 aP;
uniform float uA;          // card centre angle, 0 = front
uniform float uR;          // ring radius at mid height
uniform vec2 uSize;        // card W, H now (ref px); grows toward the open size
uniform vec2 uExt;         // mesh extension in u, v units
uniform float uTaper;      // radius change top vs bottom (fraction)
uniform float uScale;      // entrance scale
uniform float uLeanA;      // -lean, rad
uniform float uPitchA;     // -pitch, rad
uniform float uEye;
uniform float uDc;         // camera to ring axis
uniform float uLens;
uniform vec2 uCentre;      // recentring shift (ref px)
uniform float uRollA;      // roll, rad (clockwise)
uniform vec2 uK;           // ref px -> NDC
uniform vec2 uOff;         // NDC offset
uniform float uLift;       // entrance rise (ref px)
uniform float uPivot;      // lean pivot: the front card's middle (ring z)
uniform float uE;          // open progress: 0 = in the ring, 1 = flat in front
out vec2 vUV;
out float vCos;
vec3 rotX(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}
vec3 rotY(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
}
void main() {
  float u = mix(-0.5 - uExt.x, 0.5 + uExt.x, aP.x);
  float v = mix(-0.5 - uExt.y, 0.5 + uExt.y, aP.y);
  // k = how much of the ring pose is left. A card in the ring is k = 1; an
  // opening card unbends, turns to face the eye and drops the ring's lean,
  // pitch, roll and offsets as k falls to 0.
  float k = 1.0 - uE;
  float sc = mix(uScale, 1.0, uE);
  // The card about its own centre, bent round a circle of radius R / k.
  // Written with sin^2(t/2) so the flat limit keeps its precision.
  vec3 L;
  vec3 nl;
  float tk = uR * uTaper * v * k;
  if (k > 1e-4) {
    float Rb = uR / k;
    float t = u * uSize.x / Rb;
    float st = sin(t), ct = cos(t), sh = sin(0.5 * t);
    L = vec3(Rb * st + tk * st, v * uSize.y, -2.0 * Rb * sh * sh + tk * ct);
    nl = normalize(vec3(st, -uR * uTaper * k / uSize.y, ct));
  } else {
    L = vec3(u * uSize.x, v * uSize.y, 0.0);
    nl = vec3(0.0, 0.0, 1.0);
  }
  L *= sc;
  // ring pose of the card's centre (full lean, pitch), in camera space
  vec3 C = rotY(vec3(0.0, 0.0, uR * uScale), uA);
  C.z -= uPivot;
  C = rotX(C, uLeanA);
  C.z += uPivot;
  C = rotX(vec3(C.x, C.y - uEye, C.z - uDc), uPitchA);
  // open pose: flat, centred in the frame, at the front plane
  vec3 F = vec3(uCentre, -uLens);
  vec3 c = mix(C, F, uE) + rotX(rotX(rotY(L, uA * k), uLeanA * k), uPitchA * k);
  vec3 n = rotX(rotX(rotY(nl, uA * k), uLeanA * k), uPitchA * k);
  vCos = dot(n, normalize(-c));
  float w = -c.z / uLens;
  vec2 s = c.xy / w - uCentre + vec2(0.0, uLift * k);
  float ra = uRollA * k;
  float cr = cos(ra), sr = sin(ra);
  s = vec2(s.x * cr + s.y * sr, -s.x * sr + s.y * cr);
  vec2 ndc = s * uK + uOff * k;
  vUV = vec2(u, v);
  gl_Position = vec4(ndc * w, 0.0, w);
}`

const FS = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUV;
in float vCos;
uniform sampler2D uTex;
uniform vec4 uCrop;        // uv scale xy, offset zw
uniform vec2 uSize;
uniform float uRad;
uniform float uBlur;       // blur half-width, u units
uniform int uTaps;
uniform float uShade;
uniform float uAlpha;
out vec4 o;
// Rounded-card coverage with a per-edge screen-space ramp: the SDF's own
// gradient through the q->screen Jacobian, so a grazing card's top and bottom
// stay one pixel sharp while its narrow sides stay smooth.
float cover(vec2 q, vec2 qdx, vec2 qdy) {
  vec2 d = abs(q) - (uSize * 0.5 - uRad);
  vec2 m = max(d, 0.0);
  float lm = length(m);
  float sd = lm + min(max(d.x, d.y), 0.0) - uRad;
  vec2 gq = lm > 1e-4 ? m / lm : (d.x > d.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  gq *= sign(q + 1e-6);
  float aa = max(length(vec2(dot(gq, qdx), dot(gq, qdy))), 1e-4);
  return clamp(0.5 - sd / aa, 0.0, 1.0);
}
void main() {
  if (vCos <= 0.0) discard;
  vec2 q = vUV * uSize;
  vec2 qdx = dFdx(q), qdy = dFdy(q);
  vec2 uv = vec2(vUV.x + 0.5, 0.5 - vUV.y) * uCrop.xy + uCrop.zw;
  vec4 acc;
  if (uTaps <= 1) {
    float cv = cover(q, qdx, qdy);
    acc = vec4(texture(uTex, clamp(uv, 0.0, 1.0)).rgb, 1.0) * cv;
  } else {
    // Box motion blur along the band. The card's extent on this row is
    // known in closed form (straight sides, rounded corners), so coverage is
    // the window's overlap with it and every tap lands on the picture: no
    // per-tap outline test, and no taps spent on the gap.
    float hh = uSize.y * 0.5;
    float dy = max(0.0, abs(q.y) - (hh - uRad));
    float hw = uSize.x * 0.5 - uRad + sqrt(max(uRad * uRad - dy * dy, 0.0));
    float b = uBlur * uSize.x;
    float lo = max(q.x - b, -hw);
    float hi = min(q.x + b, hw);
    if (hi <= lo) discard;
    float covH = (hi - lo) / (2.0 * b);
    float gyv = max(length(vec2(qdx.y, qdy.y)), 1e-4);
    float covV = clamp((hh - abs(q.y)) / gyv + 0.5, 0.0, 1.0);
    float gxu = max(length(vec2(qdx.x, qdy.x)), 1e-4);
    float span = (hi - lo) / gxu;            // screen px the taps cover
    float n = clamp(ceil(span / ${TAP_PX.toFixed(1)}), 1.0, ${MAX_TAPS.toFixed(1)});
    vec2 ts = vec2(textureSize(uTex, 0));
    vec2 gx = dFdx(uv) * ts, gy = dFdy(uv) * ts;
    float lod = max(0.0, 0.5 * log2(max(dot(gx, gx), dot(gy, gy))))
              + max(0.0, log2(span / (${TAP_PX.toFixed(1)} * ${MAX_TAPS.toFixed(1)})));
    vec3 col = vec3(0.0);
    for (int i = 0; i < ${MAX_TAPS}; i++) {
      if (float(i) >= n) break;
      float x = mix(lo, hi, (float(i) + 0.5) / n) / uSize.x;
      vec2 uv2 = clamp(vec2(x + 0.5, 0.5 - vUV.y) * uCrop.xy + uCrop.zw, 0.0, 1.0);
      col += textureLod(uTex, uv2, lod).rgb;
    }
    acc = vec4(col / n, 1.0) * (covH * covV);
  }
  float shade = 1.0 - uShade * (1.0 - clamp(vCos, 0.0, 1.0));
  o = vec4(acc.rgb * shade, acc.a) * uAlpha;
}`

// ---------------------------------------------------------------- engine

interface Settings {
    background: string
    cards: number
    gapFrac: number
    W: number
    H: number
    radius: number
    motionBlur: number
    placement: Placement
    entrance: Entrance
    interaction: Interaction
    speed: number
    dir: number
    adv: Advanced
}

interface Slot {
    src: string
    kind: "image" | "video"
    offsetY: number
}

interface TexEntry {
    tex: WebGLTexture | null
    w: number
    h: number
    source: TexImageSource | null
    ready: boolean
}

interface Geo {
    R: number
    arc: number
    step: number
    taper: number
    sc: number
    cl: number
    sl: number
    cp: number
    sp: number
    leanA: number
    pitchA: number
    eye: number
    Dc: number
    P: number
    cx: number
    cy: number
    lift: number
    pivot: number
    /** Containment: shrinks the composition when the band outgrows the frame. */
    fit: number
}

function makeGeo(s: Settings, sc: number, lift: number, withFit = true, pose: Pose = guardPose(s)): Geo {
    const N = Math.max(1, Math.round(s.cards))
    const R = (N * s.W * (1 + s.gapFrac)) / (2 * Math.PI)
    const lean = (pose.lean * Math.PI) / 180
    const pitch = (pose.pitch * Math.PI) / 180
    const g: Geo = {
        R,
        arc: s.W / R,
        step: (2 * Math.PI) / N,
        taper: s.adv.taper / 100,
        sc,
        cl: Math.cos(-lean),
        sl: Math.sin(-lean),
        cp: Math.cos(-pitch),
        sp: Math.sin(-pitch),
        leanA: -lean,
        pitchA: -pitch,
        eye: (s.adv.eyeHeight / 100) * s.H,
        Dc: Math.max(40, s.adv.lens) + R,
        P: Math.max(40, s.adv.lens),
        cx: 0,
        cy: 0,
        lift: 0,
        pivot: R * sc,
        fit: 1,
    }
    // Recentre on the front card's middle at rest scale, so the band sits in
    // the middle of the frame whatever the lens and lean.
    const top = projectRaw(g, 0, 0.5, s.H, 1).y
    const bottom = projectRaw(g, 0, -0.5, s.H, 1).y
    g.cx = 0
    g.cy = (top + bottom) / 2
    g.lift = lift
    if (withFit) g.fit = fitOf(s)
    return g
}

/** The band's lean (Lean + Placement Tilt) and camera pitch as drawn, in degrees. */
interface Pose {
    lean: number
    pitch: number
}
/** Least band the frame must show, in card areas times the containment fit (see guardPose). */
const MIN_VISIBLE = 0.4
/** Nearest the front card may come to the eye, as a share of Lens. */
const MIN_DEPTH = 0.2
/**
 * Furthest the front card may sit off the view axis when the pitch has to
 * give way. Past every single-control extreme (Eye Height ±150 is 58°).
 */
const MAX_OFF_AXIS = 60
const poseCache = new Map<string, Pose>()

function guardPose(s: Settings): Pose {
    const want = s.adv.lean + s.placement.tilt
    const key = [s.cards, s.gapFrac, s.W, s.H, s.adv.lens, want, s.adv.lookUp, s.adv.eyeHeight, s.adv.taper].join()
    const hit = poseCache.get(key)
    if (hit) return hit
    const fit = s.placement.tilt !== 0 ? fitOf(s) : undefined
    let pose: Pose = { lean: leanFor(s, want, s.adv.lookUp, fit), pitch: s.adv.lookUp }
    if (isNaN(pose.lean)) {
        const up = (Math.atan2(-(s.adv.eyeHeight / 100) * s.H, Math.max(40, s.adv.lens)) * 180) / Math.PI
        const pitch = clamp(s.adv.lookUp, up - MAX_OFF_AXIS, up + MAX_OFF_AXIS)
        const lean = leanFor(s, want, pitch, fit)
        pose = { lean: isNaN(lean) ? want : lean, pitch }
    }
    if (poseCache.size > 16) poseCache.clear()
    poseCache.set(key, pose)
    return pose
}

function leanFor(s: Settings, want: number, pitch: number, fit?: number): number {
    const ok = (lean: number) => visibleShare(s, { lean, pitch }, fit) >= MIN_VISIBLE
    if (ok(want)) return want
    const first = want > 0 ? -1 : 1
    const STEP = 3
    for (let d = STEP; d <= 180; d += STEP) {
        for (const sg of [first, -first]) {
            const l = want + sg * d
            if (Math.abs(l) > 90 || !ok(l)) continue
            let lo = want + sg * (d - STEP)
            let hi = l
            for (let i = 0; i < 9; i++) {
                const m = (lo + hi) / 2
                if (ok(m)) hi = m
                else lo = m
            }
            return hi
        }
    }
    return NaN
}

function visibleShare(s: Settings, pose: Pose, fit?: number): number {
    const g = makeGeo(s, 1, 0, false, pose)
    for (const v of [-0.5, 0.5]) if (projectRaw(g, 0, v, s.H, 1).w < MIN_DEPTH) return 0
    const f = fit ?? outlineFit(g, s.H)
    const NA = 96
    const NV = 4
    const hx = REF_W / 2 / f
    const hy = REF_H / 2 / f
    const px: number[] = []
    const py: number[] = []
    const okP: boolean[] = []
    for (let i = 0; i <= NA; i++) {
        for (let j = 0; j <= NV; j++) {
            projectRaw(g, -Math.PI + (i / NA) * 2 * Math.PI, -0.5 + j / NV, s.H, 1)
            px.push(clamp(PR.x, -hx, hx))
            py.push(clamp(PR.y, -hy, hy))
            okP.push(PR.cos > 0 && PR.w >= MIN_DEPTH)
        }
    }
    let area = 0
    for (let i = 0; i < NA; i++) {
        for (let j = 0; j < NV; j++) {
            const q = [i * (NV + 1) + j, (i + 1) * (NV + 1) + j, (i + 1) * (NV + 1) + j + 1, i * (NV + 1) + j + 1]
            if (!q.every((k) => okP[k])) continue
            let a2 = 0
            for (let k = 0; k < 4; k++) {
                const p = q[k]
                const n = q[(k + 1) % 4]
                a2 += px[p] * py[n] - px[n] * py[p]
            }
            area += Math.abs(a2) / 2
        }
    }
    return (area / (s.W * s.H)) * f
}

const fitCache = { key: "", fit: 1 }
function fitOf(s: Settings): number {
    const key = [s.cards, s.gapFrac, s.W, s.H, s.adv.lens, s.adv.lean, s.adv.lookUp, s.adv.eyeHeight, s.adv.taper].join()
    if (key === fitCache.key) return fitCache.fit
    const fit = outlineFit(makeGeo({ ...s, placement: { ...s.placement, tilt: 0 } }, 1, 0, false), s.H)
    fitCache.key = key
    fitCache.fit = fit
    return fit
}

function outlineFit(g: Geo, H: number): number {
    let mx = 0
    let my = 0
    for (let i = 0; i <= 256; i++) {
        const a = -Math.PI + (i / 256) * 2 * Math.PI
        for (let v = -0.5; v <= 0.5; v += 0.25) {
            projectRaw(g, a, v, H, 1)
            if (PR.cos <= 0 || PR.w <= 0) continue
            mx = Math.max(mx, Math.abs(PR.x))
            my = Math.max(my, Math.abs(PR.y))
        }
    }
    const MARGIN = 0.97
    return Math.min(1, (MARGIN * REF_W) / 2 / Math.max(1, mx), (MARGIN * REF_H) / 2 / Math.max(1, my))
}

const PR = { x: 0, y: 0, cos: 0, w: 1 }
function projectRaw(g: Geo, a: number, v: number, H: number, sc: number) {
    const r = g.R * (1 + g.taper * v)
    let x = r * Math.sin(a) * sc
    let y = v * H * sc
    let z = r * Math.cos(a) * sc
    let nx = Math.sin(a)
    let ny = (-g.R * g.taper) / H
    let nz = Math.cos(a)
    const nl = Math.sqrt(nx * nx + ny * ny + nz * nz)
    nx /= nl
    ny /= nl
    nz /= nl
    z -= g.pivot
    let t = y * g.cl - z * g.sl
    z = y * g.sl + z * g.cl + g.pivot
    y = t
    t = ny * g.cl - nz * g.sl
    nz = ny * g.sl + nz * g.cl
    ny = t
    y -= g.eye
    z -= g.Dc
    t = y * g.cp - z * g.sp
    z = y * g.sp + z * g.cp
    y = t
    t = ny * g.cp - nz * g.sp
    nz = ny * g.sp + nz * g.cp
    ny = t
    const len = Math.sqrt(x * x + y * y + z * z) || 1
    PR.cos = (nx * -x + ny * -y + nz * -z) / len
    const w = -z / g.P
    PR.w = w
    PR.x = x / w - g.cx
    PR.y = y / w - g.cy + g.lift
    return PR
}

function mergeSettings(p: WhirlCarouselProps): Settings {
    const placement = { ...DEFAULT_PLACEMENT, ...(p.placement || {}) }
    const entrance = { ...DEFAULT_ENTRANCE, ...(p.entrance || {}) }
    const interaction = { ...DEFAULT_INTERACTION, ...(p.interaction || {}) }
    const adv = { ...DEFAULT_ADVANCED, ...(p.advanced || {}) }
    return {
        background: p.background ?? DEFAULT_BACKGROUND,
        cards: clamp(Math.round(num(p.cards, DEFAULT_CARDS)), 3, 30),
        gapFrac: clamp(num(p.spacing, DEFAULT_SPACING), 0, 10) * 0.1,
        W: clamp(num(p.cardWidth, DEFAULT_CARD_WIDTH), 40, 2000),
        H: clamp(num(p.cardHeight, DEFAULT_CARD_HEIGHT), 40, 2000),
        radius: Math.max(0, num(p.radius, DEFAULT_RADIUS)),
        motionBlur: clamp(num(p.motionBlur, DEFAULT_MOTION_BLUR), 0, 10),
        placement: {
            x: num(placement.x, 0),
            y: num(placement.y, 0),
            angle: num(placement.angle, 0),
            tilt: num(placement.tilt, 0),
        },
        entrance: {
            animate: entrance.animate !== false,
            delay: Math.max(0, num(entrance.delay, DEFAULT_ENTRANCE.delay)),
            duration: Math.max(0.05, num(entrance.duration, DEFAULT_ENTRANCE.duration)),
        },
        interaction: {
            drag: interaction.drag !== false,
            sensitivity: clamp(num(interaction.sensitivity, DEFAULT_INTERACTION.sensitivity), 0, 10),
            hoverSlow: clamp(num(interaction.hoverSlow, DEFAULT_INTERACTION.hoverSlow), 0, 10),
            tapOpen: interaction.tapOpen !== false,
            openSize: clamp(num(interaction.openSize, DEFAULT_INTERACTION.openSize), 20, 100),
            dim: clamp(num(interaction.dim, DEFAULT_INTERACTION.dim), 0, 100),
        },
        speed: clamp(num(p.speed, DEFAULT_SPEED), 0, 10),
        dir: p.direction === "right" ? 1 : -1,
        adv: {
            lens: num(adv.lens, DEFAULT_ADVANCED.lens),
            lean: num(adv.lean, DEFAULT_ADVANCED.lean),
            lookUp: num(adv.lookUp, DEFAULT_ADVANCED.lookUp),
            eyeHeight: num(adv.eyeHeight, DEFAULT_ADVANCED.eyeHeight),
            taper: num(adv.taper, DEFAULT_ADVANCED.taper),
            sideShade: num(adv.sideShade, DEFAULT_ADVANCED.sideShade),
            blurCap: num(adv.blurCap, DEFAULT_ADVANCED.blurCap),
            introSpin: num(adv.introSpin, DEFAULT_ADVANCED.introSpin),
            glide: Math.max(0.05, num(adv.glide, DEFAULT_ADVANCED.glide)),
            openTime: clamp(num(adv.openTime, DEFAULT_ADVANCED.openTime), 0.15, 3),
            pixelRatio: clamp(num(adv.pixelRatio, DEFAULT_ADVANCED.pixelRatio), 0.5, 3),
        },
    }
}

interface Engine {
    setSettings(s: Settings): void
    setSlots(slots: Slot[]): void
    setOnOpenStateChange(cb: ((state: OpenCardState | null) => void) | undefined): void
    closeOpen(): void
    destroy(): void
}

function createEngine(
    root: HTMLDivElement,
    canvas: HTMLCanvasElement,
    initial: Settings,
    initialOpenCb?: (state: OpenCardState | null) => void
): Engine {
    let S = initial
    let slots: Slot[] = []
    let onOpenStateChange = initialOpenCb
    let lastOpenKey = "null"
    const win = root.ownerDocument.defaultView || window
    const reduced = win.matchMedia ? win.matchMedia("(prefers-reduced-motion: reduce)") : null

    // --- GL state
    let gl: WebGL2RenderingContext | null = null
    let prog: WebGLProgram | null = null
    let vao: WebGLVertexArrayObject | null = null
    let vertCount = 0
    let aniso: { TEXTURE_MAX_ANISOTROPY_EXT: number } | null = null
    let maxAniso = 1
    let timerExt: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null
    const U: Record<string, WebGLUniformLocation | null> = {}
    const texBySrc = new Map<string, TexEntry>()
    let placeholderTex: TexEntry[] = []
    let lost = false

    // --- size
    let cssW = 0
    let cssH = 0
    let shown = 1
    let quality = 1
    let bufW = 0
    let bufH = 0
    let pendingResize = true

    // --- motion
    let theta = 0
    let omega = 0
    let introAngle = 0
    let visTheta = 0
    let omegaVis = 0
    let hover = 0
    let hovering = false
    let entranceT = -1
    let entranceDone = false
    let acc = 0

    // --- pointer
    let openSlot: number | null = null
    let openPos = 0
    let openVel = 0
    let openTarget = 0
    let openWrap = 0
    let downX = 0
    let downY = 0
    let downT = 0
    let downId = -1
    let omegaAtDown = 0

    let dragging = false
    let dragId = -1
    let dragTheta0 = 0
    let dragPhi0 = 0
    let ptrX = 0.5
    let ptrY = 0.5
    let dragTarget = 0
    const samples: Array<{ t: number; th: number }> = []

    // --- loop
    let raf = 0
    let visible = true
    let pageVisible = !root.ownerDocument.hidden
    let lastTick = 0
    let lastDraw = 0
    let lastStep = 0
    const gaps: number[] = []
    let period = 1000 / 60
    let dirty = true
    let frameCount = 0

    // --- adaptive quality (GPU timer)
    const queries: Array<{ q: WebGLQuery; level: number }> = []
    let gpuEma = 0
    let slowFor = 0
    let goodFor = 0

    function emitOpenState(next: OpenCardState | null) {
        const key = next
            ? `${next.index}:${Math.round(next.width)}:${Math.round(next.height)}:${next.settled}`
            : "null"
        if (key === lastOpenKey) return
        lastOpenKey = key
        onOpenStateChange?.(next)
    }

    function initGL(): boolean {
        const ctx = canvas.getContext("webgl2", {
            alpha: true,
            antialias: false,
            depth: false,
            stencil: false,
            premultipliedAlpha: true,
            preserveDrawingBuffer: false,
            powerPreference: "low-power",
        })
        if (!ctx) return false
        gl = ctx
        const sh = (type: number, src: string) => {
            const s = ctx.createShader(type)
            if (!s) return null
            ctx.shaderSource(s, src)
            ctx.compileShader(s)
            if (!ctx.getShaderParameter(s, ctx.COMPILE_STATUS) && !ctx.isContextLost()) {
                console.warn("WhirlCarousel shader:", ctx.getShaderInfoLog(s))
                return null
            }
            return s
        }
        const vs = sh(ctx.VERTEX_SHADER, VS)
        const fs = sh(ctx.FRAGMENT_SHADER, FS)
        if (!vs || !fs) return false
        const p = ctx.createProgram()
        if (!p) return false
        ctx.attachShader(p, vs)
        ctx.attachShader(p, fs)
        ctx.bindAttribLocation(p, 0, "aP")
        ctx.linkProgram(p)
        if (!ctx.getProgramParameter(p, ctx.LINK_STATUS) && !ctx.isContextLost()) {
            console.warn("WhirlCarousel link:", ctx.getProgramInfoLog(p))
            return false
        }
        prog = p
        const names = [
            "uA", "uR", "uSize", "uExt", "uTaper", "uScale", "uLeanA", "uPitchA", "uEye", "uDc", "uLens", "uE",
            "uCentre", "uRollA", "uK", "uOff", "uLift", "uPivot", "uTex", "uCrop", "uRad", "uBlur", "uTaps",
            "uShade", "uAlpha",
        ]
        for (const n of names) U[n] = ctx.getUniformLocation(p, n)
        const verts = new Float32Array(SEGMENTS * 6 * 2)
        let k = 0
        for (let i = 0; i < SEGMENTS; i++) {
            const a = i / SEGMENTS
            const b = (i + 1) / SEGMENTS
            const quad = [a, 0, b, 0, a, 1, a, 1, b, 0, b, 1]
            for (const q of quad) verts[k++] = q
        }
        vertCount = SEGMENTS * 6
        vao = ctx.createVertexArray()
        ctx.bindVertexArray(vao)
        const buf = ctx.createBuffer()
        ctx.bindBuffer(ctx.ARRAY_BUFFER, buf)
        ctx.bufferData(ctx.ARRAY_BUFFER, verts, ctx.STATIC_DRAW)
        ctx.enableVertexAttribArray(0)
        ctx.vertexAttribPointer(0, 2, ctx.FLOAT, false, 0, 0)
        ctx.bindVertexArray(null)
        aniso =
            (ctx.getExtension("EXT_texture_filter_anisotropic") as { TEXTURE_MAX_ANISOTROPY_EXT: number } | null) ||
            null
        maxAniso = aniso ? Math.min(8, ctx.getParameter(0x84ff) as number) : 1
        timerExt = ctx.getExtension("EXT_disjoint_timer_query_webgl2") as {
            TIME_ELAPSED_EXT: number
            GPU_DISJOINT_EXT: number
        } | null
        queries.length = 0
        ctx.useProgram(p)
        ctx.uniform1i(U.uTex, 0)
        ctx.disable(ctx.DEPTH_TEST)
        ctx.disable(ctx.CULL_FACE)
        ctx.enable(ctx.BLEND)
        ctx.blendFunc(ctx.ONE, ctx.ONE_MINUS_SRC_ALPHA)
        placeholderTex = PLACEHOLDERS.map((_, i) => uploadEntry({ tex: null, w: 0, h: 0, source: paintPlaceholder(i), ready: true }))
        texBySrc.forEach((e) => {
            e.tex = null
            if (e.ready && e.source) uploadEntry(e)
        })
        pendingResize = true
        return true
    }

    function uploadEntry(e: TexEntry): TexEntry {
        const ctx = gl
        if (!ctx || !e.source) return e
        try {
            if (e.tex) ctx.deleteTexture(e.tex)
            const t = ctx.createTexture()
            ctx.bindTexture(ctx.TEXTURE_2D, t)
            ctx.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, false)
            ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
            ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, ctx.RGBA, ctx.UNSIGNED_BYTE, e.source)
            ctx.generateMipmap(ctx.TEXTURE_2D)
            ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR_MIPMAP_LINEAR)
            ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR)
            ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE)
            ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE)
            if (aniso) ctx.texParameterf(ctx.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso)
            e.tex = t
            const src = e.source as { width: number; height: number }
            e.w = src.width
            e.h = src.height
        } catch {
            e.tex = null
            e.ready = false
        }
        return e
    }

    function loadImage(src: string) {
        if (texBySrc.has(src)) return
        const e: TexEntry = { tex: null, w: 0, h: 0, source: null, ready: false }
        texBySrc.set(src, e)
        const img = new win.Image()
        img.crossOrigin = "anonymous"
        img.decoding = "async"
        img.onload = () => {
            if (!texBySrc.has(src)) return
            const MAX = 1280
            const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight))
            let source: TexImageSource = img
            if (k < 1) {
                const c = root.ownerDocument.createElement("canvas")
                c.width = Math.max(1, Math.round(img.naturalWidth * k))
                c.height = Math.max(1, Math.round(img.naturalHeight * k))
                const g = c.getContext("2d")
                if (g) {
                    g.imageSmoothingQuality = "high"
                    g.drawImage(img, 0, 0, c.width, c.height)
                    source = c
                }
            }
            e.source = source
            e.ready = true
            if (gl && !lost) uploadEntry(e)
            wake()
        }
        img.onerror = () => {
            e.ready = false
        }
        img.src = src
    }

    function loadVideoPoster(src: string) {
        if (texBySrc.has(src)) return
        const e: TexEntry = { tex: null, w: 0, h: 0, source: null, ready: false }
        texBySrc.set(src, e)

        const video = root.ownerDocument.createElement("video")
        video.crossOrigin = "anonymous"
        video.muted = true
        video.playsInline = true
        video.preload = "auto"

        let captured = false
        let finalized = false

        const capture = (isFinal: boolean) => {
            if (!texBySrc.has(src)) return
            if (finalized) return
            if (isFinal) finalized = true
            const poster = drawVideoPosterCanvas(root.ownerDocument, video)
            if (!poster) return
            captured = true
            e.source = poster
            e.ready = true
            if (gl && !lost) uploadEntry(e)
            wake()
            if (isFinal) {
                video.removeAttribute("src")
                video.load()
            }
        }

        const onLoadedMetadata = () => {
            if (!texBySrc.has(src)) return
            const target =
                isFinite(video.duration) && video.duration > 0.6
                    ? Math.min(1.5, video.duration * 0.15)
                    : 0.25
            try {
                video.currentTime = target
            } catch {
                // ignore seek failure; loadeddata fallback still runs
            }
        }

        const onLoadedData = () => {
            if (!captured) capture(false)
        }

        const onSeeked = () => {
            capture(true)
        }

        const onError = () => {
            if (!captured) e.ready = false
        }

        video.addEventListener("loadedmetadata", onLoadedMetadata, { once: true })
        video.addEventListener("loadeddata", onLoadedData, { once: true })
        video.addEventListener("seeked", onSeeked, { once: true })
        video.addEventListener("error", onError, { once: true })
        video.src = src
        video.load()
    }

    // ---------------------------------------------------------- sizing

    const ro = new ResizeObserver((entries) => {
        for (const en of entries) {
            const cr = en.contentRect
            cssW = cr.width
            cssH = cr.height
        }
        measureShown()
        pendingResize = true
        wake()
    })
    ro.observe(root)

    function measureShown() {
        if (!cssW) return
        const r = root.getBoundingClientRect()
        const s = clamp(r.width / cssW, 1, 2)
        if (Math.abs(s - shown) / shown > 0.05) {
            shown = s
            pendingResize = true
        }
    }

    function applyResize() {
        if (!gl) return
        pendingResize = false
        const dpr = Math.min(win.devicePixelRatio || 1, S.adv.pixelRatio) * shown * quality
        let w = Math.max(1, Math.round(cssW * dpr))
        let h = Math.max(1, Math.round(cssH * dpr))
        const px = w * h
        if (px > MAX_PIXELS) {
            const k = Math.sqrt(MAX_PIXELS / px)
            w = Math.max(1, Math.round(w * k))
            h = Math.max(1, Math.round(h * k))
        }
        if (w !== bufW || h !== bufH) {
            bufW = w
            bufH = h
            canvas.width = w
            canvas.height = h
        }
    }

    // ---------------------------------------------------------- geometry

    function entranceState(): { sc: number; alpha: number; lift: number; p: number } {
        const e = S.entrance
        if (!e.animate || entranceDone || isReduced()) return { sc: 1, alpha: 1, lift: 0, p: 1 }
        if (entranceT < 0) return { sc: 0.45, alpha: 0, lift: 0, p: 0 }
        const p = clamp((entranceT - e.delay) / e.duration, 0, 1)
        const q = 1 - Math.pow(1 - p, 3)
        return { sc: 0.45 + 0.55 * q, alpha: clamp(p / 0.3, 0, 1), lift: (1 - q) * 0.25 * S.H, p }
    }

    function phiAt(g: Geo, x: number): number {
        let aMax = Math.PI / 2
        for (let a = 0.02; a < Math.PI; a += 0.02) {
            projectRaw(g, a, 0, S.H, 1)
            if (PR.cos <= 0.02) {
                aMax = a - 0.02
                break
            }
        }
        const xr = projectRaw(g, aMax, 0, S.H, 1).x
        const xl = projectRaw(g, -aMax, 0, S.H, 1).x
        projectRaw(g, 0.01, 0, S.H, 1)
        const slope0 = 0.01 / Math.max(1e-6, PR.x - projectRaw(g, 0, 0, S.H, 1).x)
        if (x >= xr) return aMax + (x - xr) * slope0
        if (x <= xl) return -aMax + (x - xl) * slope0
        let lo = -aMax
        let hi = aMax
        for (let i = 0; i < 32; i++) {
            const m = (lo + hi) / 2
            if (projectRaw(g, m, 0, S.H, 1).x < x) lo = m
            else hi = m
        }
        return (lo + hi) / 2
    }

    function pointerToView(u: number, v: number, fit: number): { x: number; y: number } {
        const k = (Math.min(cssH, cssW / REF_ASPECT) / REF_H) * fit
        const X = (u - 0.5) * cssW - (S.placement.x / 100) * cssW
        const Yup = (0.5 - v) * cssH + (S.placement.y / 100) * cssH
        const xr = X / k
        const yr = Yup / k
        const r = (S.placement.angle * Math.PI) / 180
        const c = Math.cos(r)
        const s = Math.sin(r)
        return { x: xr * c - yr * s, y: xr * s + yr * c }
    }

    function isReduced() {
        return !!(reduced && reduced.matches)
    }

    // ---------------------------------------------------------- physics

    function autoRate(): number {
        if (isReduced()) return 0
        const base = MAX_SPIN * (S.speed / 10) * (S.speed / 10)
        return S.dir * ((base * Math.PI) / 180) * (1 - (S.interaction.hoverSlow / 10) * hover)
    }

    function isHolding() {
        return openSlot !== null && openTarget === 1
    }

    function step(dt: number): boolean {
        const e = S.entrance
        let entering = false
        if (e.animate && !entranceDone && !isReduced()) {
            if (entranceT >= 0) {
                entranceT += dt
                if (entranceT >= e.delay + e.duration) entranceDone = true
            }
            entering = !entranceDone
        }
        if (e.animate && !isReduced()) {
            const st = entranceState()
            const A = (((S.adv.introSpin * Math.PI) / 180) * e.duration) / 3
            introAngle = S.dir * A * (1 - Math.pow(1 - st.p, 3))
        } else introAngle = 0

        const ht = hovering && !dragging ? 1 : 0
        hover += (ht - hover) * (1 - Math.exp(-dt / HOVER_EASE))
        if (Math.abs(ht - hover) < 1e-3) hover = ht

        acc += dt
        const holding = isHolding()
        const target = holding ? 0 : autoRate()
        const tau = holding ? Math.min(S.adv.glide, OPEN_BRAKE) : S.adv.glide
        const wo = 5.8 / S.adv.openTime
        while (acc >= SUBSTEP) {
            acc -= SUBSTEP
            if (openSlot !== null) {
                openVel += (wo * wo * (openTarget - openPos) - 2 * wo * openVel) * SUBSTEP
                openPos += openVel * SUBSTEP
            }
            if (dragging) {
                theta = dragTarget
            } else {
                omega += (target - omega) * (1 - Math.exp(-SUBSTEP / tau))
                const left = target - omega
                const tail = GLIDE_TAIL * SUBSTEP
                omega = Math.abs(left) <= tail ? target : omega + Math.sign(left) * tail
                theta += omega * SUBSTEP
            }
        }
        if (dragging) theta = dragTarget
        let opening = false
        if (openSlot !== null) {
            if (Math.abs(openTarget - openPos) < 1e-3 && Math.abs(openVel) < 1e-2) {
                openPos = openTarget
                openVel = 0
                if (openTarget === 0) {
                    openSlot = null
                    setCursor()
                }
            } else opening = true
        }

        const total = theta + introAngle
        const inst = dt > 0 ? (total - visTheta) / dt : 0
        visTheta = total
        omegaVis += (inst - omegaVis) * (1 - Math.exp(-dt / 0.05))
        if (Math.abs(omegaVis) < 1e-4 && Math.abs(inst) < 1e-4) omegaVis = 0

        return (
            dragging ||
            entering ||
            opening ||
            Math.abs(omega) > 1e-5 ||
            (!dragging && !isHolding() && Math.abs(autoRate() - omega) > 1e-5) ||
            Math.abs(omegaVis) > 1e-4 ||
            hover !== ht
        )
    }

    // ---------------------------------------------------------- draw

    function contentOf(s: number): { entry: TexEntry; offY: number } | null {
        const useImages = slots.length > 0
        const M = useImages ? slots.length : placeholderTex.length
        const idx = ((s % M) + M) % M
        let entry: TexEntry | undefined
        let offY = 0
        if (useImages) {
            const sl = slots[idx]
            const e = sl.src ? texBySrc.get(sl.src) : undefined
            if (e && e.tex) entry = e
            offY = sl.offsetY
        }
        if (!entry) entry = placeholderTex[idx % placeholderTex.length]
        if (!entry || !entry.tex) return null
        return { entry, offY }
    }

    function setCrop(entry: TexEntry, boxAspect: number, offY: number) {
        if (!gl) return
        const ia = entry.w / Math.max(1, entry.h)
        let sx = 1
        let sy = 1
        let ox = 0
        let oy = 0
        if (ia > boxAspect) {
            sx = boxAspect / ia
            ox = (1 - sx) / 2
        } else {
            sy = ia / boxAspect
            const pos = clamp(50 - (offY / 250) * 50, 0, 100) / 100
            oy = (1 - sy) * pos
        }
        gl.uniform4f(U.uCrop, sx, sy, ox, oy)
    }

    function draw() {
        if (!gl || !prog || lost) return
        if (pendingResize) applyResize()
        const ctx = gl
        const N = Math.max(1, Math.round(S.cards))
        const st = entranceState()
        const g = makeGeo(S, st.sc, st.lift)

        let q: WebGLQuery | null = null
        if (timerExt && queries.length < 4) {
            q = ctx.createQuery()
            if (q) ctx.beginQuery(timerExt.TIME_ELAPSED_EXT, q)
        }

        ctx.viewport(0, 0, bufW, bufH)
        ctx.clearColor(0, 0, 0, 0)
        ctx.clear(ctx.COLOR_BUFFER_BIT)

        if (st.alpha > 0 && cssW > 0 && cssH > 0) {
            ctx.useProgram(prog)
            ctx.bindVertexArray(vao)
            const k = (Math.min(cssH, cssW / REF_ASPECT) / REF_H) * g.fit
            const devPerRef = k * (bufW / cssW)

            const shutter = S.motionBlur * SHUTTER_PER_STEP
            let blurArc = Math.abs(omegaVis) * shutter
            blurArc = Math.min(blurArc, (S.adv.blurCap / 100) * g.arc)
            const blurHalfU = blurArc / g.arc / 2
            const frontScale = (g.P / (g.Dc - g.R)) * g.sc
            const blurPx = blurArc * g.R * frontScale * devPerRef
            const taps = blurPx > 1 ? 2 : 1
            const marginRef = 2 / Math.max(1e-3, devPerRef) / Math.max(0.2, g.sc)
            const extU = (taps > 1 ? blurHalfU : 0) + marginRef / S.W
            const extV = marginRef / S.H

            const roll = (S.placement.angle * Math.PI) / 180
            ctx.uniform1f(U.uE, 0)
            ctx.uniform1f(U.uR, g.R)
            ctx.uniform2f(U.uSize, S.W, S.H)
            ctx.uniform2f(U.uExt, extU, extV)
            ctx.uniform1f(U.uTaper, g.taper)
            ctx.uniform1f(U.uScale, g.sc)
            ctx.uniform1f(U.uLeanA, g.leanA)
            ctx.uniform1f(U.uPitchA, g.pitchA)
            ctx.uniform1f(U.uEye, g.eye)
            ctx.uniform1f(U.uDc, g.Dc)
            ctx.uniform1f(U.uLens, g.P)
            ctx.uniform2f(U.uCentre, g.cx, g.cy)
            ctx.uniform1f(U.uLift, g.lift)
            ctx.uniform1f(U.uPivot, g.pivot)
            ctx.uniform1f(U.uRollA, roll)
            ctx.uniform2f(U.uK, (2 * k) / cssW, (2 * k) / cssH)
            ctx.uniform2f(U.uOff, (2 * S.placement.x) / 100, (-2 * S.placement.y) / 100)
            ctx.uniform1f(U.uRad, Math.min(S.radius, S.W / 2, S.H / 2))
            ctx.uniform1f(U.uBlur, taps > 1 ? blurHalfU : 0)
            ctx.uniform1i(U.uTaps, taps)
            ctx.uniform1f(U.uShade, clamp(S.adv.sideShade / 100, 0, 1))
            const openE = clamp(openPos, 0, 1)
            ctx.uniform1f(U.uAlpha, st.alpha * (1 - (S.interaction.dim / 100) * openE))
            ctx.activeTexture(ctx.TEXTURE0)

            const total = theta + introAngle
            const sMin = Math.ceil((-Math.PI - total) / g.step + 1e-9)
            const cardAspect = S.W / S.H
            for (let j = 0; j < N; j++) {
                const s = sMin + j
                if (s === openSlot) continue
                const a = total + s * g.step
                let seen = false
                for (let ui = -1; ui <= 1 && !seen; ui += 0.5) {
                    const aa = a + ui * (0.5 + extU) * g.arc
                    for (let vi = -0.5; vi <= 0.5; vi += 1) {
                        projectRaw(g, aa, vi, S.H, g.sc)
                        if (PR.cos > 0) {
                            seen = true
                            break
                        }
                    }
                }
                if (!seen) continue
                const c = contentOf(s)
                if (!c) continue
                ctx.bindTexture(ctx.TEXTURE_2D, c.entry.tex)
                setCrop(c.entry, cardAspect, c.offY)
                ctx.uniform1f(U.uA, a)
                ctx.drawArrays(ctx.TRIANGLES, 0, vertCount)
            }

            if (openSlot !== null) {
                const c = contentOf(openSlot)
                if (c) {
                    const e = openE
                    const ia = c.entry.w / Math.max(1, c.entry.h)
                    let hCss = (S.interaction.openSize / 100) * cssH
                    let wCss = hCss * ia
                    const maxW = OPEN_MAX_WIDTH * cssW
                    if (wCss > maxW) {
                        wCss = maxW
                        hCss = wCss / ia
                    }
                    const Wc = S.W + (wCss / k - S.W) * e
                    const Hc = S.H + (hCss / k - S.H) * e
                    const a = total + openSlot * g.step - openWrap
                    ctx.uniform1f(U.uE, e)
                    ctx.uniform2f(U.uSize, Wc, Hc)
                    ctx.uniform2f(U.uExt, marginRef / Wc, marginRef / Hc)
                    ctx.uniform1f(U.uBlur, 0)
                    ctx.uniform1i(U.uTaps, 1)
                    ctx.uniform1f(U.uRad, Math.min(S.radius, Wc / 2, Hc / 2))
                    ctx.uniform1f(U.uAlpha, st.alpha)
                    ctx.bindTexture(ctx.TEXTURE_2D, c.entry.tex)
                    setCrop(c.entry, Wc / Hc, c.offY)
                    ctx.uniform1f(U.uA, a)
                    ctx.drawArrays(ctx.TRIANGLES, 0, vertCount)

                    if (openTarget === 1 && slots.length > 0) {
                        const M = slots.length
                        const idx = ((openSlot % M) + M) % M
                        emitOpenState({
                            index: idx,
                            width: wCss,
                            height: hCss,
                            settled: openE > 0.94,
                        })
                    } else {
                        emitOpenState(null)
                    }
                } else {
                    emitOpenState(null)
                }
            } else {
                emitOpenState(null)
            }
            ctx.bindVertexArray(null)
        }

        if (q && timerExt) {
            ctx.endQuery(timerExt.TIME_ELAPSED_EXT)
            queries.push({ q, level: quality })
        }
        pollQueries()
    }

    const LEVELS = [1, 0.8, 0.65]
    function pollQueries() {
        const ctx = gl
        if (!ctx || !timerExt) return
        while (queries.length) {
            const head = queries[0]
            if (!ctx.getQueryParameter(head.q, ctx.QUERY_RESULT_AVAILABLE)) break
            queries.shift()
            const disjoint = ctx.getParameter(timerExt.GPU_DISJOINT_EXT)
            const ms = (ctx.getQueryParameter(head.q, ctx.QUERY_RESULT) as number) / 1e6
            ctx.deleteQuery(head.q)
            if (disjoint || head.level !== quality || frameCount < 30) continue
            gpuEma = gpuEma ? gpuEma * 0.9 + ms * 0.1 : ms
        }
    }

    function adaptQuality(dtMs: number, intervalMs: number) {
        if (!timerExt || !gpuEma) return
        const li = LEVELS.indexOf(quality)
        if (gpuEma > 0.85 * intervalMs) {
            slowFor += dtMs
            goodFor = 0
            if (slowFor > 500 && li < LEVELS.length - 1) {
                quality = LEVELS[li + 1]
                pendingResize = true
                slowFor = 0
                gpuEma = 0
            }
        } else if (gpuEma < 0.4 * intervalMs) {
            goodFor += dtMs
            slowFor = 0
            if (goodFor > 4000 && li > 0) {
                quality = LEVELS[li - 1]
                pendingResize = true
                goodFor = 0
                gpuEma = 0
            }
        } else {
            slowFor = 0
            goodFor = 0
        }
    }

    // ---------------------------------------------------------- loop

    function schedule() {
        if (!raf && visible && pageVisible && !lost) raf = win.requestAnimationFrame(tick)
    }

    function wake() {
        dirty = true
        schedule()
    }

    function tick(now: number) {
        raf = 0
        if (!visible || !pageVisible || lost) return
        if (lastTick) {
            const gap = now - lastTick
            if (gap > 2 && gap < 100) {
                gaps.push(gap)
                if (gaps.length > 9) gaps.shift()
                const sorted = [...gaps].sort((a, b) => a - b)
                period = sorted[sorted.length >> 1]
            }
        }
        lastTick = now
        const every = Math.max(1, Math.floor(16.7 / period + 0.1))
        if (lastDraw && now - lastDraw < (every - 0.5) * period && !dirty) {
            raf = win.requestAnimationFrame(tick)
            return
        }
        const dtMs = lastStep && now - lastStep < 100 ? now - lastStep : 1000 / 60
        lastStep = now
        lastDraw = now
        frameCount++
        if (frameCount % 30 === 0) measureShown()
        if (entranceT < 0 && S.entrance.animate) entranceT = 0
        const busy = step(dtMs / 1000)
        dirty = false
        draw()
        adaptQuality(dtMs, 1000 / 60)
        if (busy) raf = win.requestAnimationFrame(tick)
        else {
            lastStep = 0
            lastDraw = 0
            lastTick = 0
        }
    }

    // ---------------------------------------------------------- pointer

    function onDown(e: PointerEvent) {
        if (e.button > 0) return
        if (e.pointerType === "mouse") e.preventDefault()
        downX = e.clientX
        downY = e.clientY
        downT = performance.now()
        downId = e.pointerId
        omegaAtDown = omega
        if (isHolding() || !S.interaction.drag) return
        const r = root.getBoundingClientRect()
        ptrX = (e.clientX - r.left) / r.width
        ptrY = (e.clientY - r.top) / r.height
        const st = entranceState()
        const g = makeGeo(S, st.sc, st.lift)
        const v = pointerToView(ptrX, ptrY, g.fit)
        dragging = true
        dragId = e.pointerId
        dragTheta0 = theta
        dragTarget = theta
        dragPhi0 = phiAt(g, v.x)
        omega = 0
        samples.length = 0
        samples.push({ t: performance.now(), th: theta })
        try {
            root.setPointerCapture(e.pointerId)
        } catch {
            /* ignore */
        }
        root.style.cursor = "grabbing"
        wake()
    }

    function onMove(e: PointerEvent) {
        const r = root.getBoundingClientRect()
        const nx = (e.clientX - r.left) / r.width
        const ny = (e.clientY - r.top) / r.height
        if (nx === ptrX && ny === ptrY && !dragging) return
        ptrX = nx
        ptrY = ny
        if (e.pointerType === "mouse" && !hovering) {
            hovering = true
            wake()
        }
        if (!dragging || e.pointerId !== dragId) return
        if (e.pointerType === "mouse" && e.buttons === 0) {
            endDrag()
            return
        }
        const st = entranceState()
        const g = makeGeo(S, st.sc, st.lift)
        const v = pointerToView(nx, ny, g.fit)
        const mult = S.interaction.sensitivity / 5
        dragTarget = dragTheta0 + (phiAt(g, v.x) - dragPhi0) * mult
        const t = performance.now()
        samples.push({ t, th: dragTarget })
        while (samples.length > 2 && t - samples[0].t > 100) samples.shift()
        wake()
    }

    function endDrag(tap = false) {
        if (!dragging) return
        dragging = false
        theta = dragTarget
        const t = performance.now()
        const last = samples[samples.length - 1]
        const first = samples[0]
        if (tap) {
            omega = omegaAtDown
        } else if (last && first && last !== first && t - last.t < 60 && last.t - first.t > 5) {
            omega = ((last.th - first.th) / (last.t - first.t)) * 1000
            const cap = (1440 * Math.PI) / 180
            omega = clamp(omega, -cap, cap)
        } else omega = 0
        try {
            root.releasePointerCapture(dragId)
        } catch {
            /* ignore */
        }
        dragId = -1
        setCursor()
        wake()
    }

    function setCursor() {
        root.style.cursor =
            openSlot !== null && openTarget === 1
                ? "zoom-out"
                : dragging
                  ? "grabbing"
                  : S.interaction.drag
                    ? "grab"
                    : S.interaction.tapOpen
                      ? "pointer"
                      : ""
    }

    function pick(u: number, v: number): number | null {
        const st = entranceState()
        const g = makeGeo(S, st.sc, st.lift)
        const p = pointerToView(u, v, g.fit)
        let a = phiAt(g, p.x)
        let h = 0
        const H = S.H
        for (let i = 0; i < 12; i++) {
            projectRaw(g, a, h, H, g.sc)
            const fx = PR.x - p.x
            const fy = PR.y - p.y
            if (fx * fx + fy * fy < 0.01) break
            projectRaw(g, a + 1e-4, h, H, g.sc)
            const ax = (PR.x - p.x - fx) / 1e-4
            const ay = (PR.y - p.y - fy) / 1e-4
            projectRaw(g, a, h + 1e-4, H, g.sc)
            const hx = (PR.x - p.x - fx) / 1e-4
            const hy = (PR.y - p.y - fy) / 1e-4
            const det = ax * hy - ay * hx
            if (Math.abs(det) < 1e-9) return null
            a -= (fx * hy - fy * hx) / det
            h -= (ax * fy - ay * fx) / det
            a = clamp(a, -Math.PI, Math.PI)
            h = clamp(h, -2, 2)
        }
        projectRaw(g, a, h, H, g.sc)
        const err = Math.hypot(PR.x - p.x, PR.y - p.y)
        if (err > 2 || Math.abs(h) > 0.5 || PR.cos <= 0) return null
        const total = theta + introAngle
        const sIdx = Math.round((a - total) / g.step)
        const off = a - (total + sIdx * g.step)
        if (Math.abs(off) > g.arc / 2) return null
        return sIdx
    }

    function onTap(e: PointerEvent) {
        if (openSlot !== null && (openTarget === 1 || openPos > 0.15)) {
            openTarget = openTarget === 1 ? 0 : 1
            if (openTarget === 0) emitOpenState(null)
            setCursor()
            wake()
            return
        }
        if (!S.interaction.tapOpen) return
        const r = root.getBoundingClientRect()
        const s = pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
        if (s === null) return
        if (openSlot !== null && openSlot !== s) return
        if (openSlot === null) {
            openPos = 0
            openVel = 0
            const N = Math.max(1, Math.round(S.cards))
            const a = theta + introAngle + (s * 2 * Math.PI) / N
            openWrap = 2 * Math.PI * Math.round(a / (2 * Math.PI))
        }
        openSlot = s
        openTarget = 1
        setCursor()
        wake()
    }

    function onUp(e: PointerEvent) {
        if (e.pointerId === downId) {
            downId = -1
            const tap =
                e.type === "pointerup" &&
                Math.hypot(e.clientX - downX, e.clientY - downY) < TAP_SLOP &&
                performance.now() - downT < TAP_TIME
            if (e.pointerId === dragId) endDrag(tap)
            if (tap) onTap(e)
        } else if (e.pointerId === dragId) endDrag()
        if (e.pointerType !== "mouse" && hovering) {
            hovering = false
            wake()
        }
    }

    function onLeave(e: PointerEvent) {
        if (e.pointerType === "mouse" && hovering) {
            hovering = false
            wake()
        }
    }

    const cancelNative = (e: Event) => {
        if (dragging) e.preventDefault()
    }

    const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape" && openSlot !== null && openTarget === 1) {
            openTarget = 0
            emitOpenState(null)
            setCursor()
            wake()
        }
    }
    root.ownerDocument.addEventListener("keydown", onKey)

    root.addEventListener("pointerdown", onDown)
    root.addEventListener("pointermove", onMove)
    root.addEventListener("pointerup", onUp)
    root.addEventListener("pointercancel", onUp)
    root.addEventListener("lostpointercapture", onUp)
    root.addEventListener("pointerleave", onLeave)
    root.addEventListener("dragstart", cancelNative)
    root.addEventListener("selectstart", cancelNative)

    // ---------------------------------------------------------- visibility

    const io = new IntersectionObserver((entries) => {
        for (const en of entries) visible = en.isIntersecting
        if (visible) wake()
    })
    io.observe(root)
    const onVis = () => {
        pageVisible = !root.ownerDocument.hidden
        lastStep = 0
        if (pageVisible) wake()
    }
    root.ownerDocument.addEventListener("visibilitychange", onVis)
    const onReduced = () => wake()
    reduced?.addEventListener?.("change", onReduced)

    // ---------------------------------------------------------- context loss

    const onLost = (e: Event) => {
        e.preventDefault()
        lost = true
        canvas.style.visibility = "hidden"
        root.style.background = S.background
        if (raf) win.cancelAnimationFrame(raf)
        raf = 0
    }
    const onRestored = () => {
        lost = false
        canvas.style.visibility = ""
        root.style.background = ""
        gl = null
        prog = null
        bufW = 0
        bufH = 0
        if (initGL()) wake()
    }
    canvas.addEventListener("webglcontextlost", onLost)
    canvas.addEventListener("webglcontextrestored", onRestored)

    if (!initGL()) {
        gl = null
    }
    setCursor()
    wake()

    return {
        setSettings(s: Settings) {
            const reTune = s.adv.pixelRatio !== S.adv.pixelRatio
            S = s
            if (reTune) pendingResize = true
            if (!S.interaction.drag && dragging) endDrag()
            if (!S.interaction.tapOpen && openSlot !== null) {
                openTarget = 0
                emitOpenState(null)
            }
            setCursor()
            wake()
        },
        setSlots(next: Slot[]) {
            slots = next
            const keep = new Set(next.map((s) => s.src).filter(Boolean))
            texBySrc.forEach((e, src) => {
                if (!keep.has(src)) {
                    if (gl && e.tex) gl.deleteTexture(e.tex)
                    texBySrc.delete(src)
                }
            })
            for (const s of next) {
                if (!s.src) continue
                if (s.kind === "video") loadVideoPoster(s.src)
                else loadImage(s.src)
            }
            wake()
        },
        setOnOpenStateChange(cb) {
            onOpenStateChange = cb
        },
        closeOpen() {
            if (openSlot !== null && openTarget === 1) {
                openTarget = 0
                emitOpenState(null)
                setCursor()
                wake()
            }
        },
        destroy() {
            if (raf) win.cancelAnimationFrame(raf)
            raf = 0
            ro.disconnect()
            io.disconnect()
            root.ownerDocument.removeEventListener("visibilitychange", onVis)
            root.ownerDocument.removeEventListener("keydown", onKey)
            reduced?.removeEventListener?.("change", onReduced)
            root.removeEventListener("pointerdown", onDown)
            root.removeEventListener("pointermove", onMove)
            root.removeEventListener("pointerup", onUp)
            root.removeEventListener("pointercancel", onUp)
            root.removeEventListener("lostpointercapture", onUp)
            root.removeEventListener("pointerleave", onLeave)
            root.removeEventListener("dragstart", cancelNative)
            root.removeEventListener("selectstart", cancelNative)
            canvas.removeEventListener("webglcontextlost", onLost)
            canvas.removeEventListener("webglcontextrestored", onRestored)
            if (gl) {
                texBySrc.forEach((e) => e.tex && gl!.deleteTexture(e.tex))
                placeholderTex.forEach((e) => e.tex && gl!.deleteTexture(e.tex))
            }
            texBySrc.clear()
        },
    }
}

// ---------------------------------------------------------------- component

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 1200
 * @framerIntrinsicHeight 900
 */
function __OriginkitBase_WhirlCarousel(props: WhirlCarouselProps) {
    const {
        images = [
            { image: { alt: "", src: "https://images.unsplash.com/photo-1640951613773-54706e06851d?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D" }, offsetY: 0 },
            { image: { alt: "", src: "https://images.unsplash.com/photo-1742210667338-5e503bcb0ea1?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D" }, offsetY: 250 },
            { image: { alt: "", src: "https://images.unsplash.com/photo-1607364611429-93933b339d85?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D" }, offsetY: -24 },
            { image: { alt: "", src: "https://images.unsplash.com/photo-1697681841187-2b59aa9aecf3?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D" }, offsetY: 88 },
            { image: { alt: "", src: "https://images.unsplash.com/photo-1776898921749-33f75b2b9dce?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D" }, offsetY: 0 },
        ],
        background = "#000000",
        cards = 10,
        spacing = 3,
        cardWidth = 400,
        cardHeight = 400,
        radius = 4,
        motionBlur = 5,
        placement,
        entrance,
        interaction,
        speed = 1.4,
        direction = DEFAULT_DIRECTION,
        advanced,
        style,
        onOpenStateChange,
        closeSignal = 0,
    } = props

    const rootRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const engineRef = useRef<Engine | null>(null)

    const settings = mergeSettings({
        background,
        cards,
        spacing,
        cardWidth,
        cardHeight,
        radius,
        motionBlur,
        placement: { ...DEFAULT_PLACEMENT, ...placement },
        entrance: { ...DEFAULT_ENTRANCE, ...entrance },
        interaction: { ...DEFAULT_INTERACTION, ...interaction },
        speed,
        direction,
        advanced: { ...DEFAULT_ADVANCED, ...advanced },
    })
    const settingsKey = JSON.stringify(settings)
    const slotList: Slot[] = (Array.isArray(images) ? images : [])
        .map((it) => {
            const src = imageOf(it)
            return { src, kind: kindOf(it, src), offsetY: offsetOf(it) }
        })
        .filter((s) => !!s.src)
    const slotKey = JSON.stringify(slotList)
    const latest = useRef({ settings, slotList, onOpenStateChange })
    latest.current = { settings, slotList, onOpenStateChange }

    useEffect(() => {
        const root = rootRef.current
        const canvas = canvasRef.current
        if (!root || !canvas) return
        const eng = createEngine(root, canvas, latest.current.settings, latest.current.onOpenStateChange)
        eng.setSlots(latest.current.slotList)
        engineRef.current = eng
        return () => {
            eng.destroy()
            engineRef.current = null
        }
    }, [])

    useEffect(() => {
        engineRef.current?.setOnOpenStateChange(onOpenStateChange)
    }, [onOpenStateChange])

    useEffect(() => {
        engineRef.current?.setSettings(latest.current.settings)
    }, [settingsKey])

    useEffect(() => {
        engineRef.current?.setSlots(latest.current.slotList)
    }, [slotKey])

    useEffect(() => {
        if (closeSignal > 0) {
            engineRef.current?.closeOpen()
        }
    }, [closeSignal])

    return (
        <div
            ref={rootRef}
            style={{
                position: "relative",
                width: "100%",
                height: "100%",
                aspectRatio: `${REF_W} / ${REF_H}`,
                overflow: "hidden",
                touchAction: "pan-y",
                userSelect: "none",
                WebkitUserSelect: "none",
                ...style,
            }}
        >
            <canvas
                ref={canvasRef}
                style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    display: "block",
                    background,
                }}
            />
        </div>
    )
}

// ---------------------------------------------------------------- controls

const __originkitPresetProps = {
    interaction: {
        drag: true,
        hoverSlow: 4,
        sensitivity: 2.5,
    },
    advanced: {
        lean: 10,
        lens: 470,
        glide: 0.9,
        taper: -8,
        lookUp: 6,
        blurCap: 60,
        eyeHeight: 25,
        introSpin: 720,
        sideShade: 12,
        pixelRatio: 3,
    },
}

export default function WhirlCarousel(props: WhirlCarouselProps) {
    const merged: WhirlCarouselProps = {
        ...props,
        interaction: { ...__originkitPresetProps.interaction, ...(props.interaction || {}) },
        advanced: { ...__originkitPresetProps.advanced, ...(props.advanced || {}) },
    }
    return <__OriginkitBase_WhirlCarousel {...merged} />
}
