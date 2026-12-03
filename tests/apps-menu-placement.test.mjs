import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'

test('app launcher follows the compositor monitor while other wheels retain their default', () => {
    const source = readFileSync('components/modules/appsmenu.ts', 'utf8')
    const openWheel = source.slice(source.indexOf('export const openWheel'), source.indexOf('export const updateWheel'))
    const openApps = source.slice(source.indexOf('export const openAppsMenu'), source.indexOf('export const AppsMenuWindow'))
    const left = { name: 'left' }, right = { name: 'right' }
    let target = right
    const win = { present() {} }
    const context = vm.createContext({
        menuWin: win, menuArea: { queue_draw() {} }, active: false,
        appInfoCache: null, FOOTER_APPS: '', Keymode: { ON_DEMAND: 1 },
        clearRowAttention() {}, animate() {}, closeWheel() {}, launchApp() {},
        buildAppEntries: () => [], activeMonitor: () => left, compositorMonitor: () => target,
    })
    vm.runInContext(stripTypeScriptTypes((openWheel + openApps).replace(/^export /gm, '')) +
        '\nglobalThis.showApps = openAppsMenu; globalThis.showWheel = openWheel', context)
    context.showApps()
    assert.equal(win.gdkmonitor, right)
    context.active = false
    target = left
    context.showApps()
    assert.equal(win.gdkmonitor, left)
    context.showWheel({}, [])
    assert.equal(win.gdkmonitor, left)
})
