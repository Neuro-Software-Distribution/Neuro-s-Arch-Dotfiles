import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'

const source = readFileSync('components/modules/signal-directory-model.ts', 'utf8').replace(/^export /gm, '')
const ctx = vm.createContext({})
vm.runInContext(stripTypeScriptTypes(source) + '\nglobalThis.api = { directoryRowShape, placeDirectoryMenu }', ctx)
const { directoryRowShape, placeDirectoryMenu } = ctx.api
const plain = x => JSON.parse(JSON.stringify(x))

test('directory row has bounded 45 degree cuts', () => {
    assert.deepEqual(plain(directoryRowShape(10, 20, 110, 40)),
        [[10,20], [100,20], [110,30], [110,60], [20,60], [10,50]])
})

test('tray menus choose usable space, stay in bounds and scroll when necessary', () => {
    assert.deepEqual(plain(placeDirectoryMenu(100, 50, 100, 48, 440)), {y:100,height:100,maxScroll:0})
    assert.deepEqual(plain(placeDirectoryMenu(400, 50, 120, 48, 440)), {y:230,height:120,maxScroll:0})
    const long = plain(placeDirectoryMenu(400, 50, 600, 48, 440))
    assert.equal(long.y, 48); assert.equal(long.height, 302); assert.equal(long.maxScroll, 298)
})
