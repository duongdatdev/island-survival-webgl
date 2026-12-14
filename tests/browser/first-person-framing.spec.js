import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

test('head pitch reveals carried forearms while level carry leaves the view clear at both aspect ratios', async ({ page }) => {
    test.setTimeout(120000);
    const root = '.cache/framing-review', errors = [];
    await mkdir(`${root}/sweep`, { recursive: true });
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width: 960, height: 540 });
    await page.goto('/');
    await expect(page.locator('#main-menu')).toBeVisible({ timeout: 30000 });
    await page.locator('#menu-play-btn').click(); await page.locator('#world-create-btn').click();
    await page.locator('#world-name-input').fill('Hand framing review');
    await page.locator('#world-seed-input').fill('forest-motion-review');
    await page.locator('#world-form button[type=submit]').click(); await page.locator('#world-play-btn').click();
    await expect(page.locator('.campaign-toolbar')).toBeVisible({ timeout: 45000 });
    await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        s.tutorial.skip(); s.engine.input.setPointerLockEnabled(false); s.isPaused = true;
        s.firstPersonViewModel.reducedMotion = true;
        const label = document.createElement('div'); label.id = 'framing-review-label';
        label.style.cssText = 'position:fixed;top:65px;left:50%;transform:translateX(-50%);padding:6px 12px;background:#16251dd9;color:#fff;font:16px sans-serif;z-index:99999';
        document.body.append(label);
    });
    await page.addStyleTag({ content: '#pointer-lock-hint {display:none!important;}' });
    const report = [];
    const capture = async (pitch, action = 'carry') => page.evaluate(({ pitch, action }) => {
        const e = window.__GAME_ENGINE__, s = e.scenes.activeScene, v = s.firstPersonViewModel;
        v.cancel(); v.cancelActivity(); v.setWeapon('stone_axe');
        if (action === 'attack') { v.beginAttack('stone_axe'); v.update(0.24, false); }
        if (action === 'bow') { v.beginBowCharge(); v.update(0.9, false); }
        if (action === 'drink') { v.setWeapon('fist'); v.playAction('drink'); v.update(0.6, false); }
        s.camera.setLookAngles(0, pitch * Math.PI / 180);
        s.camera.update(e.input, s.player.position, 0.75, 0, 0.08);
        document.getElementById('framing-review-label').textContent = `${action} | ${pitch < 0 ? 'Cúi' : pitch > 0 ? 'Ngẩng' : 'Nhìn thẳng'} ${Math.abs(pitch).toFixed(0)}°`;
        e._render();
        const m = v._viewFraming, p = v._viewProjection;
        const project = a => {
            const b = [0, 1, 2].map(row => m[row] * a[0] + m[4 + row] * a[1] + m[8 + row] * a[2] + m[12 + row]);
            return [0.5 + b[0] * p[0] / -b[2] * 0.5, 0.5 - b[1] * p[5] / -b[2] * 0.5, -b[2]];
        };
        const arms = {};
        for (const side of ['right', 'left']) {
            const arm = v.survivorArms[side], points = [];
            for (const source of arm.sources) for (let i = 0; i < source.deformedPositions.length; i += 3) {
                if (source.weights[i / 3 * 2] + source.weights[i / 3 * 2 + 1] < 0.1)
                    points.push(project(Array.from(source.deformedPositions.slice(i, i + 3))));
            }
            const bounds = [0, 1].map(axis => [Math.min(...points.map(a => a[axis])), Math.max(...points.map(a => a[axis]))]);
            arms[side] = { bounds, width: bounds[0][1] - bounds[0][0],
                visibleHeight: Math.max(0, Math.min(1, bounds[1][1]) - Math.max(0, bounds[1][0])),
                nearDepth: Math.min(...points.map(a => a[2])),
                bones: arm.lastPose.map(a => a.slice()), grip: project(arm.lastGrip) };
        }
        const socket = v.lastToolSocket ? project(v.lastToolSocket) : null;
        return { pitch, action, arms, socket, actualPitch: s.camera.pitch, matrix: Array.from(m) };
    }, { pitch, action });
    for (const height of [540, 600]) {
        await page.setViewportSize({ width: 960, height });
        const samples = {};
        for (const [name, pitch] of [['up', 35], ['level', 0], ['down', -45], ['down-max', -60]]) {
            samples[name] = await capture(pitch);
            report.push({ height, name, ...samples[name] });
            await page.screenshot({ path: `${root}/${height}-${name}.png` });
            expect(samples[name].actualPitch).toBeCloseTo(pitch * Math.PI / 180);
            for (const arm of Object.values(samples[name].arms)) expect(arm.nearDepth).toBeGreaterThan(0.025);
        }
        expect(samples.down.arms.right.visibleHeight).toBeGreaterThan(samples.level.arms.right.visibleHeight + 0.025);
        expect(samples.level.arms.right.visibleHeight).toBeLessThan(0.06);
        expect(samples.up.arms.right.visibleHeight).toBeLessThanOrEqual(samples.level.arms.right.visibleHeight);
        expect(samples.down.arms.right.width).toBeLessThan(0.10);
        expect(samples.down.arms.right.bones).toEqual(samples.level.arms.right.bones);
        for (const pitch of [-45, 0, 55]) for (const action of ['attack', 'bow', 'drink']) {
            const sample = await capture(pitch, action); report.push({ height, ...sample });
            for (const arm of Object.values(sample.arms)) {
                expect(arm.nearDepth).toBeGreaterThan(0.025);
                if (arm.visibleHeight > 0 && arm.bounds[0][1] > 0 && arm.bounds[0][0] < 1)
                    expect(arm.width).toBeLessThan(0.20);
            }
            expect(sample.arms.right.grip[1]).toBeLessThan(1);
            if (sample.socket) expect(Math.hypot(...sample.socket.map((v, i) => v - sample.arms[action === 'bow' ? 'left' : 'right'].grip[i]))).toBeLessThan(1e-5);
            await page.screenshot({ path: `${root}/${height}-${action}-${pitch}.png` });
        }
    }
    await page.setViewportSize({ width: 960, height: 540 });
    // A complete head movement, with holds at each comparison angle.
    const keys = [[0, 0], [15, 0], [40, -45], [60, -45], [90, 35], [105, 35], [130, 0]];
    for (let frame = 0; frame <= 130; frame++) {
        const end = keys.findIndex(key => key[0] >= frame);
        let pitch = keys[end][1];
        if (end > 0) {
            const a = keys[end - 1], b = keys[end], t = (frame - a[0]) / (b[0] - a[0]), ease = t * t * (3 - 2 * t);
            pitch = a[1] + (b[1] - a[1]) * ease;
        }
        await capture(pitch);
        await page.screenshot({ path: `${root}/sweep/${String(frame).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 85 });
    }
    await writeFile(`${root}/report.json`, JSON.stringify({ samples: report, errors }, null, 2));
    expect(errors).toEqual([]);
});
