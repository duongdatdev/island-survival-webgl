import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/core/Engine.js';
import { InputManager } from '../src/core/InputManager.js';

function target() {
    const listeners = new Map();
    return {
        addEventListener(type, callback) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(callback); },
        removeEventListener(type, callback) { listeners.get(type)?.delete(callback); },
        dispatch(type, event = {}) { for (const callback of listeners.get(type) || []) callback(event); },
        listenerCount: () => [...listeners.values()].reduce((sum, group) => sum + group.size, 0),
    };
}

test('engine destruction keeps input, assets and audio alive until its active scene is disposed, then is idempotent', () => {
    const previous = globalThis.window; globalThis.window = target();
    try {
        const calls = [], engine = Object.create(Engine.prototype);
        engine.loop = { stop: () => calls.push('stop') };
        engine.input = { destroy: () => calls.push('input') };
        engine.assets = { clear: () => calls.push('assets') };
        engine.audio = { destroy: () => calls.push('audio') };
        engine.renderStats = { delete: () => calls.push('stats') };
        engine._unsubscribeSettings = () => calls.push('settings');
        engine.scenes = { destroy() {
            assert.ok(engine.input); assert.ok(engine.assets); assert.ok(engine.audio);
            calls.push('scene');
        } };
        engine.destroy(); engine.destroy();
        assert.deepEqual(calls.filter(call => call !== 'stop'), ['settings', 'scene', 'input', 'assets', 'audio', 'stats']);
        assert.equal(engine.scenes, null); assert.equal(engine.input, null); assert.equal(engine.audio, null);
    } finally { globalThis.window = previous; }
});

test('disposing input removes window, document and canvas listeners before another input manager is created', () => {
    const previousWindow = globalThis.window, previousDocument = globalThis.document;
    const win = target(), doc = Object.assign(target(), { getElementById: () => null }), canvas = target();
    globalThis.window = win; globalThis.document = doc;
    try {
        const input = new InputManager(canvas);
        const event = { code: 'KeyW', preventDefault() {} };
        win.dispatch('keydown', event); assert.equal(input.isActionDown('moveForward'), true);
        assert.ok(win.listenerCount() + doc.listenerCount() + canvas.listenerCount() > 0);
        let unlocks = 0; doc.pointerLockElement = canvas; input.mouse.isLocked = true;
        doc.exitPointerLock = () => { unlocks++; doc.pointerLockElement = null; };
        input.destroy(); input.destroy();
        assert.equal(win.listenerCount() + doc.listenerCount() + canvas.listenerCount(), 0);
        assert.equal(unlocks, 1); assert.equal(input.mouse.isLocked, false);
        assert.equal(input.isActionDown('moveForward'), false);
        const next = new InputManager(canvas);
        win.dispatch('keydown', event);
        assert.equal(input.isActionDown('moveForward'), false);
        assert.equal(next.isActionDown('moveForward'), true);
        next.destroy();
    } finally { globalThis.window = previousWindow; globalThis.document = previousDocument; }
});
