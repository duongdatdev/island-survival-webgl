import test from 'node:test';
import assert from 'node:assert/strict';
import { StructureRegistry } from '../src/systems/StructureRegistry.js';
import { ProductionSystem } from '../src/systems/ProductionSystem.js';
import { ItemContainer } from '../src/systems/ItemContainer.js';
import { CAMPAIGN_BALANCE, CAMPAIGN_RESOURCES } from '../src/gameplay/CampaignDatabase.js';
import { getResourceDef } from '../src/systems/ResourceDatabase.js';

function fixture(type = 'smelter') {
    const registry = new StructureRegistry({ level: () => 3,
        terrain: { getHeight: () => type === 'fish_trap' ? -0.8 : 1 } });
    const inventory = new ItemContainer(20);
    for (const id of ['wood', 'stone', 'rope', 'fiber', 'iron_ore', 'carrot_seed', 'herb_seed', 'fresh_water']) inventory.addItem(id, 50);
    const { structure } = registry.place(type, [0, 0, 0], 0, inventory);
    return { registry, inventory, structure, production: new ProductionSystem(registry) };
}

test('recovered rope supplies fiber without amplification and over-capacity conversion rolls back', () => {
    const registry = new StructureRegistry({ level: () => 1 });
    const production = new ProductionSystem(registry);
    const inventory = new ItemContainer(2);
    inventory.addItem('rope', 2);
    inventory.addItem('wood', 99);
    const before = inventory.snapshot();
    assert.equal(production.craft('unravel_rope', inventory, [0, 0, 0]).ok, false);
    assert.deepEqual(inventory.snapshot(), before);
    inventory.removeItem('wood', 99);
    for (let i = 0; i < 20; i++) {
        assert.equal(production.craft('unravel_rope', inventory, [0, 0, 0]).ok, true);
        assert.equal(inventory.getCount('fiber'), 3);
        assert.equal(production.craft('rope', inventory, [0, 0, 0]).ok, true);
        assert.equal(inventory.getCount('rope'), 2);
        assert.equal(inventory.getCount('fiber'), 0);
    }
    inventory.removeItem('rope', 1);
    inventory.addItem('wood', 99);
    assert.equal(production.craft('unravel_rope', inventory, [0, 0, 0]).ok, true);
    assert.equal(inventory.getCount('fiber'), 3);
    assert.equal(inventory.getCount('rope'), 0);
});

test('production reserves inputs, pauses for fuel, then produces once', () => {
    const { production, inventory, structure } = fixture();
    assert.equal(production.craft('iron_ingot', inventory, [0, 1, 0]).ok, true);
    assert.equal(inventory.getCount('iron_ore'), 48);
    production.update(90);
    assert.equal(structure.jobs[0].progress, 0);
    assert.equal(structure.jobs[0].state, 'no_fuel');
    production.addFuel(structure, inventory);
    production.update(45);
    assert.equal(structure.container.getCount('iron_ingot'), 1);
    assert.equal(structure.jobs.length, 0);
    production.update(45);
    assert.equal(structure.container.getCount('iron_ingot'), 1);
});

test('full output consumes neither fuel nor processing progress', () => {
    const { production, inventory, structure } = fixture();
    production.craft('iron_ingot', inventory, [0, 1, 0]);
    production.addFuel(structure, inventory);
    structure.container.addItem('wood', 99 * 8);
    production.update(30);
    assert.equal(structure.fuelSeconds, 120);
    assert.equal(structure.jobs[0].progress, 0);
    structure.container.removeItem('wood', 99);
    production.update(45);
    assert.equal(structure.container.getCount('iron_ingot'), 1);
});

test('queue cancellation refunds unfinished inputs but cannot repeat', () => {
    const { production, inventory, structure } = fixture();
    const { job } = production.craft('iron_ingot', inventory, [0, 1, 0]);
    production.addFuel(structure, inventory);
    production.update(20);
    assert.equal(production.cancel(structure.id, job.id, inventory).ok, true);
    assert.equal(inventory.getCount('iron_ore'), 50);
    assert.equal(structure.fuelSeconds, 100);
    assert.equal(production.cancel(structure.id, job.id, inventory).ok, false);
});

test('large and small simulation steps produce identical output and fuel', () => {
    const a = fixture();
    const b = fixture();
    for (const f of [a, b]) {
        f.production.addFuel(f.structure, f.inventory, 'wood', 3);
        for (let i = 0; i < 5; i++) f.production.craft('iron_ingot', f.inventory, [0, 1, 0]);
        assert.equal(f.production.craft('iron_ingot', f.inventory, [0, 1, 0]).ok, false);
    }
    a.production.update(300, { rainFactor: 0.5 });
    for (let i = 0; i < 30; i++) b.production.update(10, { rainFactor: 0.5 });
    assert.deepEqual(a.structure.container.snapshot(), b.structure.container.snapshot());
    assert.ok(Math.abs(a.structure.fuelSeconds - b.structure.fuelSeconds) < 0.00001);
    assert.ok(Math.abs(a.structure.jobs[0].progress - b.structure.jobs[0].progress) < 0.00001);
});

test('production resumes after serializing registry and queue state', () => {
    const { production, inventory, structure, registry } = fixture();
    production.addFuel(structure, inventory);
    production.craft('iron_ingot', inventory, [0, 1, 0]);
    production.update(20);
    const restored = new StructureRegistry({ level: () => 3 });
    restored.restore(registry.snapshot());
    const resumed = new ProductionSystem(restored);
    resumed.restore(production.snapshot());
    resumed.update(25);
    assert.equal(restored.structures.get(structure.id).container.getCount('iron_ingot'), 1);
});

test('crops stop without water, grow while watered and harvest atomically', () => {
    const { production, inventory, structure } = fixture('planter');
    assert.equal(production.plant(structure, 'carrot', inventory), true);
    production.update(1800);
    assert.equal(structure.crop.progress, 0);
    production.water(structure, inventory);
    production.update(900);
    assert.equal(inventory.getCount('fresh_water'), 49);
    assert.equal(production.cropStage(structure), 4);
    const full = new ItemContainer(1);
    full.addItem('wood', 99);
    assert.equal(production.harvest(structure, full), false);
    assert.ok(structure.crop);
    assert.equal(production.harvest(structure, inventory), true);
    assert.equal(inventory.getCount('carrot'), 3);
    assert.equal(inventory.getCount('carrot_seed'), 50);
    assert.equal(structure.crop, null);
});

test('one trap sustains Standard hunger with a small reserve while farming produces expedition surplus', () => {
    const meal = getResourceDef('cooked_meal').vitalEffect.amount;
    const demand = CAMPAIGN_BALANCE.hungerDrainPerSecond;
    const { production, structure } = fixture('fish_trap');
    production.update(599);
    assert.equal(structure.container.getCount('raw_fish'), 0);
    production.update(1);
    assert.equal(structure.container.getCount('raw_fish'), 1);
    production.update(1200);
    assert.equal(structure.container.getCount('raw_fish'), 3);
    assert.ok(Math.abs(meal / CAMPAIGN_BALANCE.fishTrapSeconds / demand - 1.2) < 1e-9);
    assert.equal(3 * meal / CAMPAIGN_BALANCE.cropFoodSeconds / demand, 2.4);
    assert.ok(CAMPAIGN_RESOURCES.smoked_meal.vitalEffect.amount >= meal * 1.5);
});

test('large fish yields two meals, charges per meal and rolls back when output is full', () => {
    const { production, inventory, structure } = fixture('campfire');
    inventory.addItem('ocean_fish', 1);
    structure.fuelSeconds = 19;
    assert.equal(production.cook(structure, 'ocean_fish', inventory, [0, 0, 0]), false);
    assert.equal(inventory.getCount('ocean_fish'), 1);
    structure.fuelSeconds = 20;
    const full = new ItemContainer(1);
    full.addItem('ocean_fish', 2);
    assert.equal(production.cook(structure, 'ocean_fish', full, [0, 0, 0]), false);
    assert.equal(full.getCount('ocean_fish'), 2);
    assert.equal(structure.fuelSeconds, 20);
    assert.equal(production.cook(structure, 'ocean_fish', inventory, [0, 0, 0]), true);
    assert.equal(inventory.getCount('ocean_fish'), 0);
    assert.equal(inventory.getCount('cooked_meal'), 2);
    assert.equal(structure.fuelSeconds, 0);
});

test('old crops beyond the new growth duration stay harvestable without gaining water', () => {
    const { production, inventory, structure } = fixture('planter');
    structure.crop = { type: 'carrot', progress: 1500, waterSeconds: 100 };
    production.update(60);
    assert.equal(structure.crop.progress, 1500);
    assert.equal(structure.crop.waterSeconds, 100);
    assert.equal(production.harvest(structure, inventory), true);
});

test('herbs stop when irrigation runs out and rain completes the remaining growth', () => {
    const { production, inventory, structure } = fixture('planter');
    production.plant(structure, 'herb', inventory);
    production.water(structure, inventory);
    production.update(1200);
    assert.equal(structure.crop.progress, 900);
    assert.equal(structure.crop.waterSeconds, 0);
    assert.equal(production.harvest(structure, inventory), false);
    production.update(300, { rainFactor: 1 });
    assert.equal(production.harvest(structure, inventory), true);
    assert.equal(inventory.getCount('herb'), 3);
});
