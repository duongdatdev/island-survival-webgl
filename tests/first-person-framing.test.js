import test from 'node:test';
import assert from 'node:assert/strict';
import { frameFirstPerson } from '../src/characters/FirstPersonFraming.js';
import { Mat4 } from '../src/math/Mat4.js';
import { Camera } from '../src/renderer/Camera.js';

const point = (m, p) => [0, 1, 2].map(i => m[i] * p[0] + m[i + 4] * p[1] + m[i + 8] * p[2] + m[i + 12]);
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const frame = (pitch, action) => frameFirstPerson(Mat4.create(), pitch, action);
const yOnScreen = p => 0.5 + p[1] / p[2] * 0.5;

test('carried grip drops below the frame looking up and reveals forearm looking down', () => {
    const grip = [0.26, -0.28, -0.30];
    const level = point(frame(0, 0), grip), down = point(frame(-Math.PI / 4, 0), grip), up = point(frame(Math.PI / 4, 0), grip);
    assert.ok(yOnScreen(level) > 0.95);
    assert.ok(yOnScreen(down) < 0.8);
    assert.ok(yOnScreen(up) > 1);
    const head = [0.28, 0.1, -0.3];
    assert.ok(yOnScreen(point(frame(0, 0), head)) > 0.6);
});

test('framing preserves anatomy and tool attachment through all look angles and action blends', () => {
    const shoulder = [0.19, -0.3, 0.08], elbow = [0.3, -0.35, -0.08], wrist = [0.26, -0.28, -0.3];
    for (let pitch = -Math.PI / 3; pitch <= Math.PI / 2; pitch += 0.01) for (const weight of [0, 0.5, 1]) {
        const matrix = frame(pitch, weight);
        assert.ok(Math.abs(distance(point(matrix, shoulder), point(matrix, elbow)) - distance(shoulder, elbow)) < 1e-7);
        assert.ok(Math.abs(distance(point(matrix, elbow), point(matrix, wrist)) - distance(elbow, wrist)) < 1e-7);
        assert.ok(Array.from(matrix).every(Number.isFinite));
    }
    assert.deepEqual(frame(NaN, 0), frame(0, 0));
});

test('actions remain visible looking up and framing does not change the camera aim', () => {
    const camera = new Camera(); camera._debug.enabled = false;
    camera.setLookAngles(0.4, 55 * Math.PI / 180);
    camera.update(null, [0, 0, 0]);
    const before = Array.from(camera.viewMatrix);
    const grip = point(frame(camera.pitch, 1), [0.035, -0.19, -0.4]);
    assert.ok(yOnScreen(grip) > 0 && yOnScreen(grip) < 1);
    assert.deepEqual(Array.from(camera.viewMatrix), before);
    assert.equal(camera.pitch, 55 * Math.PI / 180);
});
