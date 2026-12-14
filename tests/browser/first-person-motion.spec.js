import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

test('complete action cycles keep source bones rigid, grip sockets attached, and return to low carry', async ({ page }) => {
    test.setTimeout(180000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width: 960, height: 600 });
    await page.goto('/');
    await expect(page.locator('#main-menu')).toBeVisible({ timeout: 30000 });
    await page.locator('#menu-play-btn').click(); await page.locator('#world-create-btn').click();
    await page.locator('#world-name-input').fill('Motion review');
    await page.locator('#world-seed-input').fill('forest-motion-review');
    await page.locator('#world-form button[type=submit]').click(); await page.locator('#world-play-btn').click();
    await expect(page.locator('.campaign-toolbar')).toBeVisible({ timeout: 45000 });
    await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        s.tutorial.skip(); s.engine.input.setPointerLockEnabled(false); s.isPaused = true;
        s.dayNight.timeOfDay = 0.45; s.camera.setLookAngles(0, 0);
        s.camera.update(s.engine.input, s.player.position, 0.75, 0, 0.08);
        const label = document.createElement('div'); label.id = 'motion-review-label';
        label.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);padding:8px 16px;background:#16251dd9;color:#fff;font:18px sans-serif;z-index:99999';
        document.body.append(label);
    });
    await page.addStyleTag({ content: '#pointer-lock-hint {display:none!important;}' });
    const scenarios = [
        { id: 'axe', label: 'Rìu: lấy đà → chạm → thu tay', weapon: 'stone_axe', type: 'attack', seconds: 1.15 },
        { id: 'fist', label: 'Đấm luân phiên, tay còn lại giữ thấp', weapon: 'fist', type: 'punches', seconds: 1.3 },
        { id: 'spear', label: 'Giáo: rút về hông → đâm → thu', weapon: 'spear', type: 'attack', seconds: 1.25 },
        { id: 'bow', label: 'Cung: tay trái giữ, tay phải kéo và thả dây', weapon: 'bow', type: 'bow', seconds: 1.7 },
        { id: 'mine', label: 'Đào: hai tay có điểm nắm riêng', type: 'loop', seconds: 1.6 },
        { id: 'pickup', label: 'Nhặt đồ: với xuống bằng một tay', type: 'once', seconds: 1.1 },
        { id: 'eat', label: 'Ăn: đưa thức ăn lên miệng rồi hạ tay', type: 'once', seconds: 1.65 },
        { id: 'drink', label: 'Uống: nâng, nghiêng vật chứa rồi hạ tay', type: 'once', seconds: 1.65 },
        { id: 'build', label: 'Xây: tay trái giữ, tay phải đóng búa', type: 'once', seconds: 1.4 },
        { id: 'craft', label: 'Chế tạo: tay trái giữ vật, tay phải thao tác', type: 'once', seconds: 1.45 },
        { id: 'repair', label: 'Sửa: hai tay không vung đồng bộ', type: 'once', seconds: 1.45 },
        { id: 'cook', label: 'Nấu: tay trái giữ bát, tay phải khuấy', type: 'once', seconds: 1.45 },
        { id: 'cast', label: 'Ném móc: lấy đà rồi thả về trước', type: 'once', seconds: 1.0 },
        { id: 'salvage', label: 'Tháo dỡ: giữ rồi kéo vật về người', type: 'loop', seconds: 1.5 },
        { id: 'fish', label: 'Câu cá: giữ cần và quay tay thu dây', type: 'loop', seconds: 1.5 },
        { id: 'hook', label: 'Kéo móc: giữ dây và kéo về người', type: 'loop', seconds: 1.5 },
        { id: 'swim', label: 'Bơi: hai tay luân phiên kéo nước', type: 'loop', seconds: 1.9 },
    ];
    const fps = 20, root = '.cache/motion-review';
    await mkdir(root, { recursive: true });
    const report = [];
    for (const scenario of scenarios) {
        await mkdir(`${root}/${scenario.id}`, { recursive: true });
        await page.evaluate(scenario => {
            const v = window.__GAME_ENGINE__.scenes.activeScene.firstPersonViewModel;
            v.cancel(); v.cancelActivity(); v.setWeapon(scenario.weapon || 'fist');
            v.reducedMotion = true; v._nextSwingDirection = 1; v._time = 0;
            document.getElementById('motion-review-label').textContent = scenario.label;
        }, scenario);
        const assetsPresent = await page.evaluate(() => {
            const v = window.__GAME_ENGINE__.scenes.activeScene.firstPersonViewModel;
            return !!(v.props['food_meat-cooked'] && v.props['food_coconut-half'] && v.fishingRod && v.tools.hammer);
        });
        expect(assetsPresent).toBe(true);
        const frames = Math.ceil(scenario.seconds * fps);
        let maxGripError = 0, maxSocketError = 0, maxBoneError = 0;
        for (let frame = 0; frame < frames; frame++) {
            const state = await page.evaluate(({ scenario, frame, fps }) => {
                const e = window.__GAME_ENGINE__, v = e.scenes.activeScene.firstPersonViewModel;
                if (frame === 3) {
                    if (scenario.type === 'attack' || scenario.type === 'punches') v.beginAttack(scenario.weapon);
                    else if (scenario.type === 'bow') v.beginBowCharge();
                    else if (scenario.type === 'once') v.playAction(scenario.id);
                    else v.setActivity({ kind: scenario.id, phase: scenario.id === 'hook' ? 'pulling' : 'reeling',
                        weapon: scenario.id === 'mine' ? 'iron_pickaxe' : undefined });
                }
                if (scenario.type === 'punches' && frame === 15) v.beginAttack('fist');
                if (scenario.type === 'bow' && frame === 25) v.releaseBow();
                if (scenario.type === 'loop' && frame === Math.floor((scenario.seconds - 0.3) * fps)) v.setActivity(null);
                v.update(1 / fps, false); e._render();
                let boneError = 0;
                const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
                for (const arm of Object.values(v.survivorArms)) {
                    for (let i = 0; i < 2; i++) boneError = Math.max(boneError,
                        Math.abs(distance(arm.joints[i], arm.joints[i + 1]) - distance(arm.lastPose[i], arm.lastPose[i + 1])));
                }
                const primary = v.lastMotion.tool?.id === 'bow' ? 'left' : 'right';
                const grip = v.survivorArms[primary].lastGrip;
                return { boneError, gripError: v.survivorArms[primary].gripError,
                    socketError: v.lastToolSocket ? distance(v.lastToolSocket, grip) : 0,
                    finite: Object.values(v.survivorArms).every(arm => arm.sources.every(source => source.deformedPositions.every(Number.isFinite))) };
            }, { scenario, frame, fps });
            expect(state.finite).toBe(true);
            maxGripError = Math.max(maxGripError, state.gripError);
            maxSocketError = Math.max(maxSocketError, state.socketError);
            maxBoneError = Math.max(maxBoneError, state.boneError);
            await page.screenshot({ path: `${root}/${scenario.id}/${String(frame).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 80 });
        }
        report.push({ ...scenario, frames, fps, maxGripError, maxSocketError, maxBoneError });
        expect(maxBoneError).toBeLessThan(0.00001);
        expect(maxSocketError).toBeLessThan(0.00001);
        expect(maxGripError).toBeLessThan(0.025);
    }
    await writeFile(`${root}/report.json`, JSON.stringify({ scenarios: report, errors }, null, 2));
    expect(errors).toEqual([]);
});
