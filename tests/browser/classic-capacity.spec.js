import { test, expect } from '@playwright/test';

test('invalid saved settings recover before the menu and renderer initialize', async ({ page }) => {
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('island_survival_settings_v1', JSON.stringify({
        renderScale: 'broken', pixelRatioLimit: null, musicVolume: 90, muted: 'false',
        keyBindings: { moveForward: null, interact: 42, inventory: ['KeyC', null] },
    })));
    await page.goto('/');
    await expect(page.locator('#main-menu')).toBeVisible({ timeout: 30000 });
    const state = await page.evaluate(() => {
        const e = window.__GAME_ENGINE__;
        return { width: e.canvas.width, height: e.canvas.height, scale: e.settings.get('renderScale'),
            music: e.settings.get('musicVolume'), interact: e.settings.get('keyBindings').interact };
    });
    expect(state.width).toBeGreaterThan(0); expect(state.height).toBeGreaterThan(0);
    expect(state.scale).toBe(1); expect(state.music).toBe(1); expect(state.interact).toEqual(['KeyE']);
    expect(errors).toEqual([]);
});

test('Classic full-bag cooking, water and chest actions conserve rewards; a dropped catch survives reload and uses the rebound pickup key', async ({ page }) => {
    test.setTimeout(120000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto('/'); await page.locator('#menu-play-btn').click();
    await page.locator('#world-create-btn').click(); await page.locator('#world-mode-input').selectOption('classic');
    await page.locator('#world-name-input').fill('Classic reward audit');
    await page.locator('#world-seed-input').fill('classic-reward-audit');
    await page.locator('#world-form button[type=submit]').click(); await page.locator('#world-play-btn').click();
    await expect(page.locator('#hotbar-hud')).toBeVisible({ timeout: 60000 });
    await page.waitForFunction(() => window.__GAME_ENGINE__?.scenes.activeScene?.inventoryController?._initialized);
    await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        s.tutorial.skip(); s.engine.input.setPointerLockEnabled(false);
        s.resourceManager.delete();
        const slots = Array.from({ length: 28 }, () => ({ id: 'wood', count: 99 }));
        slots[0] = { id: 'raw_fish', count: 2 }; s.inventory.restore(slots);
        s.campfire.isBuilt = true;
        s.campfire.position.set([s.player.position[0], s.terrain.getHeight(s.player.position[0], s.player.position[2]), s.player.position[2]]);
        s.campfire.updateModelMatrix();
    });
    await expect(page.locator('#pickup-hint')).toContainText('Nấu thức ăn');
    await page.keyboard.press('e');
    await expect(page.locator('.toast-item').last()).toContainText('không đủ chỗ nhận thức ăn');
    expect(await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        return [s.inventory.getCount('raw_fish'), s.inventory.getCount('cooked_meal'), s.stats.mealsCooked];
    })).toEqual([2, 0, 0]);
    await page.evaluate(() => { const i = window.__GAME_ENGINE__.scenes.activeScene.inventory; const slots = i.snapshot(); slots[0].count = 1; i.restore(slots); });
    await page.keyboard.press('e');
    await expect.poll(() => page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.stats.mealsCooked)).toBe(1);
    expect(await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.inventory.getCount('cooked_meal'))).toBe(1);
    await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        s.campfire.isBuilt = false; s.waterCollector.isBuilt = true; s.waterCollector.waterStored = 2;
        s.waterCollector.position.set(s.player.position); s.waterCollector.updateModelMatrix();
        s.inventory.restore(Array.from({ length: 28 }, () => ({ id: 'wood', count: 99 })));
    });
    await page.keyboard.press('e');
    await expect(page.locator('.toast-item').last()).toContainText('Nước vẫn được giữ');
    expect(await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.waterCollector.waterStored)).toBe(2);
    await page.evaluate(() => { const i = window.__GAME_ENGINE__.scenes.activeScene.inventory; const slots = i.snapshot(); slots[0] = { id: 'fresh_water', count: 9 }; i.restore(slots); });
    await page.keyboard.press('e');
    await expect.poll(() => page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.inventory.getCount('fresh_water'))).toBe(10);
    expect(await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.waterCollector.waterStored)).toBe(1);
    await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        s.waterCollector.isBuilt = false;
        const slots = Array.from({ length: 28 }, () => ({ id: 'wood', count: 99 })); slots[0].count = 90; s.inventory.restore(slots);
        const chest = s.resourceManager.spawnResource(s.gl, 'treasure_chest', s.player.position[0], s.player.position[2], s.terrain, { allowWater: true });
        chest.rewardType = 'sail';
    });
    await expect(page.locator('#pickup-hint')).toContainText('Mở Rương'); await page.keyboard.press('e');
    await expect(page.locator('.toast-item').last()).toContainText('toàn bộ phần thưởng');
    expect(await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        return [s.stats.chestsOpened, s.inventory.getCount('wood'), s.unlockedBlueprints.has('sail_raft_blueprint')];
    })).toEqual([0, 2763, false]);
    await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.inventory.restore(Array(28).fill(null)));
    await page.keyboard.press('e');
    await expect.poll(() => page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.stats.chestsOpened)).toBe(1);
    expect(await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        return [s.inventory.getCount('wood'), s.inventory.getCount('rope'), s.unlockedBlueprints.has('sail_raft_blueprint')];
    })).toEqual([5, 5, true]);
    await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        s.inventory.restore(Array.from({ length: 28 }, () => ({ id: 'wood', count: 99 })));
        s.isFishing = true; s.fishingTimer = 0.01;
    });
    await expect.poll(() => page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.stats.fishCaught)).toBe(1);
    expect(await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.resourceManager.worldResources.filter(r => r.resourceId === 'raw_fish' && !r.isCollected).length)).toBe(1);
    expect(await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.saveController.save(false))).toBe(true);
    await page.reload(); await expect(page.locator('#main-menu')).toBeVisible({ timeout: 30000 });
    await page.locator('#menu-play-btn').click(); await page.locator('#world-play-btn').click();
    await expect(page.locator('#hotbar-hud')).toBeVisible({ timeout: 60000 });
    await page.waitForFunction(() => window.__GAME_ENGINE__?.scenes.activeSceneName === 'Game'
        && window.__GAME_ENGINE__.scenes.activeScene?.inventoryController?._initialized);
    expect(await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.resourceManager.worldResources.filter(r => r.resourceId === 'raw_fish' && !r.isCollected).length)).toBe(1);
    await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene;
        s.engine.input.setPointerLockEnabled(false);
        const bindings = structuredClone(s.engine.settings.get('keyBindings')); bindings.interact = ['KeyF']; s.engine.settings.set('keyBindings', bindings);
        const slots = s.inventory.snapshot(); slots[0] = null; s.inventory.restore(slots);
    });
    await expect(page.locator('#pickup-hint')).toContainText('F');
    await page.keyboard.press('e'); await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.inventory.getCount('raw_fish'))).toBe(0);
    await page.keyboard.press('f');
    await expect.poll(() => page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.inventory.getCount('raw_fish'))).toBe(1);
    expect(await page.evaluate(() => window.__GAME_ENGINE__.scenes.activeScene.stats.fishCaught)).toBe(1);
    // Dispose an actual active GameScene while its input/audio dependencies are still needed.
    expect(await page.evaluate(() => {
        const e = window.__GAME_ENGINE__; e.destroy(); e.destroy();
        return { scenes: e.scenes, input: e.input, audio: e.audio };
    })).toEqual({ scenes: null, input: null, audio: null });
    expect(errors).toEqual([]);
});
