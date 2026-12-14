import { test, expect } from '@playwright/test';

test('Campaign installs travel-sized vital rates and keeps saved bar levels on reload', async ({ page }) => {
    test.setTimeout(150000);
    await page.goto('/'); await expect(page.locator('#main-menu')).toBeVisible({ timeout: 30000 });
    await page.locator('#menu-play-btn').click(); await page.locator('#world-create-btn').click();
    await page.locator('#world-name-input').fill('Vital balance'); await page.locator('#world-seed-input').fill('vital-balance');
    await page.locator('#world-form button[type="submit"]').click(); await page.locator('#world-play-btn').click();
    await expect(page.locator('.campaign-toolbar')).toBeVisible({ timeout: 45000 });
    const installed = await page.evaluate(async () => {
        const s = window.__GAME_ENGINE__.scenes.activeScene, v = s.vitals;
        s.tutorial.skip(); s.isPaused = true;
        v._setVital('health', 73); v._setVital('hunger', 64); v._setVital('thirst', 57);
        return { saved: await s.saveController.save(false), hungerRate: v.hungerDrainRate, thirstRate: v.thirstDrainRate,
            sprintDrain: v.staminaDrainRate, sprintRegen: v.staminaRegenRate, sprintThirst: v.sprintThirstMultiplier,
            healthDrain: v.healthDrainRate, rainCooling: s.exposure.balance.warmth.rainLossPerSecond };
    });
    expect(installed.saved).toBe(true);
    expect(installed.hungerRate).toBeCloseTo(100 / 1800, 8);
    expect(installed.thirstRate).toBeCloseTo(100 / 1200, 8);
    expect(installed.sprintDrain).toBe(8); expect(installed.sprintRegen).toBe(14);
    expect(installed.sprintThirst).toBe(1.25); expect(installed.healthDrain).toBe(.35);
    expect(installed.rainCooling).toBe(.08);
    await page.reload(); await expect(page.locator('#main-menu')).toBeVisible({ timeout: 30000 });
    await page.locator('#menu-play-btn').click(); await page.locator('#world-play-btn').click();
    await expect(page.locator('.campaign-toolbar')).toBeVisible({ timeout: 45000 });
    const restored = await page.evaluate(() => {
        const s = window.__GAME_ENGINE__.scenes.activeScene; s.isPaused = true;
        return { ...s.vitals.getAll(), rate: s.vitals.thirstDrainRate, sprintDrain: s.vitals.staminaDrainRate,
            rainCooling: s.exposure.balance.warmth.rainLossPerSecond };
    });
    expect(restored.health).toBe(73);
    expect(restored.hunger).toBeGreaterThan(63.5); expect(restored.hunger).toBeLessThanOrEqual(64);
    expect(restored.thirst).toBeGreaterThan(56.5); expect(restored.thirst).toBeLessThanOrEqual(57);
    expect(restored.rate).toBeCloseTo(100 / 1200, 8);
    expect(restored.sprintDrain).toBe(8); expect(restored.rainCooling).toBe(.08);
});
