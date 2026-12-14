import { Mat4 } from '../math/Mat4.js';
import { Mesh } from '../renderer/Mesh.js';
import { firstPersonMotion, ARM_SHOULDERS } from './FirstPersonMotion.js';
import { frameFirstPerson, VIEWMODEL_FOV } from './FirstPersonFraming.js';
import { CharacterRegistry } from './CharacterRegistry.js';
import { strikePose, workPose, WORK_DURATIONS } from './ActionAnimation.js';
import {
    AXE_IMPACT_TIME,
    AXE_SWING_DURATION,
    getWeaponProfile,
} from '../systems/CombatConfig.js';

const DEG_TO_RAD = Math.PI / 180;
const WOOD_COLOR = [0.42, 0.24, 0.10, 1.0];
const STONE_COLOR = [0.36, 0.40, 0.43, 1.0];
const STRING_COLOR = [0.82, 0.78, 0.62, 1.0];

function smoothStep(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
}

export class FirstPersonViewModel {
    constructor(gl) {
        this.gl = gl;
        this.reducedMotion = false;
        this.axe = null;

        this.spearShaft = new Mesh(gl, this._createTaperedCylinderData(WOOD_COLOR, 6, 1, 0.92));
        this.spearTip = new Mesh(gl, this._createTaperedCylinderData(STONE_COLOR, 6, 0.9, 0.05));
        this.bowLimb = new Mesh(gl, this._createTaperedCylinderData(WOOD_COLOR, 6, 0.8, 0.65));
        this.bowString = new Mesh(gl, this._createTaperedCylinderData(STRING_COLOR, 5, 0.35, 0.35));
        this.arrow = new Mesh(gl, this._createTaperedCylinderData(WOOD_COLOR, 5, 0.55, 0.45));

        this._armIdentity = Mat4.create();
        this._viewProjection = Mat4.create();
        this._axeMatrix = Mat4.create();
        this._weaponMatrix = Mat4.create();
        this._viewFraming = Mat4.create();

        this._work = null;
        this._workElapsed = 0;
        this._workBlend = 0;
        this._time = 0;
        this._moveAmount = 0;
        this._swingElapsed = Infinity;
        this._swingDuration = AXE_SWING_DURATION;
        this._impactEmitted = false;
        this._activeSwingDirection = 1;
        this._nextSwingDirection = 1;
        this.weaponId = 'fist';
        this._bowCharging = false;
        this._bowChargeElapsed = 0;
        this._bowReleaseElapsed = Infinity;
    }

    load(assetManager) {
        this.survivorArms = Object.fromEntries(['right', 'left'].map(side => [side,
            assetManager.models[CharacterRegistry.SURVIVOR_PATH + `arm-${side}.glb`]]));
        this.axe = assetManager.models['survival:axe'] || null;
        this.tools = {
            hammer: assetManager.models['campaign:survival_tool-hammer'],
            iron_axe: assetManager.models['campaign:survival_tool-axe-upgraded'],
            stone_pickaxe: assetManager.models['campaign:survival_tool-pickaxe'],
            iron_pickaxe: assetManager.models['campaign:survival_tool-pickaxe-upgraded'],
        };
        this.fishingRod = assetManager.models['campaign:quaternius_fishing_rod'];
        this.props = Object.fromEntries(['food_coconut-half', 'food_carrot', 'food_meat-cooked',
            'food_fish', 'food_mushroom', 'food_bowl-soup', 'food_bag', 'campaign_hook'].map(id =>
            [id, assetManager.models[`campaign:${id}`]]));
    }

    update(deltaTime, isMoving) {
        this._time += deltaTime;
        this._workElapsed = (this._workElapsed || 0) + deltaTime;
        if (this._work?.once && this._workElapsed >= WORK_DURATIONS[this._work.kind]) {
            this._lastWorkPose = this._getWorkPose();
            this._lastWorkState = { ...this._work, elapsed: WORK_DURATIONS[this._work.kind] };
            this._work = null;
        }
        this._workBlend = Math.max(0, Math.min(1, (this._workBlend || 0) + (this._work ? 1 : -1) * deltaTime * 8));
        const targetMove = isMoving ? 1 : 0;
        this._moveAmount += (targetMove - this._moveAmount) * Math.min(1, deltaTime * 9);
        const previousSwingElapsed = this._swingElapsed;
        this._swingElapsed += deltaTime;
        if (this._bowCharging) this._bowChargeElapsed += deltaTime;
        this._bowReleaseElapsed += deltaTime;
        const profile = getWeaponProfile(this.weaponId) || getWeaponProfile('fist');
        const impactTime = profile.impactTime ?? AXE_IMPACT_TIME;
        if (!this._impactEmitted && previousSwingElapsed < impactTime
            && this._swingElapsed >= impactTime) {
            this._impactEmitted = true;
            return { type: 'impact', weaponId: this.weaponId };
        }
        return null;
    }

    setActivity(activity) {
        if (activity) {
            if (this._work?.kind !== activity.kind || (activity.kind === 'hook' && this._work?.phase !== activity.phase)) this._workElapsed = 0;
            this._work = { ...activity, once: false };
        } else if (this._work && !this._work.once) {
            // Keep the final pose while blending back to the equipped weapon.
            this._lastWorkPose = this._getWorkPose();
            this._lastWorkState = { ...this._work, elapsed: this._workElapsed };
            this._work = null;
        }
    }

    playAction(kind, itemId = null) {
        if (!WORK_DURATIONS[kind] || this._work && !this._work.once) return;
        if (this._bowCharging || this._swingElapsed < this._swingDuration) return;
        if (this._work?.once && this._work.kind === kind && this._workElapsed < 0.08) return;
        this._work = { kind, once: true, itemId };
        this._workElapsed = 0;
    }

    cancelActivity() {
        this._work = null;
        this._lastWorkPose = null;
        this._lastWorkState = null;
        this._workElapsed = 0;
        this._workBlend = 0;
    }

    get visualWeaponId() {
        if (this._work?.weapon) return this._work.weapon;
        if (this._work?.kind === 'build') return 'hammer';
        if (this._work?.kind === 'fish') return 'fishing_rod';
        if (this._work) return 'fist';
        return this.weaponId;
    }

    _getWorkPose() {
        if (this._work?.kind === 'mine') {
            const profile = getWeaponProfile(this._work.weapon);
            return { ...strikePose(this._workElapsed % profile.duration, profile), work: 'mine' };
        }
        return this._work ? workPose(this._work.kind, this._workElapsed, this._work.phase) : this._lastWorkPose;
    }

    triggerSwing() {
        this.beginAttack('stone_axe');
    }

    setWeapon(weaponId) {
        const nextWeapon = getWeaponProfile(weaponId) ? weaponId : 'fist';
        if (this.weaponId === nextWeapon) return;
        this.cancel();
        this.weaponId = nextWeapon;
    }

    beginAttack(weaponId = this.weaponId) {
        this.setWeapon(weaponId);
        const profile = getWeaponProfile(this.weaponId) || getWeaponProfile('fist');
        if (profile.type !== 'melee') return false;
        this._work = null;
        this._workBlend = 0;
        this._activeSwingDirection = this._nextSwingDirection;
        this._nextSwingDirection *= -1;
        this._swingElapsed = 0;
        this._swingDuration = profile.duration ?? AXE_SWING_DURATION;
        this._impactEmitted = false;
        return true;
    }

    beginBowCharge() {
        this.setWeapon('bow');
        this._work = null;
        this._workBlend = 0;
        this._bowCharging = true;
        this._bowChargeElapsed = 0;
    }

    getBowCharge() {
        const profile = getWeaponProfile('bow');
        return Math.max(0, Math.min(1, this._bowChargeElapsed / profile.fullChargeSeconds));
    }

    releaseBow() {
        const charge = this.getBowCharge();
        this._releasedBowCharge = charge;
        this._bowCharging = false;
        this._bowReleaseElapsed = 0;
        return charge;
    }

    cancel() {
        this._swingElapsed = Infinity;
        this._impactEmitted = true;
        this._bowCharging = false;
        this._bowChargeElapsed = 0;
        this._bowReleaseElapsed = Infinity;
    }

    getMotion() {
        const work = this._work || (this._workBlend > 0 ? this._lastWorkState : null);
        const mining = work?.kind === 'mine';
        const weapon = mining ? work.weapon : this.weaponId;
        const profile = getWeaponProfile(weapon) || getWeaponProfile('fist');
        const motion = firstPersonMotion({ weapon, profile,
            elapsed: mining ? (this._work ? this._workElapsed : work.elapsed) % profile.duration : this._swingElapsed,
            direction: this._activeSwingDirection,
            work: mining ? null : work?.kind,
            workElapsed: this._work ? this._workElapsed : work?.elapsed || 0,
            workDuration: work?.once ? WORK_DURATIONS[work.kind] : 0,
            workWeight: this._workBlend, phase: work?.phase,
            charge: this._bowCharging ? this.getBowCharge()
                : (this._releasedBowCharge || 0) * (1 - smoothStep(this._bowReleaseElapsed / 0.18)),
            release: this._bowReleaseElapsed,
            time: this._time, moving: this._moveAmount, reducedMotion: this.reducedMotion });
        if (mining && this._workBlend < 1) {
            const base = firstPersonMotion({ weapon: this.weaponId, profile: getWeaponProfile(this.weaponId),
                elapsed: this._swingElapsed, reducedMotion: true });
            const weight = smoothStep(this._workBlend);
            for (const side of ['left', 'right']) motion[side].position = base[side].position.map((v, i) =>
                v + (motion[side].position[i] - v) * weight);
            if (weight < 0.32) { motion.tool = base.tool; motion.twoHands = base.twoHands; }
            if (motion.tool) motion.tool.position = motion[motion.tool.id === 'bow' ? 'left' : 'right'].position;
        }
        motion.work = work?.kind || null;
        const food = { coconut: 'food_coconut-half', carrot: 'food_carrot', cooked_meat: 'food_meat-cooked',
            cooked_fish: 'food_fish', mushroom: 'food_mushroom', soup: 'food_bowl-soup' };
        if (motion.prop && work?.itemId && food[work.itemId]) motion.prop.id = food[work.itemId];
        return motion;
    }

    draw(shader, projectionMatrix, drawMode, headPitch = 0) {
        const gl = this.gl, motion = this.getMotion();
        this.lastMotion = motion;
        this.lastToolSocket = null;
        this.lastBowNock = null;
        shader.use();
        const stroke = Number.isFinite(this._swingElapsed) && this._swingElapsed < this._swingDuration
            ? Math.sin(Math.PI * this._swingElapsed / this._swingDuration) : 0;
        const bow = this._bowCharging ? smoothStep(this.getBowCharge() * 3)
            : (1 - smoothStep(this._bowReleaseElapsed / 0.25)) * (this._releasedBowCharge || 0);
        frameFirstPerson(this._viewFraming, headPitch, Math.max(stroke, bow, this._workBlend || 0));
        shader.setUniformMatrix4fv('uViewMatrix', this._viewFraming);
        // One presentation transform applies to arms, grip sockets and tools.
        const aspect = projectionMatrix[5] / projectionMatrix[0];
        Mat4.perspective(this._viewProjection, VIEWMODEL_FOV, aspect, 0.025, 12);
        shader.setUniformMatrix4fv('uProjectionMatrix', this._viewProjection);
        shader.setUniform3fv('uViewPosition', [0, 0, 0]);
        shader.setUniform3fv('uLightDirection', [-0.35, 0.78, 0.52]);
        shader.setUniform3fv('uLightColor', [1.0, 0.92, 0.82]);
        shader.setUniform1f('uLightIntensity', 0.72);
        shader.setUniform3fv('uAmbientColor', [0.58, 0.64, 0.72]);
        shader.setUniform1f('uAmbientIntensity', 0.78);
        shader.setUniform1f('uFirstPersonHeadCutoff', 1000000.0);
        gl.depthRange?.(0, 0.002);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);

        const primary = motion.tool?.id === 'bow' ? 'left' : 'right';
        const secondary = primary === 'right' ? 'left' : 'right';
        let up = motion[primary].up;
        if (motion.tool) {
            this._toolTransform(this._axeMatrix, motion.tool.position, motion.tool.rotation);
            up = Array.from(this._axeMatrix.slice(4, 7));
        }
        this._poseMotionArm(primary, motion[primary], up);
        const grip = this.survivorArms?.[primary]?.lastGrip || motion[primary].position;
        if (motion.tool) {
            this._toolTransform(this._axeMatrix, grip, motion.tool.rotation);
            if (motion.twoHands) {
                const offset = -0.115;
                motion[secondary].position = [0, 1, 2].map(i => grip[i] + this._axeMatrix[4 + i] * offset);
                motion[secondary].up = up;
            }
        }
        this._poseMotionArm(secondary, motion[secondary], motion[secondary].up);
        for (const side of ['right', 'left']) this.survivorArms?.[side]?.draw(shader, this._armIdentity, drawMode);
        this._drawMotionTool(shader, drawMode, motion, grip);
        if (motion.prop) this._drawMotionProp(shader, drawMode, motion.prop);
        if (motion.stir && this._workBlend > 0.65) {
            const hand = this.survivorArms.right.lastGrip;
            this._cameraSegment(shader, drawMode, this.spearShaft, hand,
                [hand[0] - 0.025, hand[1] - 0.10, hand[2] - 0.01], 0.006);
        }
        if (motion.rope) {
            const left = this.survivorArms.left.lastGrip, right = this.survivorArms.right.lastGrip;
            this._cameraSegment(shader, drawMode, this.bowString, left, right, 0.004);
            this._cameraSegment(shader, drawMode, this.bowString, left, [0, -0.18, -1.2], 0.004);
        }
        gl.depthRange?.(0, 1);
    }

    _poseMotionArm(side, target, up) {
        const arm = this.survivorArms?.[side];
        if (!arm) return;
        arm.poseGrip(target.position, ARM_SHOULDERS[side], side === 'right' ? 1 : -1,
            up, target.pole || [side === 'right' ? 0.42 : -0.42, -0.60, 0.03]);
    }

    _toolTransform(out, position, rotation = [0, 0, 0]) {
        Mat4.identity(out);
        Mat4.translate(out, out, position);
        Mat4.rotateY(out, out, rotation[1]);
        Mat4.rotateX(out, out, rotation[0]);
        Mat4.rotateZ(out, out, rotation[2]);
    }

    _heldCalibration(model, desiredHeight) {
        if (!model) return null;
        if (model === this.axe) return { scale: desiredHeight / 0.55, socket: [0.03656, 0.11, 0] };
        const height = model.targetSize?.[1] || 0.7;
        let x = 0, z = 0;
        const data = model.collisionGeometry;
        if (data?.length) {
            let count = 0;
            for (let i = 0; i < data.length; i += 3) if (data[i + 1] < height * 0.22) {
                x += data[i]; z += data[i + 2]; count++;
            }
            if (count) { x /= count; z /= count; }
        }
        return { scale: desiredHeight / height, socket: [x, height * 0.20, z] };
    }

    _drawHeldModel(shader, mode, model, desiredHeight) {
        if (!model) return;
        const calibration = this._heldCalibration(model, desiredHeight);
        Mat4.copy(this._weaponMatrix, this._axeMatrix);
        Mat4.scale(this._weaponMatrix, this._weaponMatrix, Array(3).fill(calibration.scale));
        Mat4.translate(this._weaponMatrix, this._weaponMatrix, calibration.socket.map(v => -v));
        this.lastToolSocket = [0, 1, 2].map(row => this._weaponMatrix[row] * calibration.socket[0]
            + this._weaponMatrix[4 + row] * calibration.socket[1] + this._weaponMatrix[8 + row] * calibration.socket[2]
            + this._weaponMatrix[12 + row]);
        if (model.drawables) model.draw(shader, this._weaponMatrix, mode);
        else { shader.setUniformMatrix4fv('uModelMatrix', this._weaponMatrix); model.draw(mode); }
    }

    _drawMotionTool(shader, mode, motion, grip) {
        const id = motion.tool?.id;
        if (!id) return;
        if (id === 'bow') { this._drawMotionBow(shader, mode, motion); return; }
        if (id === 'spear') {
            Mat4.copy(this._weaponMatrix, this._axeMatrix);
            Mat4.translate(this._weaponMatrix, this._weaponMatrix, [0, -0.23, 0]);
            Mat4.scale(this._weaponMatrix, this._weaponMatrix, [0.018, 1.15, 0.018]);
            shader.setUniformMatrix4fv('uModelMatrix', this._weaponMatrix); this.spearShaft.draw(mode);
            Mat4.copy(this._weaponMatrix, this._axeMatrix);
            Mat4.translate(this._weaponMatrix, this._weaponMatrix, [0, 0.92, 0]);
            Mat4.scale(this._weaponMatrix, this._weaponMatrix, [0.038, 0.16, 0.025]);
            shader.setUniformMatrix4fv('uModelMatrix', this._weaponMatrix); this.spearTip.draw(mode);
            this.lastToolSocket = grip.slice();
            return;
        }
        const model = id === 'stone_axe' ? this.axe : id === 'fishing_rod' ? this.fishingRod : this.tools?.[id];
        const height = id.includes('pickaxe') ? 0.56 : id === 'hammer' ? 0.34 : id === 'fishing_rod' ? 0.84 : 0.46;
        this._drawHeldModel(shader, mode, model, height);
    }

    _segmentBetween(out, start, end, radius) {
        const dx = end[0] - start[0], dy = end[1] - start[1], dz = end[2] - start[2];
        Mat4.translate(out, out, start);
        Mat4.rotateY(out, out, Math.atan2(dx, dz));
        Mat4.rotateX(out, out, Math.atan2(Math.hypot(dx, dz), dy));
        Mat4.scale(out, out, [radius, Math.hypot(dx, dy, dz), radius]);
    }

    _cameraSegment(shader, mode, mesh, a, b, radius) {
        Mat4.identity(this._weaponMatrix);
        this._segmentBetween(this._weaponMatrix, a, b, radius);
        shader.setUniformMatrix4fv('uModelMatrix', this._weaponMatrix);
        mesh.draw(mode);
    }

    _drawMotionBow(shader, mode, motion) {
        const hold = this.survivorArms.left.lastGrip;
        const nock = this.survivorArms.right.lastGrip;
        const c = motion.charge || 0;
        const curve = [[0, -0.27, 0.09 + c * 0.025], [0, -0.15, 0.025], [0, 0, 0],
            [0, 0.15, 0.025], [0, 0.27, 0.09 + c * 0.025]].map(p => p.map((v, i) => v + hold[i]));
        for (let i = 0; i < curve.length - 1; i++) this._cameraSegment(shader, mode, this.bowLimb, curve[i], curve[i + 1], 0.012);
        // On release the string springs forward immediately while the drawing
        // hand follows through separately, then returns to the next arrow.
        const release = this._bowReleaseElapsed;
        const stringNock = release < 0.18 ? nock.map((v, i) => v
            + ([hold[0], hold[1], hold[2] + 0.09 + c * 0.025][i] - v) * smoothStep(release / 0.045)) : nock;
        for (const end of [curve[0], curve.at(-1)]) this._cameraSegment(shader, mode, this.bowString, end, stringNock, 0.003);
        if (this._bowReleaseElapsed < 0.18) return;
        const tip = [hold[0], hold[1], hold[2] - 0.48];
        this._cameraSegment(shader, mode, this.arrow, nock, tip, 0.006);
        this.lastBowNock = nock.slice();
    }

    _drawMotionProp(shader, mode, prop) {
        const model = this.props?.[prop.id], grip = this.survivorArms?.[prop.side]?.lastGrip;
        if (!model || !grip) return;
        const size = model.targetSize || [1, 1, 1], scale = prop.size / Math.max(...size);
        const offset = prop.id === 'campaign_hook' ? [0, 0, 0] : [0, 0.06, -0.07];
        this._toolTransform(this._weaponMatrix, grip.map((v, i) => v + offset[i]), [prop.tilt || 0, 0, 0]);
        Mat4.scale(this._weaponMatrix, this._weaponMatrix, [scale, scale, scale]);
        Mat4.translate(this._weaponMatrix, this._weaponMatrix, [0, -size[1] * 0.35, 0]);
        model.draw(shader, this._weaponMatrix, mode);
    }

    _getWeaponPose() {
        const work = this._getWorkPose();
        if (work && this._workBlend > 0) {
            const weight = smoothStep(this._workBlend);
            return { ...work, roll: work.roll * weight, pitch: work.pitch * weight,
                x: (work.x || 0) * weight, y: (work.y || 0) * weight, z: work.z * weight };
        }
        if (this.weaponId === 'bow') {
            const charge = this._bowCharging ? this.getBowCharge() : 0;
            const releaseKick = this._bowReleaseElapsed < 0.22
                ? Math.sin(this._bowReleaseElapsed / 0.22 * Math.PI) : 0;
            return { roll: -charge * 5 * DEG_TO_RAD, pitch: -charge * 4 * DEG_TO_RAD,
                z: charge * 0.08 - releaseKick * 0.045, charge };
        }
        return strikePose(this._swingElapsed, getWeaponProfile(this.weaponId) || getWeaponProfile('fist'), this._activeSwingDirection);
    }

    _getSwingPose() {
        return strikePose(this._swingElapsed, getWeaponProfile(this.weaponId) || getWeaponProfile('stone_axe'), this._activeSwingDirection);
    }



    _createTaperedCylinderData(color, segments, bottomRadius, topRadius) {
        const positions = [];
        const normals = [];
        const colors = [];
        const texCoords = [];
        const indices = [];

        const addVertex = (position, normal, uv) => {
            positions.push(...position);
            normals.push(...normal);
            colors.push(...color);
            texCoords.push(...uv);
            return positions.length / 3 - 1;
        };

        for (let i = 0; i < segments; i++) {
            const a0 = i / segments * Math.PI * 2;
            const a1 = (i + 1) / segments * Math.PI * 2;
            const c0 = Math.cos(a0), s0 = Math.sin(a0);
            const c1 = Math.cos(a1), s1 = Math.sin(a1);
            const b0 = addVertex([c0 * bottomRadius, 0, s0 * bottomRadius], [c0, 0, s0], [i / segments, 0]);
            const b1 = addVertex([c1 * bottomRadius, 0, s1 * bottomRadius], [c1, 0, s1], [(i + 1) / segments, 0]);
            const t0 = addVertex([c0 * topRadius, 1, s0 * topRadius], [c0, 0, s0], [i / segments, 1]);
            const t1 = addVertex([c1 * topRadius, 1, s1 * topRadius], [c1, 0, s1], [(i + 1) / segments, 1]);
            indices.push(b0, t0, b1, b1, t0, t1);

            const bottomCenter = addVertex([0, 0, 0], [0, -1, 0], [0.5, 0.5]);
            const bottom0 = addVertex([c0 * bottomRadius, 0, s0 * bottomRadius], [0, -1, 0], [0, 0]);
            const bottom1 = addVertex([c1 * bottomRadius, 0, s1 * bottomRadius], [0, -1, 0], [1, 0]);
            indices.push(bottomCenter, bottom0, bottom1);

            const topCenter = addVertex([0, 1, 0], [0, 1, 0], [0.5, 0.5]);
            const top0 = addVertex([c0 * topRadius, 1, s0 * topRadius], [0, 1, 0], [0, 1]);
            const top1 = addVertex([c1 * topRadius, 1, s1 * topRadius], [0, 1, 0], [1, 1]);
            indices.push(topCenter, top1, top0);
        }

        return {
            positions: new Float32Array(positions),
            normals: new Float32Array(normals),
            colors: new Float32Array(colors),
            texCoords: new Float32Array(texCoords),
            indices: new Uint32Array(indices),
        };
    }

    delete() {
        if (this.spearShaft) this.spearShaft.delete();
        if (this.spearTip) this.spearTip.delete();
        if (this.bowLimb) this.bowLimb.delete();
        if (this.bowString) this.bowString.delete();
        if (this.arrow) this.arrow.delete();
        this.spearShaft = null;
        this.spearTip = null;
        this.bowLimb = null;
        this.bowString = null;
        this.arrow = null;
        this.axe = null;
        this.tools = null;
        this.props = null;
        this.fishingRod = null;
        // Weighted FBX arms are shared assets owned by AssetManager.
        this.survivorArms = null;
    }
}
