import { CAMPAIGN_BALANCE, CAMPAIGN_DIFFICULTY } from '../gameplay/CampaignDatabase.js';
import { CAMPAIGN_EXPOSURE_BALANCE } from '../gameplay/BalanceConfig.js';

/** Configure rates without changing saved vital levels. Safe to apply again on load. */
export function configureCampaignSurvival(vitals, exposure, difficulty = CAMPAIGN_DIFFICULTY.standard) {
    vitals.hungerDrainRate = CAMPAIGN_BALANCE.hungerDrainPerSecond * difficulty.metabolism;
    vitals.thirstDrainRate = CAMPAIGN_BALANCE.thirstDrainPerSecond * difficulty.metabolism;
    vitals.healthDrainRate = CAMPAIGN_BALANCE.depletedHealthDrainPerSecond * difficulty.damage;
    vitals.staminaDrainRate = CAMPAIGN_BALANCE.staminaDrainPerSecond;
    vitals.staminaRegenRate = CAMPAIGN_BALANCE.staminaRegenPerSecond;
    vitals.sprintRecoveryThreshold = CAMPAIGN_BALANCE.sprintRecoveryThreshold;
    vitals.sprintHungerMultiplier = CAMPAIGN_BALANCE.sprintHungerMultiplier;
    vitals.sprintThirstMultiplier = CAMPAIGN_BALANCE.sprintThirstMultiplier;
    exposure.balance = CAMPAIGN_EXPOSURE_BALANCE;
}
