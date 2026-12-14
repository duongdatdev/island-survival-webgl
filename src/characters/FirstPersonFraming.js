import { Mat4 } from '../math/Mat4.js';

export const VIEWMODEL_FOV = Math.PI / 2;

// Framing calibrated against the supplied Forest footage (7:52–7:53, 8:56).
// Retreat the entire rig rather than scaling the source hands or bones.
// A carried tool sits below eye level; head pitch reveals the forearms.
export function frameFirstPerson(out, headPitch = 0, actionWeight = 0) {
    const weight = Math.max(0, Math.min(1, actionWeight));
    const pitch = Number.isFinite(headPitch) ? headPitch : 0;
    const bodyPitch = Math.max(-0.45, Math.min(0.45, -pitch * 0.5)) * (1 - weight * 0.65);
    Mat4.identity(out);
    Mat4.rotateX(out, out, bodyPitch);
    Mat4.translate(out, out, [0, -0.27 + weight * 0.19, -0.20]);
    return out;
}
