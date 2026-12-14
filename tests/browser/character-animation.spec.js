import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

test('combat and work poses render both hands, preserve equipment, and recover without runtime errors', async ({ page }) => {
    test.setTimeout(90000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (message.type() === 'error' && /Failed to load glTF|Could not load Kenney/.test(message.text())) errors.push(message.text());
    });
    await page.goto('/'); await expect(page.locator('#main-menu')).toBeVisible({ timeout: 30000 });
    await page.locator('#menu-play-btn').click(); await page.locator('#world-create-btn').click();
    await page.locator('#world-name-input').fill('Animation review');
    await page.locator('#world-seed-input').fill('animation-review');
    await page.locator('#world-form button[type="submit"]').click(); await page.locator('#world-play-btn').click();
    await expect(page.locator('.campaign-toolbar')).toBeVisible({ timeout: 45000 });
    const character = await page.evaluate(() => {
        const scene = window.__GAME_ENGINE__.scenes.activeScene;
        const hands = scene.firstPersonViewModel.survivorArms;
        return { id: scene.characterRenderer.characterDef.id,
            body: scene.characterRenderer.mesh?.drawables.length,
            hands: ['right', 'left'].map(side => ({
                meshes: hands?.[side]?.drawables.length,
                textured: hands?.[side]?.drawables.every(drawable => !!drawable.texture),
                joints: hands?.[side]?.joints.length,
                vertices: hands?.[side]?.sources.reduce((sum, source) => sum + source.positions.length / 3, 0),
            })) };
    });
    expect(character.id).toBe('kenney_survivor_male_b');
    expect(character.body).toBeGreaterThan(0);
    for (const hand of character.hands) {
        expect(hand.meshes).toBeGreaterThan(0);
        expect(hand.textured).toBe(true);
        expect(hand.joints).toBe(3);
        expect(hand.vertices).toBeGreaterThan(100);
    }
    await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        s.tutorial.skip(); s.engine.input.setPointerLockEnabled(false);
        // Freeze simulation to capture reproducible contact keyframes while rendering stays active.
        s.isPaused = true;
        s.dayNight.timeOfDay = 0.45;
        s.camera.setLookAngles(0, 0);
        s.camera.update(s.engine.input, s.player.position, 0.75, 0, 0.08);
    });
    await page.addStyleTag({ content: '#pointer-lock-hint { display: none !important; }' });
    await page.screenshot({ path: '.cache/animation-review/idle.png' });
    for (const [id, time] of [['fist', 0.16], ['stone_axe', 0.24], ['spear', 0.28], ['bow', 0.8]]) {
        const pose = await page.evaluate(({ id, time }) => {
            const v = window.__GAME_ENGINE__.scenes.activeScene.firstPersonViewModel;
            v.cancel(); v.cancelActivity();
            if (id === 'bow') v.beginBowCharge(); else v.beginAttack(id);
            v.update(time, false);
            return v._getWeaponPose();
        }, { id, time });
        expect(Number.isFinite(pose.pitch)).toBe(true);
        await page.screenshot({ path: `.cache/animation-review/${id}-contact.png` });
        const skin = await page.evaluate(() => {
            const arms = window.__GAME_ENGINE__.scenes.activeScene.firstPersonViewModel.survivorArms;
            return Object.fromEntries(['right', 'left'].map(side => [side, {
                joints: arms[side].lastPose,
                positions: Array.from(arms[side].sources[0].deformedPositions),
            }]));
        });
        for (const side of ['right', 'left']) {
            expect(skin[side].positions.every(Number.isFinite)).toBe(true);
            // Shoulders stay fixed below the frame during the entire stroke.
            expect(skin[side].joints[0]).toEqual([side === 'right' ? 0.19 : -0.19, -0.30, 0.08]);
            expect(skin[side].joints[2][2]).toBeLessThan(0.02);
        }
        await writeFile(`.cache/animation-review/${id}-skin.json`, JSON.stringify(skin));
    }
    for (const kind of ['mine', 'salvage', 'fish', 'hook', 'build', 'craft', 'cook', 'repair', 'pickup', 'eat', 'drink', 'swim']) {
        const state = await page.evaluate(kind => {
            const v = window.__GAME_ENGINE__.scenes.activeScene.firstPersonViewModel;
            v.cancel(); v.cancelActivity(); v.setWeapon('spear');
            if (['mine', 'salvage', 'fish', 'hook', 'swim'].includes(kind)) {
                v.setActivity({ kind, weapon: kind === 'mine' ? 'iron_pickaxe' : undefined, phase: 'reeling' });
            } else v.playAction(kind);
            v.update(0.32, false);
            return { equipped: v.weaponId, visible: v.visualWeaponId, work: v._getWeaponPose().work };
        }, kind);
        expect(state.equipped).toBe('spear');
        expect(state.work).toBe(kind);
        if (kind === 'mine') expect(state.visible).toBe('iron_pickaxe');
        if (kind === 'fish') expect(state.visible).toBe('fishing_rod');
        await page.screenshot({ path: `.cache/animation-review/${kind}.png` });
    }
    // Inspect the full textured body in front of the camera without changing
    // Campaign's normal hidden-body behavior in the application.
    await page.evaluate(async () => {
        const { Mat4 } = await import('/src/math/Mat4.js');
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        s.firstPersonViewModel.cancel(); s.firstPersonViewModel.cancelActivity();
        s.firstPersonViewModel.setWeapon('fist');
        s.characterRenderer.draw = (shader, _matrix, mode) => {
            const matrix = Mat4.create();
            Mat4.translate(matrix, matrix, [s.camera.position[0], s.camera.position[1] - 1.6, s.camera.position[2] + 3]);
            Mat4.rotateY(matrix, matrix, Math.PI);
            shader.setUniform1f('uFirstPersonHeadCutoff', 1000000);
            s.characterRenderer.mesh.draw(shader, matrix, mode);
        };
    });
    await page.screenshot({ path: '.cache/animation-review/kenney-body.png' });
    expect(errors).toEqual([]);
});
