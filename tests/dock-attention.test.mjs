import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'

test('control hover follows the active secondary color and reduced motion', () => {
    const source = readFileSync('components/modules/dock.ts', 'utf8')
    const section = source.slice(source.indexOf('const controlAccent ='), source.indexOf('const VertDock ='))
    let animated = true, hovered = 'vol', callback, redraws = 0, cancelled = 0
    const context = vm.createContext({ NEON: { press: [0, 235, 116] },
        animOn: () => animated, interval: (_ms, cb) => { callback = cb; return { cancel() { cancelled++ } } } })
    vm.runInContext(stripTypeScriptTypes(section) + '\nglobalThis.accent = controlAccent; globalThis.hover = makeHover', context)
    const plain = x => Array.from(x)
    assert.deepEqual(plain(context.accent([193, 112, 255], 0, false)), [193, 112, 255])
    assert.deepEqual(plain(context.accent([193, 112, 255], 1, false)), [0, 235, 116])
    assert.deepEqual(plain(context.accent([193, 112, 255], 0, true)), [0, 235, 116])
    context.NEON.press = [20, 40, 60]
    assert.deepEqual(plain(context.accent([100, 100, 100], 0.5, false)), [60, 70, 80])
    const values = {}, area = { queue_draw() { redraws++ } }
    const hover = context.hover([{ k: 'vol' }, { k: 'wifi' }], values, () => hovered, area)
    hover.kick(); assert.ok(values.vol > 0 && values.vol < 1)
    animated = false; hovered = 'wifi'; callback()
    assert.equal(values.vol, 0); assert.equal(values.wifi, 1)
    assert.ok(cancelled > 0); assert.ok(redraws > 0)
})
