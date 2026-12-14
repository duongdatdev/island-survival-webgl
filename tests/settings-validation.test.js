import test from 'node:test';
import assert from 'node:assert/strict';
import { SettingsManager } from '../src/systems/SettingsManager.js';
import { DEFAULT_KEY_BINDINGS, InputManager } from '../src/core/InputManager.js';

function settings(stored = {}) {
    const values = new Map([['island_survival_settings_v1', JSON.stringify(stored)]]);
    globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    return new SettingsManager();
}

test('invalid saved graphics, audio and toggle types recover safe defaults before engine creation', () => {
    const s = settings({ renderScale: 'bad', pixelRatioLimit: null, fov: {}, viewDistance: [], musicVolume: 'loud', muted: 'false', reducedMotion: 1 });
    assert.equal(s.get('renderScale'), 1);
    assert.equal(s.get('pixelRatioLimit'), 1.25);
    assert.equal(s.get('fov'), 70);
    assert.equal(s.get('viewDistance'), 130);
    assert.equal(s.get('musicVolume'), 0.6);
    assert.equal(s.get('muted'), false);
    assert.equal(s.get('reducedMotion'), false);
});

test('all volume controls clamp consistently and nonfinite runtime values never reach rendering', () => {
    const s = settings({ musicVolume: 8, masterVolume: -2 });
    assert.equal(s.get('musicVolume'), 1);
    assert.equal(s.get('masterVolume'), 0);
    for (const invalid of [NaN, Infinity, -Infinity, undefined, '0.8']) {
        s.set('renderScale', invalid); assert.equal(s.get('renderScale'), 1);
    }
    s.set('musicVolume', -4); assert.equal(s.get('musicVolume'), 0);
    s.set('musicVolume', 4); assert.equal(s.get('musicVolume'), 1);
});

test('malformed saved bindings recover per action while valid custom and unbound controls survive', () => {
    const s = settings({ keyBindings: { moveForward: null, interact: 7, inventory: ['KeyI', null],
        useItem: ['KeyF', 'KeyF'], sprint: [], extraAction: ['KeyZ'] } });
    const bindings = s.get('keyBindings');
    assert.deepEqual(bindings.moveForward, DEFAULT_KEY_BINDINGS.moveForward);
    assert.deepEqual(bindings.interact, DEFAULT_KEY_BINDINGS.interact);
    assert.deepEqual(bindings.inventory, DEFAULT_KEY_BINDINGS.inventory);
    assert.deepEqual(bindings.useItem, ['KeyF']);
    assert.deepEqual(bindings.sprint, []);
    assert.equal(bindings.extraAction, undefined);
    const input = new InputManager(null); input.setBindings(bindings);
    assert.doesNotThrow(() => input.isActionPressed('interact'));
    s.set('keyBindings', null);
    assert.deepEqual(s.get('keyBindings'), DEFAULT_KEY_BINDINGS);
});
