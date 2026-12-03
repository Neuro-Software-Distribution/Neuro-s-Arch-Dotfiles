import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'

const source = readFileSync('components/modules/run-menu-model.ts', 'utf8').replace(/^export /gm, '')
const context = vm.createContext({})
vm.runInContext(stripTypeScriptTypes(source) + '\nglobalThis.api = { matchingCommands, commandToRun }', context)
const { matchingCommands, commandToRun } = context.api

test('commands match without regard to case, with prefix matches first', () => {
    assert.deepEqual(Array.from(matchingCommands(['xterm', 'terminal', 'Terminator', 'kitty'], 'term')),
        ['terminal', 'Terminator', 'xterm'])
    assert.deepEqual(Array.from(matchingCommands(['echo', 'editor'], 'echo hello')), [])
})

test('submission preserves arguments and paths and can force typed text', () => {
    assert.equal(commandToRun('  ', 'echo', false), '')
    assert.equal(commandToRun('fir', 'firefox', false), 'firefox')
    assert.equal(commandToRun('fir', 'firefox', true), 'fir')
    assert.equal(commandToRun('echo "hello world"', 'echo', false), 'echo "hello world"')
    assert.equal(commandToRun('./script', 'script', false), './script')
    assert.equal(commandToRun('missing', undefined, false), 'missing')
})
