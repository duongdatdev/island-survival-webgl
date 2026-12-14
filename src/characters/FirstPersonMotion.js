// Authored camera-space poses, in metres. The Forest's official trailer was
// used to study low side carry, asymmetric hands and deliberate recovery.
// These are original keyframes for this game's proportions and gameplay clock.
const clamp = t => Math.max(0, Math.min(1, t));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const radians = v => v * Math.PI / 180;

export const ARM_SHOULDERS = Object.freeze({ right: [0.19, -0.30, 0.08], left: [-0.19, -0.30, 0.08] });
const relaxed = side => [side * 0.23, -0.43, -0.16];

function hand(position, up = null, pole = null) { return { position, up, pole }; }
function tool(id, position, rotation = [0, 0, -12]) { return { id, position, rotation: rotation.map(radians) }; }

function sample(keys, time) {
    if (time <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (time <= keys[i][0]) {
        return lerp(keys[i - 1][1], keys[i][1], smooth((time - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
    }
    return keys.at(-1)[1];
}

function attackFrame(elapsed, profile, ready, windup, contact, follow) {
    if (!Number.isFinite(elapsed) || elapsed >= profile.duration) return ready;
    const hit = profile.impactTime, end = profile.duration;
    return sample([[0, ready], [hit * 0.57, windup], [hit, contact],
        [hit + Math.min(0.075, (end - hit) * 0.3), follow], [end, ready]], elapsed);
}

function setToolFrame(pose, id, frame, twoHands = false) {
    pose.tool = tool(id, frame.slice(0, 3), frame.slice(3));
    pose.right = hand(frame.slice(0, 3));
    pose.left = hand(relaxed(-1));
    pose.twoHands = twoHands;
}

export function firstPersonMotion({ weapon = 'fist', profile, elapsed = Infinity, direction = 1,
    work = null, workElapsed = 0, workDuration = 1, workWeight = 1, phase = '', charge = 0,
    release = Infinity, time = 0, moving = 0, reducedMotion = false } = {}) {
    if (work === 'mine') { elapsed = workElapsed % profile.duration; work = null; }
    const pose = { right: hand(relaxed(1)), left: hand(relaxed(-1)), tool: null, twoHands: false, prop: null };
    const axe = weapon.includes('axe') && !weapon.includes('pickaxe');
    const pick = weapon.includes('pickaxe');
    if (weapon === 'fist' && profile && Number.isFinite(elapsed) && elapsed < profile.duration) {
        const side = direction > 0 ? 'right' : 'left', sign = direction > 0 ? 1 : -1;
        const ready = [sign * 0.23, -0.43, -0.16];
        const p = attackFrame(elapsed, profile, ready, [sign * 0.25, -0.22, -0.14],
            [sign * 0.055, -0.12, -0.40], [sign * 0.045, -0.14, -0.415]);
        pose[side] = hand(p);
        pose[sign > 0 ? 'left' : 'right'] = hand([-sign * 0.20, -0.29, -0.18]);
    } else if (axe || pick || weapon === 'hammer') {
        const ready = [0.26, -0.28, -0.30, -8, 8, -15];
        const windup = pick ? [0.20, -0.02, -0.16, 24, 8, -12] : [0.30, -0.12, -0.13, 28, -15, -48];
        const contact = pick ? [0.08, -0.20, -0.40, -68, 0, 8] : [0.035, -0.19, -0.40, -48, 4, 37];
        const follow = pick ? [0.07, -0.25, -0.34, -76, 0, 10] : [-0.025, -0.27, -0.29, -59, 8, 47];
        const frame = profile ? attackFrame(elapsed, profile, ready, windup, contact, follow) : ready;
        setToolFrame(pose, weapon, frame, pick);
    } else if (weapon === 'spear') {
        const ready = [0.23, -0.31, -0.19, -77, -7, -8];
        const frame = profile ? attackFrame(elapsed, profile, ready, [0.29, -0.25, -0.10, -76, -10, -9],
            [0.075, -0.15, -0.37, -90, 0, 0], [0.065, -0.17, -0.38, -91, 0, 0]) : ready;
        setToolFrame(pose, weapon, frame);
        // The off-hand clears the thrust instead of bracing through the shaft.
        pose.left = hand([-0.22, -0.34, -0.11]);
    } else if (weapon === 'bow') {
        const c = smooth(charge), kick = release < 0.22 ? Math.sin(release / 0.22 * Math.PI) : 0;
        pose.left = hand([-0.145, -0.20 + 0.025 * c, -0.36 - 0.015 * c]);
        pose.right = hand([0.025 + 0.125 * c, -0.23 + 0.06 * c, -0.34 + 0.12 * c + kick * 0.015]);
        pose.tool = tool('bow', pose.left.position, [0, 0, -7 + c * 4]);
        pose.charge = c;
    }

    if (work) {
        // Subsequent assignments replace hand objects, so only the two targets
        // need copying before blending back toward the equipped stance.
        const baseHands = { right: pose.right.position.slice(), left: pose.left.position.slice() };
        const baseTool = pose.tool;
        const t = workElapsed, duration = workDuration || 1;
        const envelope = smooth(t / 0.16) * (workDuration ? 1 - smooth((t - duration * 0.78) / (duration * 0.22)) : 1);
        const cycle = (t % 0.85) / 0.85;
        pose.tool = null;
        pose.twoHands = false;
        pose.prop = null;
        if (work === 'mine') {
            // Caller supplies the real pickaxe profile and impact clock.
        } else if (work === 'pickup') {
            pose.right = hand(sample([[0, relaxed(1)], [duration * 0.38, [0.10, -0.34, -0.33]],
                [duration * 0.58, [0.10, -0.32, -0.34]], [duration, relaxed(1)]], t));
            pose.left = hand(relaxed(-1));
        } else if (work === 'eat' || work === 'drink') {
            const p = sample([[0, [0.22, -0.40, -0.19]], [duration * 0.28, [0.10, -0.17, -0.21]],
                [duration * 0.43, [0.12, -0.10, -0.25]], [duration * 0.73, [0.12, -0.10, -0.25]],
                [duration, [0.22, -0.40, -0.19]]], t);
            pose.right = hand(p);
            pose.left = hand(relaxed(-1));
            pose.prop = { id: work === 'drink' ? 'food_coconut-half' : 'food_meat-cooked',
                side: 'right', size: work === 'drink' ? 0.15 : 0.12,
                tilt: work === 'drink' ? envelope * 0.9 : envelope * 0.2 };
        } else if (work === 'swim') {
            const stroke = (t % 1.3) / 1.3;
            for (const [side, sign, offset] of [['right', 1, 0], ['left', -1, 0.5]]) {
                const s = (stroke + offset) % 1;
                pose[side] = hand(sample([[0, [sign * 0.22, -0.30, -0.13]],
                    [0.23, [sign * 0.12, -0.16, -0.35]], [0.46, [sign * 0.27, -0.23, -0.28]],
                    [0.75, [sign * 0.29, -0.39, -0.10]], [1, [sign * 0.22, -0.30, -0.13]]], s));
            }
        } else if (work === 'build') {
            const frame = sample([[0, [0.23, -0.32, -0.22, -8, 0, -10]],
                [0.28, [0.23, -0.11, -0.17, 24, 0, -10]], [0.44, [0.10, -0.24, -0.34, -55, 0, 10]],
                [0.52, [0.09, -0.26, -0.33, -62, 0, 12]], [1, [0.23, -0.32, -0.22, -8, 0, -10]]], clamp(t / duration));
            setToolFrame(pose, 'hammer', frame);
            pose.left = hand([-0.14, -0.29, -0.28]);
        } else if (work === 'fish') {
            pose.right = hand([0.20, -0.27, -0.24]);
            const reel = phase === 'reeling' ? t * 6.5 : t * 1.6;
            pose.left = hand([0.14 + Math.cos(reel) * 0.018, -0.28 + Math.sin(reel) * 0.018, -0.26]);
            pose.tool = tool('fishing_rod', pose.right.position, [-24, -6, -10]);
        } else if (work === 'hook' || work === 'cast') {
            const casting = work === 'cast' || phase === 'flying';
            pose.right = hand(casting ? sample([[0, [0.25, -0.24, -0.20]], [0.35, [0.25, -0.15, -0.23]],
                [0.56, [0.06, -0.15, -0.36]], [1, [0.22, -0.37, -0.18]]], clamp(t / 0.65))
                : sample([[0, [0.16, -0.23, -0.32]], [0.55, [0.25, -0.29, -0.15]], [1, [0.16, -0.23, -0.32]]], cycle));
            pose.left = hand([-0.16, -0.29, -0.22]);
            if (casting && t < 0.32) pose.prop = { id: 'campaign_hook', side: 'right', size: 0.08, tilt: 0 };
            if (!casting) pose.rope = true;
        } else if (work === 'cook') {
            pose.left = hand([-0.14, -0.30, -0.24]);
            pose.right = hand([-0.10 + Math.cos(t * 4.5) * 0.02, -0.16, -0.30 + Math.sin(t * 4.5) * 0.02]);
            pose.stir = true;
            pose.prop = { id: 'food_bowl-soup', side: 'left', size: 0.18, tilt: 0 };
        } else if (work === 'repair' || work === 'craft') {
            pose.left = hand([-0.09, -0.29, -0.27]);
            pose.right = hand(sample([[0, [0.10, -0.28, -0.24]], [0.32, [0.06, -0.23, -0.31]],
                [0.46, [0.055, -0.25, -0.32]], [1, [0.10, -0.28, -0.24]]], cycle));
        } else {
            // Salvage: brace with the left hand, then pull toward the body.
            pose.left = hand([-0.13, -0.26, -0.30]);
            pose.right = hand(sample([[0, [0.13, -0.25, -0.33]], [0.40, [0.14, -0.22, -0.34]],
                [0.72, [0.21, -0.28, -0.18]], [1, [0.13, -0.25, -0.33]]], cycle));
        }
        const blend = smooth(workWeight);
        for (const side of ['right', 'left']) pose[side].position = lerp(baseHands[side], pose[side].position, blend);
        // Lower the equipped tool before a hand-only task, and raise it again
        // on release. It must not pop out at the start of a reach/eating action.
        if (blend < 0.32 && baseTool) {
            pose.tool = baseTool;
            pose.right.position[1] -= smooth(blend / 0.32) * 0.16;
        }
        if (blend < 0.65) pose.prop = null;
    }
    const bob = reducedMotion ? [0, 0, 0] : [Math.sin(time * 7.5) * moving * 0.003,
        -Math.abs(Math.sin(time * 7.5)) * moving * 0.004 + Math.sin(time * 1.4) * 0.001, 0];
    for (const side of ['right', 'left']) pose[side].position = pose[side].position.map((v, i) => v + bob[i]);
    if (pose.tool) pose.tool.position = pose.right.position;
    if (pose.tool?.id === 'bow') pose.tool.position = pose.left.position;
    return pose;
}
