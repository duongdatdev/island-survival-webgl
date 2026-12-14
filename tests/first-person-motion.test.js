import test from 'node:test';
import assert from 'node:assert/strict';
import { firstPersonMotion } from '../src/characters/FirstPersonMotion.js';
import { FirstPersonViewModel } from '../src/characters/FirstPersonViewModel.js';
import { getWeaponProfile } from '../src/systems/CombatConfig.js';

const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const pose = options => firstPersonMotion({ reducedMotion: true, ...options });

test('melee contact follows gameplay timing, recovers, and leaves the free hand out of the strike', () => {
    for (const weapon of ['fist', 'stone_axe', 'iron_axe', 'stone_pickaxe', 'iron_pickaxe', 'spear']) {
        const profile = getWeaponProfile(weapon);
        const ready = pose({ weapon, profile });
        const windup = pose({ weapon, profile, elapsed: profile.impactTime * 0.57 });
        const hit = pose({ weapon, profile, elapsed: profile.impactTime });
        const recovered = pose({ weapon, profile, elapsed: profile.duration });
        assert.ok(hit.right.position[2] < windup.right.position[2] - 0.15, weapon);
        assert.deepEqual(recovered.right.position, ready.right.position);
        if (!weapon.includes('pickaxe')) assert.ok(hit.left.position[1] < -0.25, weapon);
    }
    const profile = getWeaponProfile('fist');
    const right = pose({ weapon: 'fist', profile, elapsed: profile.impactTime, direction: 1 });
    const left = pose({ weapon: 'fist', profile, elapsed: profile.impactTime, direction: -1 });
    assert.equal(right.right.position[0], -left.left.position[0]);
    assert.equal(right.right.position[2], left.left.position[2]);
});

test('drawing the bow separates the hands without pulling the holding hand toward the face', () => {
    const ready = pose({ weapon: 'bow', charge: 0 }), drawn = pose({ weapon: 'bow', charge: 1 });
    assert.ok(distance(ready.left.position, drawn.left.position) < 0.04);
    assert.ok(drawn.right.position[2] - ready.right.position[2] > 0.1);
    assert.ok(drawn.right.position[2] < -0.2);
    const v = Object.assign(Object.create(FirstPersonViewModel.prototype), {
        weaponId: 'bow', _bowCharging: true, _bowChargeElapsed: 2,
        _bowReleaseElapsed: Infinity, _swingElapsed: Infinity, _workBlend: 0,
        _time: 0, _moveAmount: 0, reducedMotion: true,
    });
    const before = v.getMotion();
    v.releaseBow();
    assert.deepEqual(v.getMotion().right.position, before.right.position);
    v.update(0.23, false);
    assert.ok(distance(v.getMotion().right.position, ready.right.position) < 1e-6);
});

test('swimming alternates hands, loops continuously, and canceled work returns to the equipped stance', () => {
    const swim = time => pose({ work: 'swim', workDuration: 0, workElapsed: time });
    const a = swim(0.3), b = swim(0.95);
    assert.ok(Math.abs(a.right.position[2] - b.left.position[2]) < 1e-6);
    assert.ok(distance(swim(1.3 - 1e-6).right.position, swim(1.3).right.position) < 1e-5);
    const options = { weapon: 'stone_axe', profile: getWeaponProfile('stone_axe') };
    const ready = pose(options);
    const returned = pose({ ...options, work: 'repair', workElapsed: 0.4, workWeight: 0 });
    assert.deepEqual(returned.right.position, ready.right.position);
    assert.equal(returned.tool.id, ready.tool.id);
});

test('mouth gestures keep the mesh away from the near plane and every work path stays finite', () => {
    for (const work of ['pickup', 'eat', 'drink', 'build', 'craft', 'repair', 'cook', 'swim', 'fish', 'hook', 'cast', 'salvage']) {
        for (let t = 0; t <= 3; t += 0.01) {
            const p = pose({ work, workElapsed: t, workDuration: ['eat', 'drink', 'pickup', 'build'].includes(work) ? 1.2 : 0 });
            for (const side of ['left', 'right']) assert.ok(p[side].position.every(Number.isFinite), work);
            if (work === 'eat' || work === 'drink') assert.ok(p.right.position[2] <= -0.19, work);
        }
    }
});
