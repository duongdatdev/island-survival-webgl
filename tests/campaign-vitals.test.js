import test from 'node:test';
import assert from 'node:assert/strict';
import { VitalsSystem } from '../src/systems/VitalsSystem.js';
import { ExposureSystem } from '../src/systems/ExposureSystem.js';
import { configureCampaignSurvival } from '../src/systems/CampaignSurvival.js';
import { CAMPAIGN_BALANCE, CAMPAIGN_DIFFICULTY } from '../src/gameplay/CampaignDatabase.js';
import { CAMPAIGN_EXPOSURE_BALANCE } from '../src/gameplay/BalanceConfig.js';
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
function fixture(mode = 'standard') {
    const vitals = new VitalsSystem(), exposure = new ExposureSystem();
    configureCampaignSurvival(vitals, exposure, CAMPAIGN_DIFFICULTY[mode]);
    return { vitals, exposure };
}

test('Campaign rates preserve saved levels and configuring twice cannot compound difficulty', () => {
    const { vitals, exposure } = fixture('harsh');
    vitals.health = 43; vitals.hunger = 52; vitals.thirst = 61; exposure.warmth = 72;
    configureCampaignSurvival(vitals, exposure, CAMPAIGN_DIFFICULTY.harsh);
    close(vitals.healthDrainRate, 0.49);
    assert.equal(vitals.health, 43); assert.equal(vitals.hunger, 52); assert.equal(vitals.thirst, 61);
    assert.equal(exposure.warmth, 72);
});

test('a ten minute walking expedition retains a return reserve at every difficulty', () => {
    for (const [mode, multiplier] of [['relaxed', 0.6], ['standard', 1], ['harsh', 1.4]]) {
        const { vitals } = fixture(mode);
        vitals.update(600, false);
        close(vitals.hunger, 100 - 100 / 3 * multiplier);
        close(vitals.thirst, 100 - 50 * multiplier);
        assert.equal(vitals.health, 100);
        assert.ok(vitals.thirst >= 30);
    }
});

test('sprint covers sixty meters, takes longer to recover and charges extra food and water', () => {
    const { vitals } = fixture();
    vitals.update(12.5, true);
    assert.equal(vitals.stamina, 0); assert.equal(vitals.canSprint(), false);
    close(vitals.hunger, 100 - CAMPAIGN_BALANCE.hungerDrainPerSecond * 12.5 * 1.15);
    close(vitals.thirst, 100 - CAMPAIGN_BALANCE.thirstDrainPerSecond * 12.5 * 1.25);
    vitals.update(1.7, false); assert.equal(vitals.canSprint(), false);
    vitals.update(0.1, false); assert.equal(vitals.canSprint(), true);
    vitals.update(100 / 14 - 1.8, false); close(vitals.stamina, 100);
});

test('sprint depletion only charges the time actually spent sprinting and damage has no double penalty', () => {
    const { vitals: a } = fixture(), { vitals: b } = fixture();
    a.hunger = b.hunger = 0.1; a.thirst = b.thirst = 0.1;
    a.stamina = b.stamina = 16;
    a.update(5, true);
    b.update(2, true); b.update(3, false);
    close(a.hunger, b.hunger); close(a.thirst, b.thirst); close(a.health, b.health);
    const { vitals } = fixture(); vitals.hunger = vitals.thirst = 0;
    vitals.update(120, false); close(vitals.health, 58);
});

test('a ten minute sprint and recovery journey still leaves food and water in reserve', () => {
    const { vitals } = fixture();
    for (let frame = 0; frame < 6000; frame++) vitals.update(0.1, vitals.canSprint());
    assert.ok(vitals.hunger > 63 && vitals.hunger < 64);
    assert.ok(vitals.thirst > 41 && vitals.thirst < 43);
    assert.equal(vitals.health, 100);
});

test('a full-health return from 530 m away remains survivable after thirst runs out', () => {
    const { vitals } = fixture(); vitals.thirst = 0;
    vitals.update(530 / (3.2 * 0.85), false);
    assert.ok(vitals.health > 30);
    vitals.drink(50); const rescuedHealth = vitals.health;
    vitals.update(60, false); close(vitals.health, rescuedHealth);
});

test('one equipped dive stays warm enough, extended immersion still requires warming up', () => {
    const { exposure } = fixture();
    const dive = exposure.update(CAMPAIGN_BALANCE.equippedOxygenSeconds, { inWater: true, isNight: true });
    assert.equal(dive.state, 'normal'); assert.equal(dive.damage, 0);
    const extended = exposure.update(240, { inWater: true, isNight: true });
    assert.equal(extended.state, 'freezing'); assert.ok(extended.damage > 0);
    const warmed = exposure.update(45, { sheltered: true, nearCampfire: true, fireIntensityMultiplier: 1 });
    assert.equal(warmed.state, 'normal'); assert.equal(exposure.wetness, 0);
});

test('night rain gives enough time to walk a 530 m return before cold begins', () => {
    const exposure = new ExposureSystem({}, CAMPAIGN_EXPOSURE_BALANCE);
    const result = exposure.update(530 / 3.2, { isNight: true, rainFactor: 1 });
    assert.equal(result.state, 'normal'); assert.equal(result.damage, 0);
    const prolonged = exposure.update(240, { isNight: true, rainFactor: 1 });
    assert.equal(prolonged.state, 'freezing'); assert.ok(prolonged.damage > 0);
});
