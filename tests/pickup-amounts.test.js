import test from 'node:test';
import assert from 'node:assert/strict';

import { ResourceManager } from '../src/systems/ResourceManager.js';
import { DebrisManager } from '../src/systems/DebrisManager.js';
import { Inventory } from '../src/systems/InventoryV2.js';
import { InputManager } from '../src/core/InputManager.js';

for (const kind of ['resource', 'debris']) {
    test(`${kind} pickups obey the rebound interaction key and consume it once`, () => {
        const input = new InputManager(null); input.setBinding('interact', 'KeyF', 0);
        const inventory = new Inventory();
        const manager = kind === 'resource' ? new ResourceManager() : new DebrisManager();
        const entity = { resourceId: 'stone', resourceDef: { name: 'Stone', nameEn: 'Stone' },
            debrisDef: { gives: { resourceId: 'stone', amount: 1 } },
            update() {}, canPickup: () => true, distanceTo: () => 1, shouldRemove: () => false,
            collect() { this.isCollected = true; } };
        manager[kind === 'resource' ? 'worldResources' : 'debris'].push(entity);
        manager._showNotification = () => {}; manager._updatePickupHint = () => {};
        const update = () => manager.update(1 / 60, [0, 0, 0], inventory, input);
        input.keys.KeyE = true; update();
        assert.equal(inventory.getCount('stone'), 0);
        assert.equal(entity.isCollected, undefined);
        input.clearHeldInput(); input.keys.KeyF = true; update();
        assert.equal(inventory.getCount('stone'), 1);
        assert.equal(entity.isCollected, true);
        assert.equal(input.isActionPressed('interact'), false);
    });
}

function axeEquippedInventory(addCalls) {
    return {
        getEquippedItem() {
            return { id: 'stone_axe', count: 1 };
        },
        addItem(id, amount) {
            addCalls.push({ id, amount });
            return true;
        },
    };
}

test('equipping the stone axe does not duplicate world-resource pickups', () => {
    const manager = new ResourceManager();
    const addCalls = [];
    let collected = false;
    let notificationArgs = null;
    const resourceDef = { id: 'stone', name: 'Đá', nameEn: 'Stone', icon: '🪨' };
    const resource = {
        resourceId: 'stone',
        resourceDef,
        collect() { collected = true; },
    };
    manager._showNotification = (...args) => { notificationArgs = args; };

    manager._pickupResource(resource, axeEquippedInventory(addCalls));

    assert.deepEqual(addCalls, [{ id: 'stone', amount: 1 }]);
    assert.equal(collected, true);
    assert.deepEqual(notificationArgs, [resourceDef]);
});

test('equipping the stone axe does not duplicate drifting-debris rewards', () => {
    const manager = new DebrisManager();
    const addCalls = [];
    let collected = false;
    let notificationArgs = null;
    const gives = { resourceId: 'wood', amount: 2 };
    const debrisDef = { id: 'crate', name: 'Thùng trôi', icon: '📦', gives };
    const debris = {
        debrisDef,
        collect() { collected = true; },
    };
    manager._showNotification = (...args) => { notificationArgs = args; };

    manager._pickupDebris(debris, axeEquippedInventory(addCalls));

    assert.deepEqual(addCalls, [{ id: 'wood', amount: 2 }]);
    assert.equal(collected, true);
    assert.deepEqual(notificationArgs, [debrisDef, gives]);
});
