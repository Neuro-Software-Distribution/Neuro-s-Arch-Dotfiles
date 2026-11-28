
import { Window, Box, DrawingArea, EventBox, compositorMonitor } from "./widget.ts"
import { Anchor, Layer, Exclusivity, Keymode } from "./widget.ts"
import { interval, timeout, execAsync } from "astal"
import AstalNotifd from "gi://AstalNotifd"
import Gdk from "gi://Gdk?version=3.0"
import { CYBER_DIR, SCALE, winScale } from "../../env.ts"
import { makePlane, fillQuad, strokePath, tiltText } from "./proj.ts"
import { polygonRects } from "./input-region.ts"
import { NEON, USER_A, onColorChange, tintPixbuf, imgTint } from "./colors.ts"
import { sndOn, sndFile, animOn } from "./config.ts"
import { createAttention, drawAttentionEdge } from "./attention.ts"
import { directoryRowShape, placeDirectoryMenu } from "./signal-directory-model.ts"

const Cairo = (imports as any).cairo
const notifd = AstalNotifd.get_default()

import { TITLE, MONO, ICONF, NAVINE, NEUE, ROBOTO, ROBOTO_BOLD, ROBOTO_LIGHT, PLAY, RAJDHANI } from "./fonts.ts"
import { startTray, onTrayChange, getTrayItems, trayActivate, trayMenu, trayMenuClick, TrayItem, MenuNode } from "./tray.ts"
const XICON = "\uf00d", ENVELOPE = "\uf0e0"
const YELLOW: [number, number, number] = NEON.amber
const RED: [number, number, number] = NEON.notifred
const WHITE: [number, number, number] = NEON.white
const GREY: [number, number, number] = NEON.msggrey
const DIM_RED: [number, number, number] = NEON.dimred
const GREY_DARK: [number, number, number] = [30, 32, 36]
const DIM_BG: [number, number, number] = [10, 12, 20]
const SND = `${CYBER_DIR}/assets/audio/notif.mp3`

const play = () => { if (!sndOn("sndNotif")) return; const p = sndFile("sndNotifFile", SND); execAsync(["sh", "-c", `mpv --no-terminal --really-quiet "${p}" 2>/dev/null || ffplay -nodisp -autoexit -loglevel quiet "${p}" 2>/dev/null || paplay "${p}" 2>/dev/null || play -q "${p}" 2>/dev/null`]).catch(() => {}) }
const clamp = (n: number) => Math.max(0, Math.min(1, n))

const ICONW = 8
const W = 400
const HEADER = 48, ROWH = 50, ROW_GAP = 6, MAXROWS = 7, FOOTER_H = 24
const H = HEADER + MAXROWS * (ROWH + ROW_GAP) + FOOTER_H + 8
const TOTALW = ICONW + W
const plane = makePlane({ w: TOTALW, h: H, yaw: 0, pitch: 0, roll: 0, focal: 1600, dist: 1600, pad: 26 })

const EDGE_MARGIN = 18, TOP_MARGIN = 24
const projQuad = (x0: number, y0: number, x1: number, y1: number): [number, number][] =>
    ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]).map(([u, v]) => plane.project(u, v))

const DISMISS_Q = projQuad(ICONW + 145, 4, ICONW + 275, 28)
const FOOTER_Y = HEADER + MAXROWS * (ROWH + ROW_GAP) + 6
const PANEL_FRAME: [number, number][] = [
    [ICONW + 10, 0], [ICONW + W - 32, 0], [ICONW + W - 4, 12],
    [ICONW + W - 4, FOOTER_Y + 19], [ICONW + W - 32, FOOTER_Y + 31],
    [ICONW + 38, FOOTER_Y + 31], [ICONW + 10, FOOTER_Y + 19],
]
const CLOSE_Q = projQuad(ICONW + 330, FOOTER_Y + 2, ICONW + 400, FOOTER_Y + 31)
const DISMISS_FOOTER_Q = projQuad(ICONW + 230, FOOTER_Y + 2, ICONW + 290, FOOTER_Y + 31)

const MSG_TAB_Q = projQuad(ICONW + 16, 2, ICONW + 130, 30)
const APPS_TAB_Q = projQuad(ICONW + 138, 2, ICONW + 250, 30)
const DISMISS_BL_Q = projQuad(ICONW + 12, FOOTER_Y + 2, ICONW + 130, FOOTER_Y + 31)
const APPS_GLYPH = "󰀻"
const pip = (px: number, py: number, q: [number, number][]) => {
    let inside = false
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
        const [xi, yi] = q[i], [xj, yj] = q[j]
        if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside
    }
    return inside
}
const projPath = (ctx: any, pts: [number, number][]) => { ctx.newPath(); pts.forEach(([u, v], i) => { const [x, y] = plane.project(u, v); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y) }); ctx.closePath() }
const keycap = (ctx: any, u: number, v: number, label: string, a: number, dx = 0, rot = 0) => {
    const s = 24; const cx = u + s / 2, cy = v + s / 2
    const cos = Math.cos(rot), sin = Math.sin(rot)
    const kp: [number, number][] = [[u, v], [u + s, v], [u + s, v + s], [u, v + s]].map(([px, py]) => {
        const rx = cx + (px - cx) * cos - (py - cy) * sin
        const ry = cy + (px - cx) * sin + (py - cy) * cos
        return [rx, ry]
    })
    projPath(ctx, kp); ctx.setSourceRGBA(0.02, 0.06, 0.07, 0.55 * a); ctx.fill()
    ctx.setOperator(12); projPath(ctx, kp); ctx.setSourceRGBA(NEON.notiflbl[0]/255, NEON.notiflbl[1]/255, NEON.notiflbl[2]/255, 0.25 * a); ctx.setLineWidth(4); ctx.stroke(); ctx.setOperator(2)
    projPath(ctx, kp); ctx.setSourceRGBA(NEON.notiflbl[0]/255, NEON.notiflbl[1]/255, NEON.notiflbl[2]/255, 0.95 * a); ctx.setLineWidth(1); ctx.stroke()
    tiltText(ctx, plane, u + s / 2 + dx, v + s / 2 + 4, label, TITLE, 13, NEON.notiflbl, a, { bold: true, align: "c", glow: 0.6, extraRotate: 0.009 })
}

const drawTrayIcon = (ctx: any, pixbuf: any, u: number, vCenter: number, size: number, a: number) => {
    if (!pixbuf || a <= 0.01) return
    try {
        const pw = pixbuf.get_width(), ph = pixbuf.get_height()
        const dw = size, dh = size * ph / pw
        const [sx, sy] = plane.project(u, vCenter)
        const s = plane.scaleAt(u, vCenter), ang = plane.angleAt(u, vCenter)
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.scale(s, s)
        ctx.translate(-dw / 2, -dh / 2); ctx.scale(dw / pw, dh / ph)
        if (imgTint.value) {
            tintPixbuf(ctx, pixbuf, 0, 0, a)
        } else {
            Gdk.cairo_set_source_pixbuf(ctx, pixbuf, 0, 0)
            ctx.paintWithAlpha(a)
        }
        ctx.restore()
    } catch (e) { print("[tray] drawIcon:", e) }
}

const getGroups = () => {
    const g = new Map<string, { app: string, last: any, count: number }>()
    for (const m of msgs) {
        const key = m.app || "UNKNOWN"
        if (!g.has(key)) g.set(key, { app: key, last: m, count: 0 })
        const t = g.get(key)!
        t.count++
        t.last = m
    }
    return Array.from(g.values()).sort((a, b) => b.last.born - a.last.born)
}

const rowItems = () => {
    if (view === "detail" && selectedApp) return msgs.filter(m => m.app === selectedApp)
    return getGroups()
}

const trayRows = () => getTrayItems().filter(t => t.status !== "Passive")
const rowAt = (x: number, y: number) => {
    if (view === "apps") {
        const t = trayRows()
        for (let i = 0; i < t.length; i++) {
            const my = HEADER + i * (ROWH + ROW_GAP) - scrollOffset
            if (pip(x, y, projQuad(ICONW + 24, my, ICONW + W - 20, my + ROWH))) return i
        }
        return -1
    }
    const items = rowItems()
    const n = Math.min(items.length, MAXROWS + 8)
    if (view === "detail" && selectedApp) {
        const soff = scrollOffset
        let acc = 0
        for (let i = items.length - 1; i >= 0 && i > items.length - 1 - n; i--) {
            const body = (items[i].body || "//")
            const idealW = 100 + Math.min(body.length * 4, 286)
            const fw = Math.min(W - 70, Math.max(117, idealW - 3))
            const cpl = Math.max(4, Math.floor((fw - 12) / 8))
            const lines = Math.max(1, Math.ceil(body.length / cpl))
            const fh = Math.max(36, 18 + lines * 22 + 10)
            const my = HEADER + acc - soff
            if (pip(x, y, projQuad(ICONW + 24, my, ICONW + 24 + fw, my + fh))) return i
            acc += fh + ROW_GAP
        }
    } else {
        const soff = scrollOffset
        for (let i = 0; i < n; i++) {
            const my = HEADER + i * (ROWH + ROW_GAP) - soff
            if (pip(x, y, projQuad(ICONW + 24, my, ICONW + W - 20, my + ROWH))) return i
        }
    }
    return -1
}

const onScroll = (_w: any, e: any) => {
    let dy = 0
    try {
        const [hasDir, dir] = e.get_scroll_direction()
        if (hasDir) {
            if (dir === Gdk.ScrollDirection.UP) dy = 1
            else if (dir === Gdk.ScrollDirection.DOWN) dy = -1
        } else {
            const [, , dy_val] = e.get_scroll_deltas()
            if (dy_val > 0.5 || dy_val < -0.5) dy = -dy_val
        }
    } catch { try { const [, , dy_val] = e.get_scroll_deltas(); if (dy_val > 0.5 || dy_val < -0.5) dy = -dy_val } catch {} }
    if (dy === 0) return true

    if (menuState && menuState.mmax) {
        menuState.mscroll = Math.max(0, Math.min(menuState.mmax, (menuState.mscroll || 0) - dy * 28))
        kick(); return true
    }
    if (view === "apps") {
        const gContentH = trayRows().length * (ROWH + ROW_GAP)
        const maxOff = Math.max(0, gContentH - MAXROWS * (ROWH + ROW_GAP))
        scrollOffset = Math.max(0, Math.min(maxOff, scrollOffset - dy * 30))
        kick(); return true
    }
    if (view === "detail" && selectedApp) {
        const detailItems = msgs.filter(m => m.app === selectedApp)
        let totalH = 0
        for (let i = detailItems.length - 1; i >= 0; i--) {
            const body = (detailItems[i].body || "//")
            const idealW = 100 + Math.min(body.length * 4, 286)
            const fw = Math.min(W - 70, Math.max(117, idealW - 3))
            const cpl = Math.max(4, Math.floor((fw - 12) / 8))
            const lines = Math.max(1, Math.ceil(body.length / cpl))
            const fh = Math.max(36, 18 + lines * 22 + 10)
            totalH += fh + ROW_GAP
        }
        const visibleH2 = MAXROWS * (ROWH + ROW_GAP)
        const maxOff = Math.max(0, totalH - visibleH2)
        scrollOffset = Math.max(0, Math.min(maxOff, scrollOffset - dy * 30))
    } else {
        const gs = getGroups()
        const gContentH = gs.length * (ROWH + ROW_GAP)
        const maxOff = Math.max(0, gContentH - MAXROWS * (ROWH + ROW_GAP))
        scrollOffset = Math.max(0, Math.min(maxOff, scrollOffset - dy * 30))
    }
    kick(); return true
}

let msgs: any[] = []
let panelIntro = 0, lastActivity = 0, hudVisible = false
let area: any = null, loop: any = null, win: any = null, hudWrap: any = null
let hoverRow = -1, dismissHover = false
let tabHover: "msg" | "apps" | null = null, blDismissHover = false
let trayHoverIdx = -1
let keyboardRow = -1
let msgAttention: ReturnType<typeof createAttention> | null = null
let appsAttention: ReturnType<typeof createAttention> | null = null
const trayAttention = new Map<string, ReturnType<typeof createAttention>>()
let menuState: { item: TrayItem, nodes: MenuNode[], ax: number, ay: number, hover: number, mx?: number, my?: number, mh?: number, mw?: number, mscroll?: number, mmax?: number } | null = null
let clickPulse = 0, rowPulse = 0, rowPulseIdx = -1
let animProg = 0
let _readFilter: ((id: number) => boolean) | null = null
let view: "main" | "detail" | "apps" = "apps"
let selectedApp: string | null = null
let scrollOffset = 0
let draggingScroll = false


const applyInput = () => {
    try {
        const gw = win?.get_window?.(); if (!gw) return
        const r = new Cairo.Region()
        const S = winScale(win)
        const translated = area?.translate_coordinates?.(win, 0, 0)
        if (!translated || !translated[0]) return
        const [, ax, ay] = translated
        const outline = PANEL_FRAME.map(([u, v]) => {
            const [x, y] = plane.project(u, v)
            return [ax + x * S, ay + y * S]
        })
        for (const rect of polygonRects(outline)) r.unionRectangle(rect)
        gw.input_shape_combine_region(r, 0, 0)
    } catch (e) { print("[cyber] applyInput:", e) }
}

const removeMsg = (m: any) => { m.out = Date.now(); kick(); timeout(260, () => {
    msgs = msgs.filter(x => x !== m)
    if (view === "detail" && selectedApp && !msgs.some(x => x.app === selectedApp)) {
        view = "main"; selectedApp = null; hoverRow = -1; dismissHover = false; scrollOffset = 0
    }
    applyInput(); kick()
}) }
export const dismissAll = () => {
    const now = Date.now()
    if (view === "detail" && selectedApp) {
        const appMsgs = msgs.filter(m => m.app === selectedApp && !m.out)
        appMsgs.forEach(m => { m.out = now })
        kick(); timeout(280, () => {
            msgs = msgs.filter(m => m.app !== selectedApp)
            view = "main"; selectedApp = null; hoverRow = -1; dismissHover = false; scrollOffset = 0
            applyInput(); kick()
        })
        try { for (const m of appMsgs) { const n = notifd?.get_notification?.(m.id); if (n) n.dismiss?.() } } catch {}
    } else {
        msgs.forEach(m => { if (!m.out) m.out = now })
        kick(); timeout(280, () => { msgs = []; applyInput(); kick() })
        try { for (const n of (notifd?.get_notifications?.() ?? [])) n.dismiss?.() } catch {}
    }
}

const norm = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "")
const focusApp = (appRaw: string, desktopEntry: string) => {
    const keys = [norm(desktopEntry), norm(appRaw)].filter((k) => k.length > 1)
    if (!keys.length) return
    execAsync(["sh", "-c", "hyprctl clients -j"]).then((out: string) => {
        let clients: any[] = []
        try { clients = JSON.parse(out) } catch { return }
        let best: any = null, bs = 0
        for (const c of clients) {
            if (c.mapped === false) continue
            const cls = norm(c.class), icls = norm(c.initialClass), t = norm(c.title), it = norm(c.initialTitle)
            for (const k of keys) {
                let s = 0
                if (cls === k || icls === k) s = 100
                else if (cls.includes(k) || icls.includes(k) || (k.length > 3 && cls.length > 2 && k.includes(cls))) s = 60
                else if (t.includes(k) || it.includes(k)) s = 30
                if (s > bs) { bs = s; best = c }
            }
        }
        if (best && best.address) execAsync(["sh", "-c", `hyprctl dispatch focuswindow address:${best.address}`]).catch(() => { })
    }).catch(() => { })
}

const activate = (m: any) => {
    try {
        const n = notifd?.get_notification?.(m.id)
        if (n) {
            let ids: any[] = []
            try { ids = (n.get_actions?.() ?? n.actions ?? []).map((a: any) => a?.id ?? a) } catch {}
            const act = ids.includes("default") ? "default" : ids[0]
            if (act) n.invoke?.(act)
            else n.dismiss?.()
        }
    } catch (e) { print("[cyber] activate:", e) }
    focusApp(m.appRaw, m.desktopEntry)
    removeMsg(m)
}

const draw = (ctx: any) => {
    const groups = getGroups()
    const hasItems = view === "apps" ? true : (view === "detail" && selectedApp ? msgs.some(m => m.app === selectedApp) : groups.length > 0)
    if (!hasItems && panelIntro <= 0) return

    const items = view === "detail" && selectedApp
        ? msgs.filter(m => m.app === selectedApp)
        : groups
    const shown = items.slice(0, MAXROWS + 8)
    const pa = clamp(panelIntro / 0.25)


    if (animProg > 0) {
        // A single cut-corner console surface keeps the tabs, history and app
        // menus visually together without obscuring the wallpaper completely.
        projPath(ctx, PANEL_FRAME)
        const bg = NEON.notifbg
        ctx.setSourceRGBA(bg[0] / 255, bg[1] / 255, bg[2] / 255, 0.92 * pa * USER_A.notifbg)
        ctx.fill()
        strokePath(ctx, plane, PANEL_FRAME, NEON.dock, 0.7 * pa, 1, true)
        fillQuad(ctx, plane, ICONW + 10, 10, ICONW + 13, FOOTER_Y + 12, NEON.press, 0.8 * pa)
        // Registration marks tie the message console to the utility trays.
        for (let i = 0; i < 4; i++) {
            fillQuad(ctx, plane, ICONW + 22 + i * 7, FOOTER_Y + 7,
                ICONW + 26 + i * 7, FOOTER_Y + 9, NEON.press, (i === 0 ? 0.7 : 0.28) * pa)
        }
    }

    if (animProg > 0.10) {
        const labelA = clamp((animProg - 0.10) * 5) * pa
        const msgActive = view !== "apps", appsActive = view === "apps"
        const msgHov = tabHover === "msg", appsHov = tabHover === "apps"
        const BCYAN: [number, number, number] = NEON.press
        msgAttention?.set({ selected: msgActive, hovered: msgHov })
        appsAttention?.set({ selected: appsActive, hovered: appsHov })
        const tabEdge = (x: number, width: number, state: ReturnType<typeof createAttention> | null) => {
            const pts = [[x, 2], [x + width - 12, 2], [x + width, 9], [x + width, 29], [x + 12, 29], [x, 22]].map(([u, v]) => plane.project(u, v))
            drawAttentionEdge(ctx, pts, state?.value ?? 0, false, 0.45)
        }
        tabEdge(ICONW + 16, 112, msgAttention)
        if (view !== "detail") tabEdge(ICONW + 138, 102, appsAttention)
        const tcol = (active: boolean, hov: boolean): [number, number, number] => (active || hov) ? BCYAN : NEON.dock
        const mC = tcol(msgActive, msgHov), aC = tcol(appsActive, appsHov)


        tiltText(ctx, plane, ICONW + 22, 16, ENVELOPE, ICONF, 13, mC, labelA * 0.9, { bold: true, glow: 0.6 })
        tiltText(ctx, plane, ICONW + 42, 16, "INTERCOM", RAJDHANI, 16, mC, labelA, { bold: true, glow: 0.6 })
        if (view === "detail" && selectedApp) {
            tiltText(ctx, plane, ICONW + 110, 16, ">", ROBOTO_BOLD, 11, BCYAN, labelA, { glow: 0.6 })
            tiltText(ctx, plane, ICONW + 122, 16, selectedApp.slice(0, 24), ROBOTO_BOLD, 11, BCYAN, labelA, { glow: 0.6 })
        } else {

            tiltText(ctx, plane, ICONW + 144, 16, APPS_GLYPH, ICONF, 17, aC, labelA * 0.9, { bold: true, glow: 0.6 })
            tiltText(ctx, plane, ICONW + 166, 16, "APPS", RAJDHANI, 16, aC, labelA, { bold: true, glow: 0.6 })
        }


        if (view !== "detail") tiltText(ctx, plane, ICONW + 258, 16, "TAB / SWITCH", MONO, 8, NEON.dock, 0.55 * labelA)
        if (view === "apps") {
            tiltText(ctx, plane, ICONW + 24, 40, "// SIGNAL DIRECTORY", MONO, 8, NEON.dock, 0.62 * labelA)
            tiltText(ctx, plane, ICONW + W - 24, 40, `${trayRows().length} REGISTERED`, MONO, 8, NEON.dock, 0.45 * labelA, { align: "r" })
        }
        const barY = 26
        if (view === "detail" && selectedApp) {
            const msgBarEnd = ICONW + 105
            const titleBarEnd = msgBarEnd + 14 + Math.max(40, selectedApp.length * 7)
            fillQuad(ctx, plane, ICONW + 12, barY, msgBarEnd, barY + 2, BCYAN, 0.75 * labelA)
            fillQuad(ctx, plane, msgBarEnd + 14, barY, titleBarEnd, barY + 2, BCYAN, 0.75 * labelA)
            strokePath(ctx, plane, [[titleBarEnd + 4, barY + 0.5], [ICONW + W - 8, barY + 0.5]], NEON.overlay, 0.4 * labelA, 1.2)
        } else {

            fillQuad(ctx, plane, ICONW + 16, barY, ICONW + 128, barY + 2, mC, 0.75 * labelA)
            fillQuad(ctx, plane, ICONW + 138, barY, ICONW + 240, barY + 2, aC, 0.75 * labelA)
            strokePath(ctx, plane, [[ICONW + 250, barY + 0.5], [ICONW + W - 8, barY + 0.5]], NEON.overlay, 0.4 * labelA, 1.2)
        }
    }




    const now = Date.now()
    const visibleH = MAXROWS * (ROWH + ROW_GAP)
    ctx.save()
    const cq = projQuad(ICONW + 10, HEADER - 12, ICONW + W - 2, FOOTER_Y - 4)
    ctx.newPath(); cq.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip()

    if (view === "apps") {
        const tItems = getTrayItems().filter(t => t.status !== "Passive")
        const gContentH = tItems.length * (ROWH + ROW_GAP)
        const gMaxOff = Math.max(0, gContentH - visibleH)
        scrollOffset = Math.min(gMaxOff, Math.max(0, scrollOffset))
        const liveKeys = new Set(tItems.map(item => item.key))
        for (const [key, attention] of trayAttention) if (!liveKeys.has(key)) { attention.dispose(); trayAttention.delete(key) }
        for (let i = 0; i < tItems.length; i++) {
            const t = tItems[i]
            const ma = Math.min(1, clamp((animProg - 0.25 - i * 0.05) / 0.2))
            if (ma <= 0.01) continue
            const my = HEADER + i * (ROWH + ROW_GAP) - scrollOffset
            if (my + ROWH < HEADER || my > FOOTER_Y) continue
            const hovered = i === trayHoverIdx || i === keyboardRow || menuState?.item.key === t.key
            let attention = trayAttention.get(t.key)
            if (!attention) { attention = createAttention(area); trayAttention.set(t.key, attention) }
            attention.set({ hovered })
            const x0 = ICONW + 24, x1 = ICONW + W - 20
            const frame = directoryRowShape(x0, my + 2, x1, ROWH - 5)
            if (hovered || attention.value > 0) {
                projPath(ctx, frame as [number, number][])
                ctx.setSourceRGBA(NEON.press[0] / 255, NEON.press[1] / 255, NEON.press[2] / 255, 0.07 * ma * attention.value); ctx.fill()
                drawAttentionEdge(ctx, frame.map(([u, v]) => plane.project(u, v)), attention.value, i === keyboardRow, 0.45)
            }
            strokePath(ctx, plane, [[x0, my + ROWH - 1], [x1, my + ROWH - 1]], NEON.dock, 0.22 * ma, 0.7)
            const accent: [number, number, number] = hovered ? NEON.press : NEON.dock
            tiltText(ctx, plane, x0 + 5, my + 21, String(i + 1).padStart(2, "0"), MONO, 9, accent, 0.72 * ma)
            strokePath(ctx, plane, [[x0 + 27, my + 8], [x0 + 27, my + ROWH - 9]], accent, 0.38 * ma, 0.7)
            drawTrayIcon(ctx, t.pixbuf, x0 + 45, my + ROWH / 2, 22, ma)
            strokePath(ctx, plane, [[x0 + 62, my + 8], [x0 + 62, my + ROWH - 9]], accent, 0.30 * ma, 0.7)
            // App-provided titles and ids can be arbitrarily long: clip them to
            // the row so they cannot spill into the neighboring control area.
            ctx.save(); projRect(ctx, x0 + 70, my + 3, x1 - x0 - 92, ROWH - 7); ctx.clip()
            tiltText(ctx, plane, x0 + 70, my + 21, (t.title || t.id || "UNKNOWN").slice(0, 100), TITLE, 13, hovered ? NEON.press : WHITE, ma, { bold: true })
            tiltText(ctx, plane, x0 + 70, my + 38, (t.id || "").slice(0, 100), MONO, 8, NEON.dock, 0.55 * ma)
            ctx.restore()
            if (hovered) {
                fillQuad(ctx, plane, x1 - 12, my + 20, x1 - 9, my + 30, NEON.press, 0.9 * ma)
            }
        }
        if (gContentH > visibleH) {
            const sbX = ICONW + W - 6, sbTop = HEADER + 4, sbH = visibleH - 8
            const thumbH = Math.max(8, sbH * (visibleH / gContentH))
            const thumbTop = sbTop + (scrollOffset / (gContentH - visibleH)) * (sbH - thumbH)
            fillQuad(ctx, plane, sbX, sbTop, sbX + 2, sbTop + sbH, DIM_RED, 0.3 * pa)
            fillQuad(ctx, plane, sbX, thumbTop, sbX + 2, thumbTop + thumbH, NEON.overlay, 0.9 * pa)
        }
        if (tItems.length === 0) tiltText(ctx, plane, ICONW + 22, HEADER + 26, "NO TRAY APPS", MONO, 11, GREY, 0.5 * pa)
    } else if (view === "detail" && selectedApp) {
        const detailItems = shown as any[]


        const layouts = detailItems.map((m: any) => {
            const body = m.body || "//"
            const idealW = 100 + Math.min(body.length * 4, 286)
            const fw = Math.min(W - 70, Math.max(117, idealW - 3))
            const cpl = Math.max(4, Math.floor((fw - 12) / 8))
            const lines = Math.max(1, Math.ceil(body.length / cpl))
            const fh = Math.max(36, 18 + lines * 22 + 10)
            return { fw, fh, cpl, lines, body }
        })


        const yPos: number[] = []
        let acc = 0
        for (let i = layouts.length - 1; i >= 0; i--) {
            yPos[i] = acc
            acc += layouts[i].fh + ROW_GAP
        }
        const totalContentH = Math.max(acc, visibleH)
        const maxOff = Math.max(0, totalContentH - visibleH)
        scrollOffset = Math.min(maxOff, Math.max(0, scrollOffset))

        for (let idx = layouts.length - 1; idx >= 0; idx--) {
            const m = detailItems[idx]; const { fw, fh, cpl, lines, body } = layouts[idx]
            const age = now - m.born
            const rowIntro = clamp((animProg - 0.25 - idx * 0.04) / 0.15) * clamp(age / 60)
            const ma = m.out > 0 ? clamp(1 - (now - m.out) / 220) : clamp(rowIntro)
            if (ma <= 0.01) continue
            const my = HEADER + yPos[idx] - scrollOffset
            if (my + fh < HEADER || my > FOOTER_Y) continue
            const hovered = idx === hoverRow || idx === keyboardRow; const pulse = idx === rowPulseIdx ? rowPulse : 0
            const FC: [number, number, number] = NEON.dock

            const x0 = ICONW + 24
            const x1 = x0 + fw
            const y0 = my + 1
            const y1 = my + fh - 3
            const bv = 7
            const bub: [number, number][] = [[x0 + bv, y0], [x1, y0], [x1, y1 - bv], [x1 - bv, y1], [x0 + 10, y1], [x0 + 5, y1 + 3], [x0, y1 + 3], [x0, y0 + bv]]
            const bp = bub.map(([u, v]) => plane.project(u, v))
            ctx.newPath(); bp.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath()
            ctx.setOperator(12); ctx.setSourceRGBA(NEON.dock[0]/255, NEON.dock[1]/255, NEON.dock[2]/255, 0.2 * ma); ctx.fill(); ctx.setOperator(2)
            if (hovered) {
                ctx.newPath(); bp.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath()
                ctx.setSourceRGBA(NEON.dock[0]/255, NEON.dock[1]/255, NEON.dock[2]/255, 0.5 * ma); ctx.setLineWidth(2); ctx.stroke()
            }
            ctx.newPath(); bp.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath()
            const border = hovered ? NEON.press : NEON.dock
            ctx.setSourceRGBA(border[0]/255, border[1]/255, border[2]/255, ma * (hovered ? 1 : 0.7)); ctx.setLineWidth(hovered ? 1.5 : 0.8); ctx.stroke()


            const ta = Math.min(1, ma * (hovered ? 1.1 : 1))
            let ty = my + 17
            for (let j = 0; j < lines; j++) {
                const line = body.slice(j * cpl, (j + 1) * cpl)
                tiltText(ctx, plane, x0 + 6, ty, line, PLAY, 14, FC, 0.85 * ma)
                ty += 22
            }
        }

        if (totalContentH > visibleH) {
            const sbX = ICONW + W - 6; const sbTop = HEADER + 4; const sbH = visibleH - 8
            const thumbH = Math.max(8, sbH * (visibleH / totalContentH))
            const maxOff2 = totalContentH - visibleH; const thumbTop = sbTop + (scrollOffset / maxOff2) * (sbH - thumbH)
            fillQuad(ctx, plane, sbX, sbTop, sbX + 2, sbTop + sbH, DIM_RED, 0.3 * pa)
            ctx.setOperator(12)
            fillQuad(ctx, plane, sbX, thumbTop, sbX + 2, thumbTop + thumbH, NEON.overlay, 0.9 * pa)
            strokePath(ctx, plane, [[sbX + 0.5, thumbTop], [sbX + 0.5, thumbTop + thumbH]], NEON.overlay, 0.5 * pa, 3)
            ctx.setOperator(2)
            strokePath(ctx, plane, [[sbX + 0.5, thumbTop], [sbX + 0.5, thumbTop + thumbH]], NEON.overlay, 0.3 * pa, 5)
        }

        if (shown.length === 0) {
            tiltText(ctx, plane, ICONW + 22, HEADER + 26, "NO MESSAGES", MONO, 11, GREY, 0.5 * pa)
        }
    } else {
        const gs = shown as { app: string; last: any; count: number }[]
        const gContentH = gs.length * (ROWH + ROW_GAP)
        const gMaxOff = Math.max(0, gContentH - visibleH)
        scrollOffset = Math.min(gMaxOff, Math.max(0, scrollOffset))

        const activeRow = hoverRow >= 0 ? hoverRow : 0
        for (let i = 0; i < gs.length; i++) {
            const g = gs[i]
            const rowIntro = clamp((animProg - 0.25 - i * 0.06) / 0.2)
            const ma = Math.min(1, rowIntro)
            if (ma <= 0.01) continue
            const my = HEADER + i * (ROWH + ROW_GAP) - scrollOffset
            if (my + ROWH < HEADER || my > FOOTER_Y) continue
            const hovered = i === hoverRow || i === keyboardRow
            if (hovered) {
                const bv = 7; const x0 = ICONW + 24, x1 = ICONW + W - 20, y0 = my + 1, y1 = my + ROWH - 3
const bub: [number, number][] = [[x0 + bv, y0], [x1, y0], [x1, y1 - bv], [x1 - bv, y1], [x0 + 10, y1], [x0 + 5, y1 + 3], [x0, y1 + 3], [x0, y0 + bv]]
                const rp = bub.map(([u, v]) => plane.project(u, v))
                ctx.newPath(); rp.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath()
                ctx.setSourceRGBA(NEON.press[0]/255, NEON.press[1]/255, NEON.press[2]/255, 0.8 * ma); ctx.setLineWidth(1); ctx.stroke()
            }
            strokePath(ctx, plane, [[ICONW + 24, my + ROWH - 1], [ICONW + W - 20, my + ROWH - 1]], GREY, 0.2 * ma, 0.5)
            const appCol: [number, number, number] = hovered ? NEON.press : GREY
            const bodyCol: [number, number, number] = hovered ? GREY : GREY
            const ta = Math.min(1, ma * (hovered ? 1.1 : 1))
            tiltText(ctx, plane, ICONW + 30, my + 16, g.app, TITLE, 14, appCol, ta, { bold: true })
            const preview = (g.last.body || g.last.title || "//").slice(0, 36)
            tiltText(ctx, plane, ICONW + 30, my + 39, preview, TITLE, 12, bodyCol, 0.55 * ma, { bold: true })
        }

        if (gContentH > visibleH) {
            const sbX = ICONW + W - 6; const sbTop = HEADER + 4; const sbH = visibleH - 8
            const thumbH = Math.max(8, sbH * (visibleH / gContentH))
            const gMaxOff2 = gContentH - visibleH; const thumbTop = sbTop + (scrollOffset / gMaxOff2) * (sbH - thumbH)
            fillQuad(ctx, plane, sbX, sbTop, sbX + 2, sbTop + sbH, DIM_RED, 0.3 * pa)
            ctx.setOperator(12)
            fillQuad(ctx, plane, sbX, thumbTop, sbX + 2, thumbTop + thumbH, NEON.overlay, 0.9 * pa)
            strokePath(ctx, plane, [[sbX + 0.5, thumbTop], [sbX + 0.5, thumbTop + thumbH]], NEON.overlay, 0.5 * pa, 3)
            ctx.setOperator(2)
            strokePath(ctx, plane, [[sbX + 0.5, thumbTop], [sbX + 0.5, thumbTop + thumbH]], NEON.overlay, 0.3 * pa, 5)
        }

        if (gs.length === 0) {
            tiltText(ctx, plane, ICONW + 22, HEADER + 26, "NO RECENT ALERTS", MONO, 11, GREY, 0.5 * pa)
        }
    }
    ctx.restore()


    const fA = clamp((animProg - 0.30) * 5) * pa
    if (fA > 0.01) {
        strokePath(ctx, plane, [[ICONW + 12, FOOTER_Y], [ICONW + W - 2, FOOTER_Y]], NEON.overlay, 0.6 * fA, 1.5)

        if (view !== "apps" && getGroups().length > 0) {
            const dc: [number, number, number] = blDismissHover ? NEON.notiflbl : NEON.overlay
            const dg = blDismissHover ? 0.9 : 0.5
            tiltText(ctx, plane, ICONW + 14, FOOTER_Y + 22, XICON, ICONF, 12, dc, fA * 0.9, { bold: true, glow: dg })
            tiltText(ctx, plane, ICONW + 30, FOOTER_Y + 22, view === "detail" ? "DISMISS ALL" : "DISMISS", ROBOTO_BOLD, 10, dc, fA * (blDismissHover ? 1 : 0.85), { bold: true, glow: dg })
        }
        keycap(ctx, ICONW + 326, FOOTER_Y + 7, "M", fA)
        tiltText(ctx, plane, ICONW + 358, FOOTER_Y + 22, "CLOSE", ROBOTO_BOLD, 10, RED, fA, { bold: true, glow: 0.7, bloom: 0.3 })
    }


    if (menuState) drawTrayMenu(ctx)
}

const MENU_ITEM_H = 24, MENU_SEP_H = 8

const projRect = (ctx: any, ux: number, uy: number, w: number, h: number) => {
    const q = projQuad(ux, uy, ux + w, uy + h)
    ctx.newPath(); q.forEach(([px, py]: any, i: number) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath()
}

const drawTrayMenu = (ctx: any) => {
    if (!menuState) return
    const vis = menuState.nodes
    ctx.selectFontFace(ROBOTO_BOLD, 0, 0); ctx.setFontSize(13)
    let maxw = 40
    for (const n of vis) if (n.type !== "separator") maxw = Math.max(maxw, ctx.textExtents(n.label || "•").width + (n.children && n.children.length ? 18 : 0))
    const mw = Math.min(TOTALW - ICONW - 12, Math.max(96, Math.ceil(maxw) + 30))
    const fullH = vis.reduce((a, n) => a + (n.type === "separator" ? MENU_SEP_H : MENU_ITEM_H), 0) + 8
    let ux = menuState.ax, uy = menuState.ay
    if (ux + mw > TOTALW - 4) ux = TOTALW - 4 - mw
    if (ux < ICONW + 6) ux = ICONW + 6


    const placement = placeDirectoryMenu(uy, ROWH, fullH, HEADER, FOOTER_Y - 2)
    uy = placement.y
    const mh = placement.height
    const mmax = placement.maxScroll
    let msc = menuState.mscroll || 0; if (msc > mmax) msc = mmax; if (msc < 0) msc = 0
    menuState.mx = ux; menuState.my = uy; menuState.mh = mh; menuState.mw = mw; menuState.mscroll = msc; menuState.mmax = mmax

    const menuFrame = directoryRowShape(ux, uy, ux + mw, mh)
    projPath(ctx, menuFrame as [number, number][]); ctx.setSourceRGBA(NEON.notifbg[0] / 255, NEON.notifbg[1] / 255, NEON.notifbg[2] / 255, 0.98); ctx.fill()
    strokePath(ctx, plane, menuFrame as [number, number][], NEON.dock, 0.9, 1, true)

    ctx.save(); projRect(ctx, ux, uy, mw, mh); ctx.clip()
    let yy = uy + 4 - msc
    for (let i = 0; i < vis.length; i++) {
        const n = vis[i]
        const h = n.type === "separator" ? MENU_SEP_H : MENU_ITEM_H
        if (yy + h < uy || yy > uy + mh) { yy += h; continue }
        if (n.type === "separator") { strokePath(ctx, plane, [[ux + 8, yy + 4], [ux + mw - 8, yy + 4]], NEON.dock, 0.25, 0.8); yy += h; continue }
        const hov = i === menuState.hover
        if (hov) { projRect(ctx, ux + 2, yy, mw - 4, MENU_ITEM_H); ctx.setSourceRGBA(NEON.press[0] / 255, NEON.press[1] / 255, NEON.press[2] / 255, 0.12); ctx.fill() }
        const col: [number, number, number] = n.enabled ? (hov ? NEON.press : WHITE) : GREY
        if (n.toggle) tiltText(ctx, plane, ux + 5, yy + 16, n.checked ? "●" : "○", MONO, 9, col, 0.9, {})
        tiltText(ctx, plane, ux + 20, yy + 16, n.label || "•", MONO, 11, col, 1, {})
        if (n.children && n.children.length) tiltText(ctx, plane, ux + mw - 15, yy + 16, "›", ROBOTO_BOLD, 12.5, col, 1, {})
        yy += h
    }
    ctx.restore()

    if (mmax > 0) {
        const barH = mh * (mh / fullH), barY = uy + (mh - barH) * (msc / mmax)
        fillQuad(ctx, plane, ux + mw - 4, uy + 2, ux + mw - 2, uy + mh - 2, DIM_RED, 0.4)
        fillQuad(ctx, plane, ux + mw - 4, barY, ux + mw - 2, barY + barH, NEON.dock, 0.9)
    }
}

const menuHit = (x: number, y: number): number => {
    if (!menuState || menuState.mx == null) return -1
    const ux = menuState.mx, uy = menuState.my!, mw = menuState.mw!, mh = menuState.mh!
    if (!pip(x, y, projQuad(ux, uy, ux + mw, uy + mh))) return -2
    let yy = uy + 4 - (menuState.mscroll || 0)
    for (let i = 0; i < menuState.nodes.length; i++) {
        const n = menuState.nodes[i]
        const h = n.type === "separator" ? MENU_SEP_H : MENU_ITEM_H
        if (yy >= uy && yy + h <= uy + mh && pip(x, y, projQuad(ux, yy, ux + mw, yy + h))) return n.type === "separator" ? -1 : i
        yy += h
    }
    return -1
}

const kick = () => {
    lastActivity = Date.now()
    if (loop) return
    loop = interval(16, () => {
        const active = hudVisible
        const sm = animOn("animNotif")
        if (active && panelIntro < 1) panelIntro = sm ? Math.min(1, panelIntro + 0.04) : 1
        if (!active && panelIntro > 0) panelIntro = sm ? Math.max(0, panelIntro - 0.06) : 0
        if (active && animProg < 1) animProg = sm ? Math.min(1, animProg + 0.02) : 1
        if (!active) animProg = sm ? Math.max(0, animProg - 0.06) : 0

        if (clickPulse > 0) clickPulse = Math.max(0, clickPulse - 0.05)
        if (rowPulse > 0) rowPulse = Math.max(0, rowPulse - 0.06)

        area?.queue_draw()
        const animating = (active && panelIntro < 1) || (!active && panelIntro > 0)
            || msgs.some(m => Date.now() - m.born < 400 || m.out > 0)
            || clickPulse > 0.01 || rowPulse > 0.01
            || (!active && animProg > 0.01) || (active && animProg < 1)
        if (!animating && Date.now() - lastActivity > 400) { loop.cancel(); loop = null }
        if (!active && panelIntro <= 0 && win) win.visible = false
    })
}

const add = (n: any) => {
    if (n?.app_name === "NeurOS internal readiness") return
    if (_readFilter && _readFilter(n.id ?? 0)) return
    // A notification replacement uses the same id; keep a single history row.
    if (n?.id) msgs = msgs.filter(m => m.id !== n.id)
    const appName = (n?.summary || n?.app_name || "UNKNOWN").toString().toUpperCase().slice(0, 24)
    let desktopEntry = ""
    try { desktopEntry = ((n?.get_str_hint?.("desktop-entry") ?? n?.desktopEntry ?? "") + "").trim() } catch { }
    msgs.unshift({
        app: appName,
        title: appName,
        body: (n?.body || "").toString().replace(/\s+/g, " ").slice(0, 240),
        appRaw: (n?.app_name || "").toString(), desktopEntry,
        born: Date.now(), out: 0, id: n?.id ?? 0,
    })
    while (msgs.length > MAXROWS + 8) msgs.pop()
    if (view === "detail" && selectedApp && appName === selectedApp) {
        const items = msgs.filter(m => m.app === selectedApp)
        let totalH = 0
        for (let i = items.length - 1; i >= 0; i--) {
            const body = (items[i].body || "//")
            const idealW = 100 + Math.min(body.length * 4, 286)
            const fw = Math.min(W - 70, Math.max(117, idealW - 3))
            const cpl = Math.max(4, Math.floor((fw - 12) / 8))
            const lines = Math.max(1, Math.ceil(body.length / cpl))
            const fh = Math.max(36, 18 + lines * 22 + 10)
            totalH += fh + ROW_GAP
        }
        const visibleH = MAXROWS * (ROWH + ROW_GAP)
        scrollOffset = Math.max(0, totalH - visibleH)
    }
    if (hudVisible) { kick(); applyInput() }
}

export const isNotifHudOpen = () => hudVisible
export const isDetailView = () => view === "detail" && !!selectedApp
export const notifCount = () => getGroups().length
export const setReadFilter = (fn: (id: number) => boolean) => { _readFilter = fn }
export const removeFromHistory = (id: number) => {
    const m = msgs.find(x => x.id === id)
    if (m) { m.out = Date.now(); kick(); timeout(260, () => { msgs = msgs.filter(x => x !== m); applyInput(); kick() }) }
}
const switchNotifView = (v: "main" | "apps") => {
    if (v === "apps") view = "apps"; else { view = "main"; selectedApp = null }
    hoverRow = -1; trayHoverIdx = -1; keyboardRow = -1; tabHover = null; blDismissHover = false; scrollOffset = 0; menuState = null
    kick()
}
const openTrayMenu = (t: TrayItem, rowIdx: number) => {
    trayMenu(t).then(nodes => {
        if (!nodes || !nodes.length) return

        const rowBottom = HEADER + rowIdx * (ROWH + ROW_GAP) - scrollOffset + ROWH - 2
        menuState = { item: t, nodes, ax: ICONW + 44, ay: rowBottom, hover: -1 }; kick()
    })
}
const nCbs: any[] = []
export const onNotifHudChange = (cb) => { nCbs.push(cb) }
const nFire = () => { for (const cb of nCbs) cb() }
export const toggleNotifHud = () => {
    if (hudVisible && view === "detail") { switchNotifView("main"); return }
    hudVisible = !hudVisible
    if (hudVisible) {
        panelIntro = 0; animProg = 0; view = "main"; selectedApp = null; scrollOffset = 0; menuState = null; keyboardRow = -1
        try {
            ;(win as any).gdkmonitor = compositorMonitor()
            const S = winScale(win)
            area.set_size_request(Math.round(plane.width * S), Math.round(plane.height * S))
            if (hudWrap) { hudWrap.set_margin_top(Math.round(TOP_MARGIN * S)); hudWrap.set_margin_right(Math.round(EDGE_MARGIN * S)) }
        } catch {}
        win.visible = true; try { win.present?.() } catch {} ; applyInput()
    }
    kick(); nFire()
}

export const NotifHudWindow = () => {
    area = DrawingArea({})
    msgAttention = createAttention(area); appsAttention = createAttention(area)
    area.connect("unmap", () => { msgAttention?.reset(); appsAttention?.reset(); for (const state of trayAttention.values()) state.reset() })
    area.connect("destroy", () => { msgAttention?.dispose(); appsAttention?.dispose(); for (const state of trayAttention.values()) state.dispose(); trayAttention.clear(); msgAttention = appsAttention = null })
    area.set_size_request(Math.round(plane.width * SCALE), Math.round(plane.height * SCALE))
    onColorChange(() => area.queue_draw())
    area.connect("draw", (_w, ctx) => { ctx.scale(winScale(win), winScale(win)); draw(ctx); return false })
    try { area.add_events(Gdk.EventMask.SCROLL_MASK | Gdk.EventMask.SMOOTH_SCROLL_MASK) } catch {}
    area.connect("scroll-event", onScroll)

    const evt = EventBox({ child: area })
    try { evt.add_events(Gdk.EventMask.BUTTON_PRESS_MASK | Gdk.EventMask.BUTTON_RELEASE_MASK | Gdk.EventMask.ENTER_NOTIFY_MASK | Gdk.EventMask.LEAVE_NOTIFY_MASK | Gdk.EventMask.POINTER_MOTION_MASK) } catch {}
    const coords = (e: any): [number, number] => { try { const c = e.get_coords?.(); if (c && c.length >= 3) return [c[1] / winScale(win), c[2] / winScale(win)] } catch {} return [-1, -1] }

    const scrollbarMetrics = () => {
        const items = rowItems(); let totalH = 0
        if (view === "detail" && selectedApp) {
            const d = msgs.filter(m => m.app === selectedApp)
            for (let i = d.length - 1; i >= 0; i--) {
                const body = (d[i].body || "//")
                const idealW = 100 + Math.min(body.length * 4, 286)
            const fw = Math.min(W - 70, Math.max(117, idealW - 3))
                const cpl = Math.max(4, Math.floor((fw - 12) / 8))
                const lines = Math.max(1, Math.ceil(body.length / cpl))
                const fh = Math.max(36, 18 + lines * 22 + 10)
                totalH += fh + ROW_GAP
            }
        } else { totalH = (view === "apps" ? trayRows().length : getGroups().length) * (ROWH + ROW_GAP) }
        const visibleH = MAXROWS * (ROWH + ROW_GAP)
        const maxOff = Math.max(0, totalH - visibleH)
        const sbX = ICONW + W - 6; const sbTop = HEADER + 4; const sbH = visibleH - 8
        const pTop = plane.project(sbX, sbTop); const pBot = plane.project(sbX, sbTop + sbH)
        return { maxOff, projX: pTop[0], projY0: Math.min(pTop[1], pBot[1]), projY1: Math.max(pTop[1], pBot[1]) }
    }

    const sDrag = (y: number) => { const sm = scrollbarMetrics(); if (sm.maxOff <= 0) return; const h = sm.projY1 - sm.projY0; if (h > 0) scrollOffset = Math.max(0, Math.min(sm.maxOff, ((y - sm.projY0) / h) * sm.maxOff)); kick() }

    const inScrollTrack = (x: number, y: number) => {
        const sm = scrollbarMetrics(); if (sm.maxOff <= 0) return false
        return x > sm.projX - 4 && x < sm.projX + 8 && y > sm.projY0 - 4 && y < sm.projY1 + 4
    }

    const updateHover = (x: number, y: number) => {
        if (keyboardRow !== -1) { keyboardRow = -1; kick() }
        if (menuState) { const mi = menuHit(x, y); const h = mi >= 0 ? mi : -1; if (h !== menuState.hover) { menuState.hover = h; kick() }; return }
        const nTab: "msg" | "apps" | null = (view !== "detail" && pip(x, y, APPS_TAB_Q)) ? "apps" : (pip(x, y, MSG_TAB_Q) ? "msg" : null)
        const bl = view !== "apps" && getGroups().length > 0 && pip(x, y, DISMISS_BL_Q)
        let hr = -1, tr = -1
        if (!nTab && !bl) { if (view === "apps") tr = rowAt(x, y); else hr = rowAt(x, y) }
        if (nTab !== tabHover || bl !== blDismissHover || hr !== hoverRow || tr !== trayHoverIdx) {
            tabHover = nTab; blDismissHover = bl; hoverRow = hr; trayHoverIdx = tr; kick()
        }
    }
    evt.connect("motion-notify-event", (_w, e) => {
        const [x, y] = coords(e)
        if (draggingScroll) { sDrag(y); return false }
        updateHover(x, y); return false
    })
    evt.connect("enter-notify-event", (_w, e) => { const [x, y] = coords(e); updateHover(x, y); return false })
    evt.connect("leave-notify-event", () => { draggingScroll = false; if (hoverRow !== -1 || trayHoverIdx !== -1 || tabHover || blDismissHover) { hoverRow = -1; trayHoverIdx = -1; tabHover = null; blDismissHover = false; kick() } return false })
    evt.connect("button-press-event", (_w, e) => {
        const [x, y] = coords(e)
        let b = 1; try { b = e.get_button?.()[1] ?? 1 } catch { }

        if (menuState) {
            const mi = menuHit(x, y)
            if (mi >= 0) {
                const node = menuState.nodes[mi]
                if (!node.enabled) { kick(); return false }
                if (node.children && node.children.length) { menuState = { ...menuState, nodes: node.children.filter(c => c.visible), ax: menuState.mx!, ay: menuState.my!, hover: -1 } }
                else { trayMenuClick(menuState.item, node.id); menuState = null }
            } else menuState = null
            kick(); return false
        }

        if (view !== "detail" && pip(x, y, APPS_TAB_Q)) { switchNotifView("apps"); return false }
        if (pip(x, y, MSG_TAB_Q)) { switchNotifView("main"); return false }

        if (pip(x, y, CLOSE_Q)) { toggleNotifHud(); return false }

        if (view !== "apps" && getGroups().length > 0 && pip(x, y, DISMISS_BL_Q)) { clickPulse = 1; kick(); dismissAll(); return false }
        if (inScrollTrack(x, y)) { draggingScroll = true; sDrag(y); return false }

        if (view === "apps") {
            const r = rowAt(x, y); const t = trayRows()[r]
            if (t) { if (b === 3) openTrayMenu(t, r); else { trayActivate(t); rowPulse = 1; rowPulseIdx = r; kick() } }
            return false
        }
        const items = rowItems()
        if (!items.length) return false
        const r = rowAt(x, y)
        if (r >= 0 && r < items.length) {
            if (view === "detail" && selectedApp) {
                const detailMsgs = msgs.filter(m => m.app === selectedApp)
                if (r < detailMsgs.length) { rowPulse = 1; rowPulseIdx = r; kick(); activate(detailMsgs[r]) }
            } else {
                const gs = getGroups()
                if (r < gs.length) { selectedApp = gs[r].app; view = "detail"; animProg = 0; hoverRow = -1; scrollOffset = 0; kick() }
            }
        }
        return false
    })
    evt.connect("button-release-event", () => { draggingScroll = false; return false })

    const wrap = Box({ className: "notifpopups-wrap", child: evt })
    try { wrap.set_margin_top(Math.round(TOP_MARGIN * SCALE)); wrap.set_margin_right(Math.round(EDGE_MARGIN * SCALE)) } catch {}
    hudWrap = wrap
    win = Window({
        name: "notifhud", className: "aug notifhud",
        anchor: Anchor.TOP | Anchor.RIGHT, layer: Layer.OVERLAY, exclusivity: Exclusivity.IGNORE,
        keymode: Keymode.EXCLUSIVE, visible: false,
        child: wrap,
    })
    win.connect("key-press-event", (_w, e) => {
        if (!hudVisible) return false
        let key = 0, state = 0
        try { key = e.get_keyval?.()[1] ?? e.keyval; state = e.get_state?.()[1] ?? e.state ?? 0 } catch { key = e.keyval }
        if (key === Gdk.KEY_Escape) {
            if (menuState) { menuState = null; kick() }
            else if (view === "detail") switchNotifView("main")
            else toggleNotifHud()
            return true
        }
        if (menuState) {
            if (key === Gdk.KEY_Up || key === Gdk.KEY_Down) {
                const direction = key === Gdk.KEY_Down ? 1 : -1
                let index = menuState.hover
                if (index < 0) index = direction > 0 ? -1 : 0
                for (let attempts = 0; attempts < menuState.nodes.length; attempts++) {
                    index = (index + direction + menuState.nodes.length) % menuState.nodes.length
                    const node = menuState.nodes[index]
                    if (node.type !== "separator" && node.enabled) { menuState.hover = index; break }
                }
                // Keep the keyboard-selected menu item within the clipped menu.
                let offset = 4
                for (let i = 0; i < menuState.hover; i++) offset += menuState.nodes[i].type === "separator" ? MENU_SEP_H : MENU_ITEM_H
                const scroll = menuState.mscroll || 0, height = menuState.mh || MENU_ITEM_H
                if (offset < scroll) menuState.mscroll = offset
                else if (offset + MENU_ITEM_H > scroll + height) menuState.mscroll = Math.min(menuState.mmax || 0, offset + MENU_ITEM_H - height)
                kick(); return true
            }
            if (key === Gdk.KEY_Return || key === Gdk.KEY_KP_Enter || key === Gdk.KEY_Right) {
                const node = menuState.nodes[menuState.hover]
                if (node && node.enabled && node.type !== "separator") {
                    if (node.children?.length) menuState = { ...menuState, nodes: node.children.filter(c => c.visible), ax: menuState.mx!, ay: menuState.my!, hover: -1, mscroll: 0 }
                    else { trayMenuClick(menuState.item, node.id); menuState = null }
                    kick()
                }
                return true
            }
            return true
        }
        if (key === Gdk.KEY_Tab || key === Gdk.KEY_Left || key === Gdk.KEY_Right) {
            switchNotifView(view === "apps" ? "main" : "apps"); return true
        }
        if (key === Gdk.KEY_Up || key === Gdk.KEY_Down) {
            const count = view === "apps" ? trayRows().length : rowItems().length
            if (count) {
                const direction = key === Gdk.KEY_Down ? 1 : -1
                keyboardRow = keyboardRow < 0 ? (direction > 0 ? 0 : count - 1) : Math.max(0, Math.min(count - 1, keyboardRow + direction))
                const visible = MAXROWS * (ROWH + ROW_GAP)
                let y = keyboardRow * (ROWH + ROW_GAP), height = ROWH
                if (view === "detail") {
                    const messages = rowItems()
                    const rowHeight = m => {
                        const body = m.body || "//", width = Math.min(W - 70, Math.max(117, 97 + Math.min(body.length * 4, 286)))
                        const chars = Math.max(4, Math.floor((width - 12) / 8))
                        return Math.max(36, 28 + Math.max(1, Math.ceil(body.length / chars)) * 22)
                    }
                    y = 0
                    for (let i = messages.length - 1; i > keyboardRow; i--) y += rowHeight(messages[i]) + ROW_GAP
                    height = rowHeight(messages[keyboardRow])
                }
                if (y < scrollOffset) scrollOffset = y
                else if (y + height > scrollOffset + visible) scrollOffset = y + height - visible
                kick()
            }
            return true
        }
        if (view === "apps" && (key === Gdk.KEY_Menu || (key === Gdk.KEY_F10 && (state & Gdk.ModifierType.SHIFT_MASK)))) {
            const item = trayRows()[keyboardRow]
            if (item) openTrayMenu(item, keyboardRow)
            return true
        }
        if (key === Gdk.KEY_Return || key === Gdk.KEY_KP_Enter) {
            const index = keyboardRow
            if (view === "apps") { const item = trayRows()[index]; if (item) trayActivate(item) }
            else if (view === "detail") { const item = rowItems()[index]; if (item) activate(item) }
            else { const group = getGroups()[index]; if (group) { selectedApp = group.app; view = "detail"; animProg = 0; scrollOffset = 0; keyboardRow = -1; kick() } }
            return true
        }
        return true
    })
    win.connect("realize", applyInput); win.connect("map", applyInput); area.connect("size-allocate", applyInput); timeout(120, applyInput)
    try {
        notifd.connect("notified", (_s: any, id: number) => {
            try { add((notifd.get_notification ? notifd.get_notification(id) : null) ?? { summary: "", body: "" }) } catch (e) { print("[cyber] popup:", e) }
        })
        notifd.connect("resolved", (_s: any, id: number, reason: number) => {
            if (reason === AstalNotifd.ClosedReason.DISMISSED_BY_USER) removeFromHistory(id)
        })
    } catch (e) { print("[cyber] notifpopup init:", e) }

    try { startTray(); onTrayChange(() => { if (hudVisible && view === "apps") kick() }) } catch (e) { print("[cyber] tray init:", e) }
    return win
}
