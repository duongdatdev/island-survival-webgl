import { EXPOSURE_BALANCE } from '../gameplay/BalanceConfig.js';

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export class ExposureSystem {
    constructor(initialState = {}, balance = EXPOSURE_BALANCE) {
        this.balance = balance;
        this.wetness = clamp(initialState.wetness ?? 0, 0, this.balance.maximum);
        this.warmth = clamp(initialState.warmth ?? 100, 0, this.balance.maximum);
    }

    update(deltaTime, context = {}) {
        const duration = Math.max(0, Number.isFinite(deltaTime) ? deltaTime : 0);
        const sheltered = !!context.sheltered && !context.inWater;
        const rainFactor = sheltered ? 0 : clamp(context.rainFactor ?? 0, 0, 1);
        const fireIntensityMultiplier = clamp(context.fireIntensityMultiplier ?? 0, 0, 1);
        const inWater = !!context.inWater;
        const isNight = !!context.isNight;
        const nearCampfire = !!context.nearCampfire;
        let remaining = duration;
        let damage = 0;

        while (remaining > 0.000001) {
            const step = Math.min(this.balance.maximumSubstep, remaining);
            const previousWetness = this.wetness;
            const wetnessRate = this._getWetnessRate({
                rainFactor,
                fireIntensityMultiplier,
                inWater,
                isNight,
                nearCampfire,
            });
            this.wetness = clamp(
                previousWetness + wetnessRate * step,
                0,
                this.balance.maximum
            );
            const averageWetness = (previousWetness + this.wetness) * 0.5;
            const previousWarmth = this.warmth;
            const warmthRate = this._getWarmthRate({
                rainFactor,
                fireIntensityMultiplier,
                inWater,
                isNight,
                nearCampfire,
                sheltered,
                wetness: averageWetness,
            });
            this.warmth = clamp(
                previousWarmth + warmthRate * step,
                0,
                this.balance.maximum
            );
            damage += (this._getDamageRate(previousWarmth) + this._getDamageRate(this.warmth))
                * 0.5 * step;
            remaining -= step;
        }

        return { ...this.getModifiers(), damage };
    }

    _getWetnessRate({ rainFactor, fireIntensityMultiplier, inWater, isNight, nearCampfire }) {
        const rates = this.balance.wetness;
        let rate = 0;
        if (inWater) rate += rates.waterGainPerSecond;
        rate += rates.rainGainPerSecond * rainFactor;
        if (!inWater && rainFactor <= 0.0001) {
            rate -= isNight ? rates.nightDryPerSecond : rates.dayDryPerSecond;
        }
        if (nearCampfire) rate -= rates.campfireDryPerSecond * fireIntensityMultiplier;
        return rate;
    }

    _getWarmthRate({
        rainFactor,
        fireIntensityMultiplier,
        inWater,
        isNight,
        nearCampfire,
        wetness,
        sheltered,
    }) {
        const rates = this.balance.warmth;
        let rate = 0;
        if (isNight) rate -= rates.nightLossPerSecond * (sheltered ? 0.25 : 1);
        rate -= rates.rainLossPerSecond * rainFactor;
        rate -= rates.wetnessLossPerSecond * (wetness / this.balance.maximum);
        if (inWater) rate -= rates.waterLossPerSecond;
        if (!isNight && !inWater && rainFactor <= 0.0001 && wetness < 10) {
            rate += rates.dayRecoveryPerSecond;
        }
        if (nearCampfire) {
            rate += rates.campfireRecoveryPerSecond * fireIntensityMultiplier;
        }
        return rate;
    }

    _getDamageRate(warmth) {
        if (warmth >= this.balance.freezingThreshold) return 0;
        const severity = 1 - warmth / this.balance.freezingThreshold;
        return this.balance.maximumHealthLossPerSecond * clamp(severity, 0, 1);
    }

    getModifiers() {
        let state = 'normal';
        let staminaRegenMultiplier = 1;
        let speedMultiplier = 1;

        if (this.warmth < this.balance.freezingThreshold) {
            state = 'freezing';
            staminaRegenMultiplier = this.balance.minimumStaminaRegenMultiplier;
            speedMultiplier = this.balance.freezingSpeedMultiplier;
        } else if (this.warmth < this.balance.coldThreshold) {
            state = 'cold';
            const range = this.balance.coldThreshold - this.balance.freezingThreshold;
            const warmthBlend = (this.warmth - this.balance.freezingThreshold) / range;
            staminaRegenMultiplier = this.balance.minimumStaminaRegenMultiplier
                + (1 - this.balance.minimumStaminaRegenMultiplier) * warmthBlend;
        }

        return { state, staminaRegenMultiplier, speedMultiplier };
    }

    getSnapshot() {
        return { warmth: this.warmth, wetness: this.wetness };
    }

    getPresentation() {
        const wetnessIcon = this.wetness < 10
            ? ''
            : this.wetness < 50
                ? '💧'
                : this.wetness < 80
                    ? '💦'
                    : '🌊';
        const coldSeverity = clamp(
            (this.balance.coldThreshold - this.warmth) / this.balance.coldThreshold,
            0,
            1
        );
        return {
            ...this.getModifiers(),
            wetnessIcon,
            coldVignetteOpacity: coldSeverity * 0.65,
        };
    }

    setState(state = {}) {
        this.warmth = clamp(state.warmth ?? 100, 0, this.balance.maximum);
        this.wetness = clamp(state.wetness ?? 0, 0, this.balance.maximum);
    }
}
