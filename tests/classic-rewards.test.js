import test from 'node:test';
import assert from 'node:assert/strict';
import { GameScene } from '../src/scenes/GameScene.js';
import { InteractionController } from '../src/systems/InteractionController.js';
import { Inventory } from '../src/systems/InventoryV2.js';

function fixture() {
    const scene = Object.assign(Object.create(GameScene.prototype), {
        inventory: new Inventory(),
        stats: { mealsCooked: 0, chestsOpened: 0, fishCaught: 0 },
        unlockedBlueprints: new Set(),
        player: { position: [1, 1, 2], rotation: [0, 0, 0] },
        campfire: { position: [0, 0, 0], isPlayerNear: () => true, isPlayerInWarmthRange: () => true, fireIntensityMultiplier: 1 },
        waterCollector: { waterStored: 2, maxWater: 3, isPlayerNear: () => true,
            collectWater() { if (!this.waterStored) return false; this.waterStored--; return true; } },
        engine: { input: { isKeyPressed: () => true, consumeAction() {} },
            audio: { playCraft() {}, playDrink() {}, playPickup() {} } },
        particleSystem: { emit() {} },
        inventoryController: { renderCraftingPanel() {} },
        terrain: { getHeight: () => -2 }, gl: null,
        isFishing: true,
    });
    const messages = [], drops = [];
    scene._showNotification = message => messages.push(message);
    scene.resourceManager = { spawnResource: (...args) => { drops.push(args); return {}; } };
    return { scene, messages, drops, controller: new InteractionController(scene) };
}

function fill(inventory) {
    inventory.restore(Array.from({ length: 28 }, () => ({ id: 'wood', count: 99 })));
}

test('Classic cooking preserves raw food and stats when a full bag cannot accept the meal', () => {
    const { scene, controller, messages } = fixture();
    fill(scene.inventory); scene.inventory.slots[0] = { id: 'raw_fish', count: 2 };
    const before = scene.inventory.snapshot();
    controller._updateCampfire('E');
    assert.deepEqual(scene.inventory.snapshot(), before);
    assert.equal(scene.stats.mealsCooked, 0);
    assert.match(messages.at(-1), /Túi/);
});

test('Classic cooking can reuse the last raw-food slot without exposing a partial inventory', () => {
    const { scene, controller } = fixture();
    fill(scene.inventory); scene.inventory.slots[0] = { id: 'raw_fish', count: 1 };
    const changes = []; scene.inventory.onChange = () => changes.push(scene.inventory.snapshot());
    controller._updateCampfire('E');
    assert.equal(scene.inventory.getCount('raw_fish'), 0);
    assert.equal(scene.inventory.getCount('cooked_meal'), 1);
    assert.equal(scene.stats.mealsCooked, 1);
    assert.equal(changes.length, 1);
});

test('Classic water collection preserves the reservoir on rejection and accepts a partial stack in a full bag', () => {
    const { scene, controller, messages } = fixture();
    fill(scene.inventory);
    controller._updateWaterCollector('E');
    assert.equal(scene.waterCollector.waterStored, 2);
    assert.equal(scene.inventory.getCount('fresh_water'), 0);
    assert.match(messages.at(-1), /Túi/);
    scene.inventory.slots[0] = { id: 'fresh_water', count: 9 };
    controller._updateWaterCollector('E');
    assert.equal(scene.waterCollector.waterStored, 1);
    assert.equal(scene.inventory.getCount('fresh_water'), 10);
});

for (const rewardType of ['fishing', 'sail', 'motor', 'materials']) {
    test(`Classic ${rewardType} chest keeps its complete reward until it fits and grants it only once`, () => {
        const { scene } = fixture();
        fill(scene.inventory);
        // The sail reward's wood can fit, but its rope cannot: even that wood must roll back.
        if (rewardType === 'sail') scene.inventory.slots[0].count = 90;
        const chest = { rewardType, position: [1, 0, 1], isCollected: false, collect() { this.isCollected = true; } };
        const before = scene.inventory.snapshot();
        assert.equal(scene._openTreasureChest(chest), false);
        assert.deepEqual(scene.inventory.snapshot(), before);
        assert.equal(chest.isCollected, false);
        assert.equal(scene.stats.chestsOpened, 0);
        assert.equal(scene.unlockedBlueprints.size, 0);
        scene.inventory.restore(Array(28).fill(null));
        assert.equal(scene._openTreasureChest(chest), true);
        assert.equal(chest.isCollected, true);
        assert.equal(scene.stats.chestsOpened, 1);
        const granted = scene.inventory.snapshot();
        assert.equal(scene._openTreasureChest(chest), false);
        assert.deepEqual(scene.inventory.snapshot(), granted);
        assert.equal(scene.stats.chestsOpened, 1);
    });
}

test('Classic fishing drops a full-bag catch as a recoverable world resource exactly once', () => {
    const { scene, drops, messages } = fixture();
    fill(scene.inventory);
    scene._finishFishing(); scene._finishFishing();
    assert.equal(scene.isFishing, false);
    assert.equal(scene.stats.fishCaught, 1);
    assert.equal(drops.length, 1);
    assert.equal(drops[0][1], 'raw_fish');
    assert.deepEqual(drops[0].at(-1), { allowWater: true });
    assert.match(messages.at(-1), /Túi/);
});

test('Classic fishing inserts a catch into an existing stack without spawning a duplicate', () => {
    const { scene, drops } = fixture();
    fill(scene.inventory); scene.inventory.slots[0] = { id: 'raw_fish', count: 9 };
    scene._finishFishing();
    assert.equal(scene.inventory.getCount('raw_fish'), 10);
    assert.equal(drops.length, 0);
    assert.equal(scene.stats.fishCaught, 1);
});
