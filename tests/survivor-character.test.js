import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { CharacterRegistry } from '../src/characters/CharacterRegistry.js';
import { CharacterRenderer } from '../src/characters/CharacterRenderer.js';
import { FirstPersonArm, solveArm } from '../src/characters/FirstPersonArm.js';

test('Kenney runtime assets are self-contained textured meshes at the expected player scale', async () => {
    const base = CharacterRegistry.SURVIVOR_PATH;
    const manifest = JSON.parse(await readFile(base + 'manifest.json', 'utf8'));
    assert.equal(manifest.license, 'CC0-1.0');
    assert.equal(CharacterRegistry.get(CharacterRegistry.DEFAULT_ID).model, base + 'survivor-male-b.glb');
    for (const name of ['survivor-male-b', 'arm-right', 'arm-left']) {
        const document = await new NodeIO().read(base + name + '.glb');
        const root = document.getRoot();
        // ModelAsset renders static meshes: baking must remove unsupported rigs.
        assert.equal(root.listSkins().length, 0);
        const positions = [];
        for (const mesh of root.listMeshes()) for (const primitive of mesh.listPrimitives()) {
            assert.ok(primitive.getMaterial().getBaseColorTexture().getImage().length > 0);
            const data = primitive.getAttribute('POSITION').getArray();
            assert.ok(data.every(Number.isFinite));
            positions.push(...data);
        }
        assert.ok(positions.length > 0);
        const ys = positions.filter((_, index) => index % 3 === 1);
        const height = Math.max(...ys) - Math.min(...ys);
        if (name === 'survivor-male-b') {
            assert.ok(Math.abs(Math.min(...ys)) < 0.001);
            assert.ok(Math.abs(height - 1.8) < 0.03);
        } else {
            assert.ok(height > 0.5 && height < 0.8, `${name}: ${height}`);
            const node = root.listNodes().find(node => node.getMesh());
            const joints = JSON.parse(node.getExtras().viewArm).joints;
            assert.equal(joints.length, 3);
            for (const primitive of node.getMesh().listPrimitives()) {
                const weights = primitive.getAttribute('TEXCOORD_1').getArray();
                let upper = 0, fore = 0, hand = 0, blended = 0;
                for (let i = 0; i < weights.length; i += 2) {
                    assert.ok(weights[i] >= 0 && weights[i + 1] >= 0 && weights[i] + weights[i + 1] <= 1.00001);
                    if (weights[i] > 0.9) upper++;
                    if (weights[i + 1] > 0.9) fore++;
                    if (weights[i] + weights[i + 1] < 0.1) hand++;
                    if (weights[i] > 0.1 && weights[i + 1] > 0.1) blended++;
                }
                assert.ok(upper && fore && hand && blended, 'complete arm and elbow blend weights must survive conversion');
            }
            const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
            const side = name.endsWith('right') ? 1 : -1;
            // Including unreachable and folded targets: punching must not stretch bones.
            for (const wrist of [[side * 0.3, -0.3, -0.8], [0, 0.2, -2], [0, -0.5, 0], [side, 0.5, -0.2]]) {
                const pose = solveArm(joints, [side * 0.44, -0.7, -0.4], wrist, side);
                assert.deepEqual(pose[0], [side * 0.44, -0.7, -0.4]);
                assert.ok(pose.flat().every(Number.isFinite));
                assert.ok(Math.abs(distance(pose[0], pose[1]) - distance(joints[0], joints[1])) < 1e-6);
                assert.ok(Math.abs(distance(pose[1], pose[2]) - distance(joints[1], joints[2])) < 1e-6);
            }
        }
    }
});

test('arm vertices match the full source character, and skinning preserves its original hand shape', async () => {
    const base = CharacterRegistry.SURVIVOR_PATH;
    const body = await new NodeIO().read(base + 'survivor-male-b.glb');
    const bodyPositions = body.getRoot().listMeshes().flatMap(mesh => mesh.listPrimitives().flatMap(p => {
        const values = p.getAttribute('POSITION').getArray(), result = [];
        for (let i = 0; i < values.length; i += 3) result.push(Array.from(values.slice(i, i + 3)));
        return result;
    }));
    for (const side of ['right', 'left']) {
        const document = await new NodeIO().read(base + `arm-${side}.glb`);
        const node = document.getRoot().listNodes().find(node => node.getMesh());
        const rig = JSON.parse(node.getExtras().viewArm);
        assert.match(rig.referencePose, /fingers and wrist unmodified/);
        const primitive = node.getMesh().listPrimitives()[0];
        const positions = primitive.getAttribute('POSITION').getArray();
        for (let i = 0; i < positions.length; i += 3) {
            const world = rig.sourceWrist.map((v, axis) => v +
                rig.basis.reduce((sum, basis, column) => sum + basis[axis] * positions[i + column] / rig.scale, 0));
            const point = [world[0] * rig.scale, (world[2] - rig.sourceGround) * rig.scale, -world[1] * rig.scale];
            const error = Math.min(...bodyPositions.map(p => Math.hypot(...p.map((v, axis) => v - point[axis]))));
            assert.ok(error < 1e-5, `arm vertex differs from full source model: ${error}`);
        }
        const source = { positions, normals: primitive.getAttribute('NORMAL').getArray(),
            weights: primitive.getAttribute('TEXCOORD_1').getArray(),
            deformedPositions: new Float32Array(positions.length), deformedNormals: new Float32Array(positions.length) };
        const arm = new FirstPersonArm({ drawables: [{ mesh: {} }], gl: { bindBuffer() {}, bufferSubData() {} } }, rig.joints, [source]);
        arm.deformToJoints(rig.joints);
        for (let i = 0; i < positions.length; i++) assert.ok(Math.abs(positions[i] - source.deformedPositions[i]) < 1e-6);
        // A grip target rotated 90 degrees must not bend the wrist independently.
        const wrist = new Float32Array([1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0.1, -0.2, -0.5, 1]);
        arm.pose(wrist, [0.2, -0.4, -0.2], side === 'right' ? 1 : -1);
        const forearmDirection = arm.lastPose[2].map((v, i) => v - arm.lastPose[1][i]);
        const norm = Math.hypot(...forearmDirection);
        const handVertices = [];
        for (let i = 0; i < positions.length / 3; i++) if (source.weights[i * 2] + source.weights[i * 2 + 1] < 1e-6) handVertices.push(i);
        for (const index of handVertices) {
            const result = Array.from(source.deformedPositions.slice(index * 3, index * 3 + 3));
            const offset = result.map((v, i) => v - arm.lastPose[2][i]);
            // Canonical +Y is exactly the original forearm direction. Its
            // longitudinal projection survives every rigid hand/forearm pose.
            const projection = offset.reduce((sum, v, i) => sum + v * forearmDirection[i] / norm, 0);
            assert.ok(Math.abs(projection - positions[index * 3 + 1]) < 1e-5);
        }
        assert.ok(handVertices.length > 10);
    }
});

test('textured character draw passes the transformed model matrix to ModelAsset', () => {
    const definition = CharacterRegistry.get(CharacterRegistry.DEFAULT_ID);
    const renderer = new CharacterRenderer(definition);
    const shader = { setUniformMatrix4fv() {} };
    const parent = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 4, 2, 7, 1]);
    let calls = 0;
    renderer.mesh = { draw(actualShader, matrix, mode) {
        calls++;
        assert.equal(actualShader, shader);
        assert.deepEqual(Array.from(matrix), Array.from(parent));
        assert.equal(mode, 4);
    } };
    renderer.draw(shader, parent, 4);
    assert.equal(calls, 1);
});
