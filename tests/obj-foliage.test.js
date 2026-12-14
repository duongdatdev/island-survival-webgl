import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjParser } from '../src/core/ObjParser.js';

const card = `
v -1 0 -1
v -1 0 1
v 1 0 1
v 1 0 -1
vn 0 1 0
vt 0 0
vt 0 1
vt 1 1
vt 1 0
usemtl PalmTree_Leaves
f 1/1/1 2/2/1 3/3/1 4/4/1
`;

test('leaf cards have reverse winding, opposite normals and matching UVs/colors', () => {
    const mesh = ObjParser.parse(card);
    assert.equal(mesh.positions.length / 3, 8);
    assert.equal(mesh.indices.length, 12);
    for (let i = 0; i < mesh.indices.length; i += 6) {
        const front = Array.from(mesh.indices.slice(i, i + 3));
        const back = Array.from(mesh.indices.slice(i + 3, i + 6));
        for (const [f, b] of [[front[0], back[0]], [front[1], back[2]], [front[2], back[1]]]) {
            assert.deepEqual(mesh.positions.slice(f * 3, f * 3 + 3), mesh.positions.slice(b * 3, b * 3 + 3));
            assert.deepEqual(mesh.texCoords.slice(f * 2, f * 2 + 2), mesh.texCoords.slice(b * 2, b * 2 + 2));
            assert.deepEqual(mesh.colors.slice(f * 4, f * 4 + 4), mesh.colors.slice(b * 4, b * 4 + 4));
            for (let axis = 0; axis < 3; axis++) assert.equal(mesh.normals[f * 3 + axis] + mesh.normals[b * 3 + axis], 0);
        }
    }
});

test('trunk stays single-sided and shared OBJ vertices retain each material color', () => {
    const mesh = ObjParser.parse(card + '\nusemtl PalmTree_Trunk\nf 1/1/1 2/2/1 3/3/1\n');
    assert.equal(mesh.indices.length, 15);
    const leaf = mesh.indices[0], trunk = mesh.indices[12];
    assert.notEqual(leaf, trunk);
    assert.ok(mesh.colors[leaf * 4 + 1] > mesh.colors[leaf * 4]);
    assert.ok(mesh.colors[trunk * 4] > mesh.colors[trunk * 4 + 1]);
});

test('all shipped palm variants gain back faces only for their leaf materials', () => {
    for (let variant = 1; variant <= 5; variant++) {
        const source = readFileSync(new URL(`../assets/environment/OBJ/PalmTree_${variant}.obj`, import.meta.url), 'utf8');
        let leaf = false, frontTriangles = 0, leafTriangles = 0;
        for (const line of source.split('\n').map(line => line.trim())) {
            if (line.startsWith('usemtl ')) leaf = /leaves/i.test(line);
            if (!line.startsWith('f ')) continue;
            const count = line.split(/\s+/).length - 3;
            frontTriangles += count;
            if (leaf) leafTriangles += count;
        }
        const mesh = ObjParser.parse(source);
        assert.ok(leafTriangles > 0);
        assert.equal(mesh.indices.length, (frontTriangles + leafTriangles) * 3);
    }
});
