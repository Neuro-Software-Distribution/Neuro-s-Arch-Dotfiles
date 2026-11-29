import { RUNTIME_DIR } from "../../env.ts"
import { Box, DrawingArea, EventBox } from "./widget.ts"
import Gdk from "gi://Gdk?version=3.0"
import { interval, timeout, execAsync } from "astal"
import { toggleModal, isModalOpen, onModalChange } from "./cmodal.ts"
import { togglePlayer, isPlayerOpen, onPlayerChange, playPauseActive } from "./player.ts"
import { makePlane, strokePath, tiltText, fillQuad } from "./proj.ts"
import { NEON, f, onColorChange } from "./colors.ts"
import { attentionGlow, drawAttentionEdge } from "./attention.ts"
import { animOn } from "./config.ts"
import { polygonRects } from "./input-region.ts"
import { CYBER_DIR, scaleOf } from "../../env.ts"

const sh = (c) => execAsync(["sh", "-c", c]).catch(() => "")
const statePolls = new Map<string, { promise: Promise<string>, until: number }>()
const pollState = (cmd: string): Promise<string> => {
 const old = statePolls.get(cmd)
 if (old && Date.now() < old.until) return old.promise
 const entry = { promise: null as any, until: Infinity }
 entry.promise = execAsync(["timeout", "--kill-after=1s", "4s", "sh", "-c", cmd])
 .catch(() => "").then(out => { entry.until = Date.now() + 1000; return out })
 statePolls.set(cmd, entry)
 return entry.promise
}
const shBool = (c) => pollState(c).then(o => /\b(on|yes|true|1|enabled|RUNNING)\b/i.test(o.trim()))
import { TITLE, ICONF } from "./fonts.ts"

const VERT_TILES = [
 { key: "vol", icon: "", label: "", sc: "V", state: () => pollState("wpctl get-volume @DEFAULT_AUDIO_SINK@").then(o => !/MUTED/.test(o)) },
 { key: "brt", icon: "", label: "", sc: "I", state: () => Promise.resolve(true) },
 { key: "music", icon: "", label: "", sc: "O", eq: true, state: () => pollState("playerctl -a status 2>/dev/null").then(o => /playing/i.test(o)) },
]
const HORIZ_TILES = [
 { key: "rec", icon: "", label: "", sc: "R", state: () => shBool(`[ -f "${RUNTIME_DIR}/recording" ] && echo 1 || echo 0`) },
 { key: "wifi", icon: "", label: "", sc: "N", state: () => shBool("nmcli radio wifi") },
 { key: "bt", icon: "", label: "", sc: "B", state: () => shBool("bluetoothctl show | grep Powered") },
 { key: "pwr", icon: "", label: "", sc: "P" },
]

const VSW = 44, VSH = 42, VG = 6
const HSW = 50, HSH = 48, HG = 8
const BADGE = 19, BGAP = 5

const VPLANE_W = BADGE + BGAP + VSW

const HPLANE_W = 4 * HSW + 3 * HG
const HPLANE_H = HSH + BGAP + BADGE -15
const hsp = makePlane({ w: HPLANE_W, h: HPLANE_H, yaw: -15, pitch: 20, roll: 3.2, focal: 1050, dist: 1050, pad: 20 })

const VLAYOUT: { k: string; x: number; y: number; w: number; h: number }[] = [
 { k: "vol", x: BADGE + BGAP, y: 0, w: VSW, h: VSH },
 { k: "brt", x: BADGE + BGAP, y: VSH + VG, w: VSW, h: VSH },
 { k: "music", x: BADGE + BGAP, y: 2 * (VSH + VG), w: VSW, h: VSH },
]

const HLAYOUT: { k: string; x: number; y: number; w: number; h: number }[] = [
 { k: "rec", x: 0, y: 0, w: HSW, h: HSH },
 { k: "wifi", x: HSW + HG, y: 0, w: HSW, h: HSH },
 { k: "bt", x: 2 * (HSW + HG), y: 0, w: HSW, h: HSH },
 { k: "pwr", x: 3 * (HSW + HG), y: 0, w: HSW, h: HSH },
]

const tileOf = (k: string) => [...VERT_TILES, ...HORIZ_TILES].find(t => t.key === k)!

const eqBars = [0.3, 0.5, 0.4, 0.6, 0.45]
let musicPlaying = false
const drawEq = (ctx, plane, s, edge, alpha) => {
 const n = eqBars.length, cw = s.w * 0.46, x0 = s.x + s.w / 2 - cw / 2
 const baseY = s.y + s.h * 0.66, maxH = s.h * 0.40, slot = cw / n, bw = slot * 0.6
 for (let i = 0; i < n; i++) {
     const bh = (0.16 + eqBars[i] * 0.84) * maxH
     fillQuad(ctx, plane, x0 + i * slot, baseY - bh, x0 + i * slot + bw, baseY, edge, alpha)
 }
}
const drawBadgeBox = (ctx, plane, bx, by, bsz, sc, edge, labelCol = edge) => {
 if (!sc) return
 const p00 = plane.project(bx, by), p10 = plane.project(bx + bsz, by)
 const p11 = plane.project(bx + bsz, by + bsz), p01 = plane.project(bx, by + bsz)
 const [r, g, b] = f(edge)
 const [lr, lg, lb] = f(labelCol)
 const quad = () => { ctx.newPath(); ctx.moveTo(p00[0], p00[1]); ctx.lineTo(p10[0], p10[1]); ctx.lineTo(p11[0], p11[1]); ctx.lineTo(p01[0], p01[1]); ctx.closePath() }
 quad(); ctx.setSourceRGBA(0.008, 0.043, 0.06, 0.92); ctx.fill()
 quad(); ctx.setSourceRGBA(r, g, b, 0.85); ctx.setLineWidth(1.2); ctx.stroke()
 const ccx = (p00[0] + p10[0] + p11[0] + p01[0]) / 4, ccy = (p00[1] + p10[1] + p11[1] + p01[1]) / 4
 const ang = Math.atan2(p10[1] - p00[1], p10[0] - p00[0])
 const psc = Math.hypot(p10[0] - p00[0], p10[1] - p00[1]) / bsz
 ctx.save(); ctx.translate(ccx, ccy); ctx.rotate(ang*0.38); ctx.scale(psc, psc)
 ctx.selectFontFace(TITLE, 0, 1); ctx.setFontSize(bsz * 0.58)
 const tw = ctx.textExtents(sc).width
 ctx.setSourceRGBA(lr, lg, lb, 0.97); ctx.moveTo(-tw / 2, bsz * 0.2); ctx.showText(sc)
 ctx.restore()
}

const vertSlotFrame = (x: number, y: number, w: number, h: number): [number, number][] => {
 const step = Math.max(5, h * 0.05)
 const jog = Math.max(5, w * 0.35)
 const cutTR = Math.max(3, Math.min(w, h) * 0)
 const cutBR = Math.max(4, Math.min(w, h) * 0.14)
 const cutBL = Math.max(2, Math.min(w, h) * 0.08)
 return [
 [x + 1 + jog + 4, y + 1],
 [x + 1 + jog, y + 1 + step * 0.5],
 [x + 1, y - 1 + step],
 [x + 1, y + h - 1 - cutBL],
 [x + 1 + cutBL, y + h - 1],
 [x + w - 1 - cutBR, y + h - 1],
 [x + w - 1, y + h - 1 - cutBR],
 [x + w - 1, y + 1 + cutTR],
 [x + w - 1 - cutTR, y + 1],
 [x + 1 + jog + 4, y + 1],
 ]
}

const horizSlotFrame = (x: number, y: number, w: number, h: number): [number, number][] => {
    const nx = Math.max(6, w * 0.32)
    const nw = Math.max(14, w * 0.40)
    const nd = Math.max(1, h * 0.02)
    const dw = nw * 0.10
    const chamferH = Math.max(2, h * 0.05)
    const chamferW = Math.max(3, h * 0.08)
    const vertAfter = Math.max(6, h * 0.20)
    const cutBL = Math.max(2, Math.min(w, h) * 0.10)
    return [
        [x + 1, y + 1],
        [x + 1 + nx, y + 1],
        [x + 1 + nx + dw, y + 1 + nd],
        [x + 1 + nx + nw - dw, y + 1 + nd],
        [x + 1 + nx + nw, y + 1],
        [x + w - 1, y + 1],
        [x + w - 1, y + h - 1 - chamferH - vertAfter],
        [x + w - 1 - chamferW, y + h - 1 - vertAfter],
        [x + w - 1 - chamferW, y + h - 1],
        [x + 1 + cutBL, y + h - 1],
        [x + 1, y + h - 1 - cutBL],
        [x + 1, y + 1],
    ]}
const pip = (px: number, py: number, poly: [number, number][]) => {
 let inside = false
 for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
 const [xi, yi] = poly[i], [xj, yj] = poly[j]
 if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside
 }
 return inside
}
const hoverers: any[] = []
const hoverBus: any = { key: null }
const kickHover = () => { for (const h of hoverers) h() }

// Blend icons and shortcut badges to the active secondary palette while the
// shared attention renderer advances that accent around each frame.
const controlAccent = (base: number[], progress: number, active: boolean): number[] => {
 const amount = active ? 1 : Math.max(0, Math.min(1, progress))
 return base.map((value, i) => value + (NEON.press[i] - value) * amount)
}

const makeHover = (layout: typeof VLAYOUT, hv: any, getHovered: () => string | null, area: any, tickMs = 40) => {
 let hoverT: any = null
 const pump = () => {
     let busy = false
     const hovered = getHovered()
     if (!animOn("animInteraction")) {
         for (const s of layout) hv[s.k] = hovered === s.k ? 1 : 0
         if (hoverT) { hoverT.cancel(); hoverT = null }
         area.queue_draw(); return
     }
     for (const s of layout) { const tgt = hovered === s.k ? 1 : 0; const cur = hv[s.k] || 0; if (Math.abs(tgt - cur) > 0.015) { hv[s.k] = cur + (tgt - cur) * 0.3; busy = true } else if (cur !== tgt) hv[s.k] = tgt }
     if (busy) { area.queue_draw(); if (!hoverT) hoverT = interval(tickMs, pump) }
     else if (hoverT) { hoverT.cancel(); hoverT = null }
 }
 const kick = () => pump()
 return { kick, cancel: () => hoverT && (hoverT.cancel(), (hoverT = null)) }
}

const VertDock = (mon?: any) => {
 const layout = VLAYOUT
 const vsp = makePlane({ w: VPLANE_W, h: layout.length * VSH + (layout.length - 1) * VG - 15,
     yaw: -30, pitch: 12, roll: 1, focal: 1050, dist: 1050, pad: 20 })
 const S = scaleOf(mon)
 let destroyed = false
 const on = {}, open = {}, hv = {}
  const area = DrawingArea({}); area.set_size_request(Math.round((vsp.width + 10) * S), Math.round((vsp.height + 20) * S))
 const inputRects = layout.flatMap(s => polygonRects(vertSlotFrame(s.x, s.y, s.w, s.h)
     .map(([u, v]) => vsp.project(u, v).map(n => n * S))))
 area._hudInputRects = () => inputRects
 const recolorV = onColorChange(() => area.queue_draw())
 area.connect("draw", (_w, ctx) => {
 ctx.scale(S, S)
 for (const s of layout) {
 const t = tileOf(s.k), hov = hv[s.k] || 0, edge = controlAccent(NEON.dockv, hov, !!open[s.k])
 const fr = vertSlotFrame(s.x, s.y, s.w, s.h)
 const [br, bg, bb] = f([4, 9, 13])
 ctx.newPath(); fr.map(([u, v]) => vsp.project(u, v)).forEach(([x, y]: [number, number], j: number) => j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath()
 ctx.setSourceRGBA(br + hov * 0.05, bg + hov * 0.09, bb + hov * 0.11, 0.55 + hov * 0.2); ctx.fill()
 strokePath(ctx, vsp, fr, NEON.dockv, 0.6, 1.0, true)
 if (hov > 0 || open[s.k]) drawAttentionEdge(ctx, fr.map(([u, v]) => vsp.project(u, v)), open[s.k] ? 1 : hov, false, 0.65)
  const isz = s.h * 0.35
  const ialpha = Math.min(1, (on[s.k] ? 1 : 0.78) + hov * 0.22)
  if (t.eq) drawEq(ctx, vsp, s, edge, ialpha)
  else tiltText(ctx, vsp, s.x + s.w / 2, s.y + s.h * 0.60, t.icon, ICONF, isz, edge, ialpha, { align: "c", extraRotate: 0.10, glow: ((on[s.k] ? 0.4 : 0) + hov * 0.5) * attentionGlow() })
 drawBadgeBox(ctx, vsp, 0, s.y + (s.h - BADGE) / 2, BADGE, t.sc, edge)
 }
 return false
 })
 const hitSlot = (x: number, y: number): string | null => {
 for (const s of layout) if (pip(x, y, vertSlotFrame(s.x, s.y, s.w, s.h).map(([u, v]) => vsp.project(u, v)) as [number, number][])) return s.k
 return null
 }
 let openRefresh = () => {}
 const hover = makeHover(layout, hv, () => hoverBus.key, area)
 hoverers.push(hover.kick)
 const evt = EventBox({ child: area })
 let musicTap: any = null
 try { evt.add_events(Gdk.EventMask.BUTTON_PRESS_MASK | Gdk.EventMask.POINTER_MOTION_MASK | Gdk.EventMask.LEAVE_NOTIFY_MASK) } catch {}
 evt.connect("button-press-event", (_w, e) => { let x = 0, y = 0; try { const c = e.get_coords?.(); if (c) { x = c[1] / S; y = c[2] / S } } catch {} const k = hitSlot(x, y); if (!k) return false; if (k === "music") { let dbl = false; try { dbl = e.get_event_type() === Gdk.EventType.DOUBLE_BUTTON_PRESS } catch {} if (dbl) { if (musicTap) { musicTap.cancel(); musicTap = null } playPauseActive() } else { if (musicTap) musicTap.cancel(); musicTap = timeout(230, () => { musicTap = null; togglePlayer(); openRefresh() }) } } else if (k === "rec") { sh(`${CYBER_DIR}/scripts/screenrecord`); openRefresh() } else { toggleModal(k); openRefresh() } return false })
 evt.connect("motion-notify-event", (_w, e) => { let x = 0, y = 0; try { const c = e.get_coords?.(); if (c) { x = c[1] / S; y = c[2] / S } } catch {} hoverBus.key = hitSlot(x, y); kickHover(); return false })
 evt.connect("leave-notify-event", () => { hoverBus.key = null; kickHover(); return false })
 openRefresh = () => { let ch = false; for (const s of layout) { const o = s.k === "music" ? isPlayerOpen() : isModalOpen(s.k); if (o !== open[s.k]) { open[s.k] = o; ch = true } } if (ch) area.queue_draw() }
 const stateRefresh = () => { if (destroyed || !area.get_mapped()) return; layout.forEach(s => { const t = tileOf(s.k); (t.state ? t.state() : Promise.resolve(true)).then(v => { if (destroyed) return; if (v !== on[s.k]) { on[s.k] = v; area.queue_draw() } }).catch(() => {}) }) }
 stateRefresh()
 let mTick: any = null
 const eqPump = () => {
     if (destroyed || !area.get_mapped() || !musicPlaying || !animOn("animMusic")) { if (mTick) { mTick.cancel(); mTick = null } return }
     for (let i = 0; i < eqBars.length; i++) eqBars[i] = 0.12 + Math.random() * 0.88
     area.queue_draw()
     if (!mTick) mTick = interval(110, eqPump)
 }
 const musicPoll = () => { if (destroyed || !area.get_mapped()) return; return pollState("playerctl -a status 2>/dev/null").then(o => { if (destroyed) return; const p = /playing/i.test(o); musicPlaying = p; if (p !== on["music"]) { on["music"] = p; area.queue_draw() } eqPump() }).catch(() => {}) }
 musicPoll()
 openRefresh()
 const offModal = onModalChange(openRefresh), offPlayer = onPlayerChange(openRefresh)
 let a: any = null, mp: any = null
 const stopPolling = () => { if (a) { a.cancel(); a = null } if (mp) { mp.cancel(); mp = null } }
 area.connect("map", () => { stateRefresh(); musicPoll(); openRefresh(); if (!a) a = interval(6000, stateRefresh); if (!mp) mp = interval(1500, musicPoll) })
 area.connect("unmap", () => { stopPolling(); if (mTick) { mTick.cancel(); mTick = null }; hover.cancel(); hoverBus.key = null })
 area.connect("destroy", () => { destroyed = true; stopPolling(); mTick && mTick.cancel(); hover.cancel(); recolorV(); offModal(); offPlayer(); if (musicTap) musicTap.cancel(); hoverers.splice(hoverers.indexOf(hover.kick), 1) })
  return evt
}

const HorizDock = (mon?: any) => {
 const S = scaleOf(mon)
 let destroyed = false
 const on = {}, open = {}, hv = {}
  const area = DrawingArea({}); area.set_size_request(Math.round(hsp.width * S), Math.round(hsp.height * S))
 const inputRects = HLAYOUT.flatMap(s => polygonRects(horizSlotFrame(s.x, s.y, s.w, s.h)
     .map(([u, v]) => hsp.project(u, v).map(n => n * S))))
 area._hudInputRects = () => inputRects
 const recolorH = onColorChange(() => area.queue_draw())
 area.connect("draw", (_w, ctx) => {
 ctx.scale(S, S)
 for (const s of HLAYOUT) {
 const t = tileOf(s.k), hov = hv[s.k] || 0, edge = controlAccent(NEON.dockh, hov, !!open[s.k])
 const fr = horizSlotFrame(s.x, s.y, s.w, s.h)
 const [br, bg, bb] = f([4, 9, 13])
 ctx.newPath(); fr.map(([u, v]) => hsp.project(u, v)).forEach(([x, y]: [number, number], j: number) => j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath()
 ctx.setSourceRGBA(br + hov * 0.05, bg + hov * 0.09, bb + hov * 0.11, 0.55 + hov * 0.2); ctx.fill()
 strokePath(ctx, hsp, fr, NEON.dockh, 0.6, 1.0, true)
 if (hov > 0 || open[s.k]) drawAttentionEdge(ctx, fr.map(([u, v]) => hsp.project(u, v)), open[s.k] ? 1 : hov, false, 0.65)
  const isz = s.h * 0.42
  tiltText(ctx, hsp, s.x + s.w / 2 + 0.5, s.y + s.h * 0.62, t.icon, ICONF, isz, edge, Math.min(1, (on[s.k] ? 1 : 0.78) + hov * 0.22), { align: "c",extraRotate: 0.05, glow: ((on[s.k] ? 0.4 : 0) + hov * 0.5) * attentionGlow() })
 drawBadgeBox(ctx, hsp, s.x + (s.w - BADGE) / 2, HSH + BGAP, BADGE, t.sc, edge)
 }
 return false
 })
 const hitSlot = (x: number, y: number): string | null => {
 for (const s of HLAYOUT) if (pip(x, y, horizSlotFrame(s.x, s.y, s.w, s.h).map(([u, v]) => hsp.project(u, v)) as [number, number][])) return s.k
 return null
 }
 let openRefresh = () => {}
 const hover = makeHover(HLAYOUT, hv, () => hoverBus.key, area)
 hoverers.push(hover.kick)
 const evt = EventBox({ child: area })
 try { evt.add_events(Gdk.EventMask.BUTTON_PRESS_MASK | Gdk.EventMask.POINTER_MOTION_MASK | Gdk.EventMask.LEAVE_NOTIFY_MASK) } catch {}
 evt.connect("button-press-event", (_w, e) => { let x = 0, y = 0; try { const c = e.get_coords?.(); if (c) { x = c[1] / S; y = c[2] / S } } catch {} const k = hitSlot(x, y); if (k) { if (k === "rec") sh(`${CYBER_DIR}/scripts/screenrecord`); else toggleModal(k); openRefresh() } return false })
 evt.connect("motion-notify-event", (_w, e) => { let x = 0, y = 0; try { const c = e.get_coords?.(); if (c) { x = c[1] / S; y = c[2] / S } } catch {} hoverBus.key = hitSlot(x, y); kickHover(); return false })
 evt.connect("leave-notify-event", () => { hoverBus.key = null; kickHover(); return false })
 openRefresh = () => { for (const s of HLAYOUT) open[s.k] = isModalOpen(s.k); area.queue_draw() }
 const stateRefresh = () => { if (destroyed || !area.get_mapped()) return; HLAYOUT.forEach(s => { const t = tileOf(s.k); (t.state ? t.state() : Promise.resolve(true)).then(v => { if (destroyed) return; if (v !== on[s.k]) { on[s.k] = v; area.queue_draw() } }).catch(() => {}) }) }
 stateRefresh()
 openRefresh()
 const offModal = onModalChange(openRefresh)
 let a: any = null
 const stopPolling = () => { if (a) { a.cancel(); a = null } }
 area.connect("map", () => { stateRefresh(); openRefresh(); if (!a) a = interval(6000, stateRefresh) })
 area.connect("unmap", () => { stopPolling(); hover.cancel(); hoverBus.key = null })
 area.connect("destroy", () => { destroyed = true; stopPolling(); hover.cancel(); recolorH(); offModal(); hoverers.splice(hoverers.indexOf(hover.kick), 1) })
  return evt
}

export const Toggles = (mon?: any) => Box({ className: "dock", children: [VertDock(mon)] })

export { HorizDock }
