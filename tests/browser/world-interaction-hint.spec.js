import { test, expect } from '@playwright/test';

test('interaction labels follow workbenches and pickups through camera motion and viewport changes', async ({ page }) => {
    test.setTimeout(150000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('#main-menu')).toBeVisible({ timeout: 30000 });
    await page.locator('#menu-play-btn').click();
    await page.locator('#world-create-btn').click();
    await page.locator('#world-name-input').fill('World interaction labels');
    await page.locator('#world-seed-input').fill('field-expedition');
    await page.locator('#world-form button[type="submit"]').click();
    await page.locator('#world-play-btn').click();
    await expect(page.locator('.campaign-toolbar')).toBeVisible({ timeout: 45000 });
    await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        const p = s.campaign.landmarks.surveyStations.pressure.position;
        s.tutorial.skip(); s.engine.input.setPointerLockEnabled(false);
        s.dayNight.timeOfDay = 0.45; s.campaign.respawnProtection = 1000;
        s.player.position.set([p[0], s.terrain.getHeight(p[0], p[2] + 2.2) + 0.9, p[2] + 2.2]);
        s.player.velocity.fill(0); s.camera.setLookAngles(Math.PI, -0.2);
    });
    const hint = page.locator('#campaign-action-hint');
    await expect(hint).toContainText('E · Bàn hiệu chỉnh áp suất');
    await expect(hint).toBeVisible();
    await expect(hint).toHaveClass('world-hint');
    await expect(hint.locator('kbd')).toHaveText('E');
    await expect(hint.locator('.world-hint-title')).toHaveText('Bàn hiệu chỉnh áp suất');
    await expect(hint.locator('.world-hint-detail')).toContainText('hiệu chỉnh');
    const centered = await hint.boundingBox();
    expect(Math.abs(centered.x + centered.width / 2 - 640)).toBeLessThan(20);
    expect(centered.y + centered.height).toBeLessThan(480);
    await page.screenshot({ path: '.cache/world-interaction-hint/workbench.png', style: '.pointer-lock-hint { visibility: hidden !important; }' });

    await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.camera.setLookAngles(Math.PI + 0.25, -0.2));
    await expect.poll(async () => {
        const box = await hint.boundingBox();
        return box && Math.abs(box.x - centered.x);
    }).toBeGreaterThan(50);
    await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.camera.setLookAngles(0, -0.2));
    await expect(hint).toBeHidden();
    await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.camera.setLookAngles(Math.PI, -0.2));
    await expect(hint).toBeVisible();

    for (const [width, height] of [[375, 812], [844, 390], [1280, 800]]) {
        await page.setViewportSize({ width, height });
        await expect(hint).toBeVisible();
        await expect.poll(async () => {
            const box = await hint.boundingBox();
            return !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;
        }).toBe(true);
        await page.screenshot({ path: `.cache/world-interaction-hint/workbench-${width}x${height}.png`, style: '.pointer-lock-hint { visibility: hidden !important; }' });
    }
    await page.evaluate(() => window.__GAME_ENGINE__.input.setBinding('interact', 'KeyF'));
    await expect(hint.locator('kbd')).toHaveText('F');
    await page.keyboard.press('f');
    await expect(page.locator('#campaign-panel-title')).toHaveText('Bàn hiệu chỉnh áp suất');
    await expect(hint).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.locator('#campaign-panel')).toBeHidden();

    await page.evaluate(async () => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        const { WorldResource } = await import('/src/entities/WorldResource.js');
        const { getResourceDef } = await import('/src/systems/ResourceDatabase.js');
        const p = s.world.spawnPosition;
        s.player.position.set([p[0], p[1] + 0.9, p[2]]); s.player.velocity.fill(0);
        s.camera.setLookAngles(0, -0.6);
        const def = getResourceDef('wood');
        const resource = new WorldResource(s.gl, def, [p[0], p[1] + 0.25, p[2] + 1.2], s.engine.assets.getModel(def.modelId));
        s.resourceManager.worldResources.push(resource);
        s.campaign.ui.testPickup = resource;
    });
    await expect(hint).toContainText('F · Nhặt Gỗ');
    await expect(hint).toBeVisible();
    await expect(hint).toHaveClass('world-hint');
    await page.screenshot({ path: '.cache/world-interaction-hint/pickup.png', style: '.pointer-lock-hint { visibility: hidden !important; }' });
    await page.keyboard.press('f');
    await expect.poll(() => page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.campaign.ui.testPickup.isCollected)).toBe(true);
    expect(errors).toEqual([]);
});
