import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'

test('Intercom keyboard navigation reaches messages, apps, and enabled tray menu actions', () => {
    const source = readFileSync('components/modules/notifmessages.ts', 'utf8')
    const handler = source.slice(source.indexOf('    win.connect("key-press-event"'), source.indexOf('    win.connect("realize"'))
    const keys = { KEY_Escape: 1, KEY_Tab: 2, KEY_Left: 3, KEY_Right: 4, KEY_Up: 5, KEY_Down: 6,
        KEY_Return: 7, KEY_KP_Enter: 8, KEY_Menu: 9, KEY_F10: 10, ModifierType: { SHIFT_MASK: 1 } }
    const app = { id: 'music' }, group = { app: 'MAIL' }, called = []
    let listener
    const context = vm.createContext({
        Gdk: keys, win: { connect: (_signal, cb) => { listener = cb } }, hudVisible: true,
        menuState: null, view: 'main', keyboardRow: -1, selectedApp: null, animProg: 1, scrollOffset: 0,
        ROWH: 50, ROW_GAP: 6, MAXROWS: 7, MENU_SEP_H: 8, MENU_ITEM_H: 24, W: 400,
        kick() {}, toggleNotifHud() { called.push('close') },
        switchNotifView(v) { context.view = v; context.keyboardRow = -1 },
        trayRows: () => [app], rowItems: () => context.view === 'detail' ? [{ id: 7, body: 'message' }] : [group],
        getGroups: () => [group], trayActivate: item => called.push(['activate', item.id]),
        openTrayMenu: item => { context.menuState = { item, nodes: [
            { type: 'standard', enabled: false, id: 1 }, { type: 'separator' }, { type: 'standard', enabled: true, id: 3 },
        ], hover: -1, mh: 100, mmax: 0 } },
        trayMenuClick: (_item, id) => called.push(['menu', id]), activate: item => called.push(['message', item.id]),
    })
    vm.runInContext(stripTypeScriptTypes(handler), context)
    const press = key => listener(null, { keyval: key, state: 0 })
    press(keys.KEY_Down); press(keys.KEY_Return)
    assert.equal(context.view, 'detail')
    press(keys.KEY_Down); press(keys.KEY_Return)
    assert.deepEqual(called.pop(), ['message', 7])
    press(keys.KEY_Escape); assert.equal(context.view, 'main')
    press(keys.KEY_Tab); assert.equal(context.view, 'apps')
    press(keys.KEY_Down); press(keys.KEY_Return)
    assert.deepEqual(called.pop(), ['activate', 'music'])
    press(keys.KEY_Menu); press(keys.KEY_Down); press(keys.KEY_Return)
    assert.deepEqual(called.pop(), ['menu', 3])
    assert.equal(context.menuState, null)
    press(keys.KEY_Escape); assert.equal(called.pop(), 'close')
})
