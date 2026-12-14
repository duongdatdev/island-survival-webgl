import { ModelAsset } from '../renderer/ModelAsset.js';

const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const length = v => Math.hypot(...v);
const unit = v => { const n = length(v) || 1; return v.map(x => x / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const point = (m, p) => [0, 1, 2].map(row => dot(m.slice(row * 3, row * 3 + 3), p) + m[9 + row]);

// Reach is limited by the source FBX anatomy, never by scaling an arm mesh.
export function solveArm(joints, preferredShoulder, wrist, side, pole = null) {
    const upper = length(sub(joints[1], joints[0]));
    const fore = length(sub(joints[2], joints[1]));
    const delta = sub(wrist, preferredShoulder);
    const direction = length(delta) > 1e-6 ? unit(delta) : [0, 0, -1];
    const distance = Math.max(Math.abs(upper - fore) + 0.001,
        Math.min(length(sub(wrist, preferredShoulder)), (upper + fore) * 0.96));
    const shoulder = preferredShoulder;
    wrist = shoulder.map((v, i) => v + direction[i] * distance);
    const along = (upper * upper - fore * fore + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, upper * upper - along * along));
    const preferredBend = pole ? sub(pole, shoulder) : [side * 0.65, -1, 0.1];
    let bend = sub(preferredBend, direction.map(v => v * dot(preferredBend, direction)));
    if (length(bend) < 1e-6) bend = sub([0, 0, 1], direction.map(v => v * direction[2]));
    bend = unit(bend);
    const elbow = shoulder.map((v, i) => v + direction[i] * along + bend[i] * height);
    return [shoulder, elbow, wrist];
}

// Rigid bone transforms retain the original cross section and segment length.
function boneTransform(from, to, start, end) {
    const a = unit(sub(to, from)), b = unit(sub(end, start));
    let q = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0], 1 + dot(a, b)];
    if (q[3] < 1e-6) {
        const axis = Math.abs(a[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1];
        q = [a[1] * axis[2] - a[2] * axis[1], a[2] * axis[0] - a[0] * axis[2],
            a[0] * axis[1] - a[1] * axis[0], 0];
    }
    const n = Math.hypot(...q), [x, y, z, w] = q.map(v => v / n);
    const m = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
        2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
        2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
    for (let row = 0; row < 3; row++) m.push(start[row] - dot(m.slice(row * 3, row * 3 + 3), from));
    return m;
}

export class FirstPersonArm {
    constructor(model, joints, sources) {
        this.model = model;
        this.joints = joints;
        this.sources = sources;
        this.drawables = model.drawables;
        this.lastPose = null;
        const hand = [];
        for (const source of sources) for (let v = 0; v < source.positions.length / 3; v++) {
            if (source.weights[v * 2] + source.weights[v * 2 + 1] < 0.1) hand.push(Array.from(source.positions.slice(v * 3, v * 3 + 3)));
        }
        this.gripPoint = [0, 1, 2].map(axis => hand.length
            ? (Math.min(...hand.map(p => p[axis])) + Math.max(...hand.map(p => p[axis]))) * 0.5 : 0);
        this.lastGrip = null;
    }

    static async fromDocument(gl, document, options) {
        const sources = [];
        let joints;
        for (const node of document.getRoot().listNodes()) {
            if (!node.getMesh()) continue;
            const rig = JSON.parse(node.getExtras().viewArm || 'null');
            if (!rig?.joints || rig.joints.length !== 3) throw new Error('FBX arm is missing its joint metadata.');
            joints = rig.joints;
            for (const primitive of node.getMesh().listPrimitives()) {
                const positions = primitive.getAttribute('POSITION')?.getArray();
                const normals = primitive.getAttribute('NORMAL')?.getArray();
                const weights = primitive.getAttribute('TEXCOORD_1')?.getArray();
                if (!positions || !normals || !weights) throw new Error('FBX arm is missing its blend weights.');
                sources.push({ positions, normals, weights,
                    deformedPositions: new Float32Array(positions.length),
                    deformedNormals: new Float32Array(normals.length) });
            }
        }
        return new FirstPersonArm(await ModelAsset.fromDocument(gl, document, options), joints, sources);
    }

    pose(wristMatrix, preferredShoulder, side) {
        const wrist = Array.from(wristMatrix.slice(12, 15));
        const posed = solveArm(this.joints, preferredShoulder, wrist, side);
        this.deformToJoints(posed);
    }

    _gripTransform(posed, up, side) {
        const m = boneTransform(this.joints[1], this.joints[2], posed[1], posed[2]);
        if (!up) return m;
        const axis = unit(sub(posed[2], posed[1]));
        const desired = up.map(v => v * (side > 0 ? -1 : 1));
        const target = unit(sub(desired, axis.map(v => v * dot(desired, axis))));
        const current = [m[0], m[3], m[6]];
        const angle = Math.max(-1.4, Math.min(1.4, Math.atan2(dot(axis, cross(current, target)), dot(current, target))));
        const c = Math.cos(angle), s = Math.sin(angle);
        // Pronation rotates the complete forearm and hand together, keeping
        // the original wrist neutral. It never flexes the hand independently.
        for (let column = 0; column < 3; column++) {
            const v = [m[column], m[3 + column], m[6 + column]], av = cross(axis, v), d = dot(axis, v);
            for (let row = 0; row < 3; row++) m[row * 3 + column] = v[row] * c + av[row] * s + axis[row] * d * (1 - c);
        }
        for (let row = 0; row < 3; row++) m[9 + row] = posed[1][row] - dot(m.slice(row * 3, row * 3 + 3), this.joints[1]);
        return m;
    }

    poseGrip(target, shoulder, side, up = null, pole = null) {
        let wrist = target.slice(), posed, transform;
        for (let iteration = 0; iteration < 6; iteration++) {
            posed = solveArm(this.joints, shoulder, wrist, side, pole);
            transform = this._gripTransform(posed, up, side);
            const actual = point(transform, this.gripPoint);
            wrist = wrist.map((v, i) => v + target[i] - actual[i]);
        }
        this.lastGrip = point(transform, this.gripPoint);
        this.gripError = length(sub(this.lastGrip, target));
        this.deformToJoints(posed, transform);
        return this.lastGrip;
    }

    deformToJoints(posed, forearmTransform = null) {
        this.lastPose = posed;
        const forearm = forearmTransform || boneTransform(this.joints[1], this.joints[2], posed[1], posed[2]);
        // The source idle pose already contains the correct hand/finger shape.
        // Preserve that hand-to-forearm relationship. A world-space grip Euler
        // rotation here previously cocked the wrist ~90 degrees independently.
        const transforms = [boneTransform(this.joints[0], this.joints[1], posed[0], posed[1]), forearm, forearm];
        const gl = this.model.gl;
        for (let index = 0; index < this.sources.length; index++) {
            const { positions, normals, weights, deformedPositions: out, deformedNormals: ns } = this.sources[index];
            for (let v = 0; v < positions.length / 3; v++) {
                const p = v * 3, u = Math.max(0, Math.min(1, weights[v * 2]));
                const f = Math.max(0, Math.min(1 - u, weights[v * 2 + 1]));
                const blends = [u, f, 1 - u - f];
                for (let row = 0; row < 3; row++) {
                    let value = 0, normal = 0;
                    for (let bone = 0; bone < 3; bone++) {
                        const m = transforms[bone], r = row * 3, weight = blends[bone];
                        value += weight * (m[r] * positions[p] + m[r + 1] * positions[p + 1] + m[r + 2] * positions[p + 2] + m[9 + row]);
                        normal += weight * (m[r] * normals[p] + m[r + 1] * normals[p + 1] + m[r + 2] * normals[p + 2]);
                    }
                    out[p + row] = value; ns[p + row] = normal;
                }
                const magnitude = Math.hypot(ns[p], ns[p + 1], ns[p + 2]) || 1;
                ns[p] /= magnitude; ns[p + 1] /= magnitude; ns[p + 2] /= magnitude;
            }
            const mesh = this.drawables[index].mesh;
            gl.bindBuffer(gl.ARRAY_BUFFER, mesh.positionsBuffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, out);
            gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normalsBuffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, ns);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }

    draw(shader, matrix, mode) { this.model.draw(shader, matrix, mode); }
    delete() { this.model.delete(); }
}
