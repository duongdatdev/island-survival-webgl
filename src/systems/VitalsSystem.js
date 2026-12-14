import { PLAYER_BALANCE, SURVIVAL_BALANCE } from '../gameplay/BalanceConfig.js';


export class VitalsSystem {
    constructor() {
        this.hunger = 100;
        this.thirst = 100;
        this.stamina = 100;
        this.health = 100;

        this.hungerDrainRate = SURVIVAL_BALANCE.hungerDrainPerSecond;
        this.thirstDrainRate = SURVIVAL_BALANCE.thirstDrainPerSecond;
        this.healthDrainRate = SURVIVAL_BALANCE.depletedHealthDrainPerSecond;

        this.staminaDrainRate = PLAYER_BALANCE.staminaDrainPerSecond;
        this.staminaRegenRate = PLAYER_BALANCE.staminaRegenPerSecond;
        this.sprintRecoveryThreshold = PLAYER_BALANCE.sprintRecoveryThreshold;
        this.sprintHungerMultiplier = 1;
        this.sprintThirstMultiplier = 1;
        this._sprintLocked = false;

        this.onChange = null;

        this.onGameOver = null;

        this._isGameOver = false;
    }

    update(deltaTime, isSprinting, staminaRegenMultiplier = 1) {
        if (this._isGameOver || deltaTime <= 0) return;

        const sprintSeconds = isSprinting && !this._sprintLocked && this.stamina > 0
            ? Math.min(deltaTime, this.staminaDrainRate > 0 ? this.stamina / this.staminaDrainRate : deltaTime) : 0;
        const timeToZero = (value, rate, multiplier) => {
            if (rate <= 0) return Infinity;
            const sprintLoss = rate * multiplier * sprintSeconds;
            return value <= sprintLoss ? value / (rate * multiplier)
                : sprintSeconds + (value - sprintLoss) / rate;
        };
        const hungerTimeToZero = timeToZero(this.hunger, this.hungerDrainRate, this.sprintHungerMultiplier);
        const thirstTimeToZero = timeToZero(this.thirst, this.thirstDrainRate, this.sprintThirstMultiplier);
        const depletedDuration = Math.max(
            0,
            deltaTime - Math.min(hungerTimeToZero, thirstTimeToZero)
        );

        this._setVital('hunger', this.hunger - this.hungerDrainRate * (deltaTime + sprintSeconds * (this.sprintHungerMultiplier - 1)));
        this._setVital('thirst', this.thirst - this.thirstDrainRate * (deltaTime + sprintSeconds * (this.sprintThirstMultiplier - 1)));

        if (this.stamina <= 0) this._sprintLocked = true;

        if (isSprinting && !this._sprintLocked) {
            this._setVital('stamina', this.stamina - this.staminaDrainRate * deltaTime);
            if (this.stamina <= 0) this._sprintLocked = true;
        } else {
            if (this.stamina < 100) {
                const regenMultiplier = Math.max(0, staminaRegenMultiplier);
                this._setVital(
                    'stamina',
                    this.stamina + this.staminaRegenRate * regenMultiplier * deltaTime
                );
            }
            if (this._sprintLocked && this.stamina >= this.sprintRecoveryThreshold) {
                this._sprintLocked = false;
            }
        }

        if (depletedDuration > 0) {
            this._setVital('health', this.health - this.healthDrainRate * depletedDuration);
        }

        this._checkGameOver();
    }

    eat(amount = 40) {
        this._setVital('hunger', this.hunger + amount);
    }

    drink(amount = 50) {
        this._setVital('thirst', this.thirst + amount);
    }

    heal(amount = 20) {
        this._setVital('health', this.health + amount);
    }

    applyDamage(amount, cause = 'unknown') {
        if (this._isGameOver || !Number.isFinite(amount) || amount <= 0) return 0;
        const previousHealth = this.health;
        this.lastDamageCause = cause;
        this._setVital('health', this.health - amount);
        this._checkGameOver();
        return previousHealth - this.health;
    }

    canSprint() {
        return !this._sprintLocked && this.stamina > 0;
    }

    getAll() {
        return {
            hunger: this.hunger,
            thirst: this.thirst,
            stamina: this.stamina,
            health: this.health
        };
    }

    reset() {
        this._isGameOver = false;
        this._sprintLocked = false;
        this._setVital('hunger', 100);
        this._setVital('thirst', 100);
        this._setVital('stamina', 100);
        this._setVital('health', 100);
    }

    _setVital(id, value) {
        const clamped = Math.max(0, Math.min(100, value));
        this[id] = clamped;
        if (this.onChange) {
            this.onChange(id, clamped, 100);
        }
    }

    _checkGameOver() {
        if (this.health > 0 || this._isGameOver) return;
        this._isGameOver = true;
        if (this.onGameOver) this.onGameOver();
    }
}
