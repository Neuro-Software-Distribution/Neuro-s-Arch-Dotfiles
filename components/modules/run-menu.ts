import GLib from "gi://GLib"
import Gdk from "gi://Gdk?version=3.0"
import Gtk from "gi://Gtk?version=3.0"
import { Anchor, DrawingArea, Exclusivity, Keymode, Layer, Window, compositorMonitor } from "./widget.ts"
import { NEON, onColorChange } from "./colors.ts"
import { matchingCommands, commandToRun } from "./run-menu-model.ts"

const ROWS = 6
let win: any = null, entry: any = null, list: any = null, status: any = null, canvas: any = null
let provider: any = null, open = false, generation = 0
let commands: string[] = [], matches: string[] = [], selected = 0, offset = 0

const color = (key: string) => (NEON[key] || NEON.dock).join(", ")
const css = () => {
    if (!provider) return
    provider.load_from_data(`
      .neuros-run-panel { background: transparent; padding: 30px 34px 25px; }
      .neuros-run-title { color: rgb(${color("wheelfg")}); font: bold 23px Quantico; }
      .neuros-run-meta { color: rgba(${color("wheelfg")}, 0.68); font: 10px Tektur; }
      .neuros-run-accent { color: rgb(${color("press")}); font: bold 12px Tektur; }
      entry.neuros-run-entry { background: rgba(0,0,0,0.55); color: rgb(${color("white")}); border: 1px solid rgba(${color("wheelfg")},0.65); border-radius: 0; padding: 10px 12px; font: 16px Tektur; box-shadow: none; caret-color: rgb(${color("press")}); }
      .neuros-run-row { background: transparent; padding: 5px 10px; border-left: 2px solid transparent; }
      .neuros-run-row.selected { background: rgba(${color("press")},0.16); border-left-color: rgb(${color("press")}); }
      .neuros-run-row-label { color: rgb(${color("white")}); font: 13px Tektur; }
      .neuros-run-index { color: rgba(${color("wheelfg")},0.65); font: 10px Tektur; }
      .neuros-run-status { color: rgb(${color("wheelfg")}); font: 10px Tektur; }
    `)
    canvas?.queue_draw()
}

const label = (text: string, cls: string, xalign = 0) => {
    const widget = new Gtk.Label({ label: text, xalign })
    widget.get_style_context().add_class(cls)
    return widget
}
const drawFrame = (_widget: any, ctx: any) => {
    const w = canvas.get_allocated_width(), h = canvas.get_allocated_height(), cut = 25
    const [r, g, b] = NEON.wheelfg.map(n => n / 255)
    const [ar, ag, ab] = NEON.press.map(n => n / 255)
    ctx.newPath(); ctx.moveTo(cut, 1); ctx.lineTo(w - 1, 1); ctx.lineTo(w - 1, h - cut)
    ctx.lineTo(w - cut, h - 1); ctx.lineTo(1, h - 1); ctx.lineTo(1, cut); ctx.closePath()
    ctx.setSourceRGBA(0.018, 0.025, 0.035, 0.97); ctx.fillPreserve()
    ctx.setSourceRGBA(r, g, b, 0.75); ctx.setLineWidth(1); ctx.stroke()
    ctx.setSourceRGBA(ar, ag, ab, 0.95); ctx.setLineWidth(3)
    ctx.moveTo(cut, 2); ctx.lineTo(95, 2); ctx.moveTo(w - 96, h - 2); ctx.lineTo(w - cut, h - 2); ctx.stroke()
    ctx.setSourceRGBA(r, g, b, 0.18); ctx.setLineWidth(1)
    ctx.moveTo(34, 83); ctx.lineTo(w - 34, 83); ctx.moveTo(34, h - 52); ctx.lineTo(w - 34, h - 52); ctx.stroke()
    return false
}

const setStatus = (text: string) => { if (status) status.set_text(text) }
const refreshRows = () => {
    if (!list) return
    list.get_children().forEach((child: any) => child.destroy())
    if (selected < offset) offset = selected
    if (selected >= offset + ROWS) offset = selected - ROWS + 1
    offset = Math.max(0, Math.min(offset, Math.max(0, matches.length - ROWS)))
    const visible = matches.slice(offset, offset + ROWS)
    visible.forEach((command, i) => {
        const index = offset + i
        const row = new Gtk.EventBox({ visible_window: true })
        row.add_events(Gdk.EventMask.BUTTON_PRESS_MASK)
        row.get_style_context().add_class("neuros-run-row")
        if (index === selected) row.get_style_context().add_class("selected")
        const box = new Gtk.Box({ orientation: Gtk.Orientation.HORIZONTAL, spacing: 14 })
        const number = label(String(index + 1).padStart(2, "0"), "neuros-run-index")
        const name = label(command, "neuros-run-row-label")
        name.set_ellipsize(3); box.pack_start(number, false, false, 0); box.pack_start(name, true, true, 0)
        row.add(box)
        row.connect("button-press-event", () => { launch(command); return true })
        list.pack_start(row, false, false, 0)
    })
    list.show_all()
}
const filter = () => {
    matches = matchingCommands(commands, entry.get_text())
    selected = 0; offset = 0
    setStatus(matches.length ? `${matches.length} COMMANDS  /  PATH INDEX` : "ENTER A COMMAND AND OPTIONAL ARGUMENTS")
    refreshRows()
}
const close = () => { open = false; generation++; if (win) win.visible = false }
const launch = (command: string) => {
    if (!command.trim()) return
    try {
        const [ok, argv] = GLib.shell_parse_argv(command)
        if (!ok || !argv.length) return
        GLib.spawn_async(null, argv, null, GLib.SpawnFlags.SEARCH_PATH, null)
        close()
    } catch (error) { setStatus(`UNABLE TO RUN: ${String(error).replace(/\s+/g, " ")}`) }
}

// Build the index in small idle batches so large PATH directories do not freeze the shell.
const indexPath = () => {
    const current = ++generation
    const paths = [...new Set((GLib.getenv("PATH") || "").split(":").map(path => path || "."))]
    const found = new Set<string>()
    let directory: any = null, path = "", count = 0
    GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
        if (!open || current !== generation) return GLib.SOURCE_REMOVE
        for (let i = 0; i < 150; i++) {
            if (!directory) {
                path = paths.shift() || ""
                if (!path) { commands = [...found]; filter(); return GLib.SOURCE_REMOVE }
                try { directory = GLib.Dir.open(path, 0) } catch { continue }
            }
            const name = directory.read_name()
            if (name === null) { directory = null; continue }
            if (!found.has(name) && GLib.file_test(`${path}/${name}`, GLib.FileTest.IS_EXECUTABLE) && !GLib.file_test(`${path}/${name}`, GLib.FileTest.IS_DIR)) found.add(name)
            count++
        }
        setStatus(`INDEXING PATH  /  ${count} ENTRIES`)
        return GLib.SOURCE_CONTINUE
    })
}

export const toggleRunMenu = () => {
    if (!win) return
    if (open) { close(); return }
    try { win.gdkmonitor = compositorMonitor() } catch {}
    open = true; commands = []; matches = []; selected = 0; offset = 0
    entry.set_text(""); setStatus("INDEXING PATH"); refreshRows()
    win.visible = true; win.present(); entry.grab_focus()
    indexPath()
}

export const RunMenuWindow = () => {
    if (win) return win
    provider = new Gtk.CssProvider()
    // The shell's global reset is installed at user priority; override it for
    // this menu so the entry, selection and spacing remain visible.
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), provider, Gtk.STYLE_PROVIDER_PRIORITY_USER + 1)
    css()
    const overlay = new Gtk.Overlay()
    const backdrop = new Gtk.EventBox({ visible_window: false })
    backdrop.add_events(Gdk.EventMask.BUTTON_PRESS_MASK)
    backdrop.connect("button-press-event", () => { close(); return true })
    overlay.add(backdrop)
    const frame = new Gtk.Overlay({ halign: Gtk.Align.CENTER, valign: Gtk.Align.CENTER })
    frame.set_size_request(650, 400)
    canvas = DrawingArea({}); canvas.connect("draw", drawFrame); frame.add(canvas)
    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 8 })
    box.get_style_context().add_class("neuros-run-panel")
    const top = new Gtk.Box({ orientation: Gtk.Orientation.HORIZONTAL })
    top.pack_start(label("RUN COMMAND", "neuros-run-title"), true, true, 0)
    top.pack_end(label("NEUROS  /  01", "neuros-run-accent", 1), false, false, 0)
    box.pack_start(top, false, false, 0)
    box.pack_start(label("// LOCAL EXECUTION   •   COMMAND INDEX", "neuros-run-meta"), false, false, 0)
    entry = new Gtk.Entry({ placeholder_text: "Enter a command…", hexpand: true })
    entry.get_style_context().add_class("neuros-run-entry")
    entry.connect("changed", filter)
    box.pack_start(entry, false, false, 5)
    const heading = new Gtk.Box({ orientation: Gtk.Orientation.HORIZONTAL })
    heading.pack_start(label("AVAILABLE COMMANDS", "neuros-run-meta"), true, true, 0)
    heading.pack_end(label("PATH  /  EXEC", "neuros-run-meta", 1), false, false, 0)
    box.pack_start(heading, false, false, 0)
    list = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 1, vexpand: true })
    box.pack_start(list, true, true, 0)
    status = label("", "neuros-run-status"); status.set_ellipsize(3)
    box.pack_start(status, false, false, 0)
    box.pack_start(label("↑ ↓ SELECT    TAB COMPLETE    ENTER RUN    ESC CLOSE", "neuros-run-meta"), false, false, 0)
    frame.add_overlay(box); overlay.add_overlay(frame)
    // Native GTK widgets start hidden, unlike the Astal widgets used elsewhere.
    overlay.show_all()
    win = Window({ name: "run-menu", namespace: "neuros-run-menu", className: "aug run-menu",
        anchor: Anchor.TOP | Anchor.BOTTOM | Anchor.LEFT | Anchor.RIGHT,
        layer: Layer.OVERLAY, exclusivity: Exclusivity.IGNORE, keymode: Keymode.EXCLUSIVE,
        visible: false, child: overlay })
    win.connect("key-press-event", (_w: any, event: any) => {
        let key = 0, state = 0
        try { key = event.get_keyval()[1]; state = event.get_state()[1] } catch { key = event.keyval }
        if (key === Gdk.KEY_Escape) { close(); return true }
        if (key === Gdk.KEY_Up || key === Gdk.KEY_Down) {
            if (matches.length) { selected = (selected + (key === Gdk.KEY_Up ? -1 : 1) + matches.length) % matches.length; refreshRows() }
            return true
        }
        if (key === Gdk.KEY_Tab && matches[selected]) { entry.set_text(matches[selected]); entry.set_position(-1); return true }
        if (key === Gdk.KEY_Return || key === Gdk.KEY_KP_Enter) {
            launch(commandToRun(entry.get_text(), matches[selected], !!(state & Gdk.ModifierType.CONTROL_MASK))); return true
        }
        return false
    })
    onColorChange(css)
    return win
}
