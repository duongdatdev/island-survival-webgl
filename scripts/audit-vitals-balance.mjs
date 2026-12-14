import { writeFile } from 'node:fs/promises';
import { CampaignWorldGenerator } from '../src/gameplay/world/CampaignWorldGenerator.js';
import { PLAYER_BALANCE, EXPOSURE_BALANCE, CAMPAIGN_EXPOSURE_BALANCE } from '../src/gameplay/BalanceConfig.js';
import { CAMPAIGN_BALANCE } from '../src/gameplay/CampaignDatabase.js';
import { ExposureSystem } from '../src/systems/ExposureSystem.js';

// Terrain/graded-trail estimates, not collision-aware traversal or a human playtest.
const samples = [];
for (let seed = 0; seed < 24; seed++) {
    const g = new CampaignWorldGenerator();
    const world = g.generate(`vitals-audit-${seed}`, {}, false, { mesh: false, props: false });
    let dryArea = 0;
    for (let x = -318; x < 320; x += 4) for (let z = -318; z < 320; z += 4) {
        if (g.getHeight(x, z) >= 0.15) dryArea += 16;
    }
    const trailLength = (a, b) => {
        let length = 0, previous = a;
        const steps = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]));
        for (let step = 1; step <= steps; step++) {
            const t = step / steps, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
            const next = [x, g.getHeight(x, z), z];
            length += Math.hypot(...next.map((v, i) => v - previous[i])); previous = next;
        }
        return length;
    };
    const edges = world.paths.map(([a, b]) => ({
        a: world.pois.find(p => p.position === a).id, b: world.pois.find(p => p.position === b).id,
        meters: trailLength(a, b),
    }));
    const distances = Object.fromEntries(world.pois.map(p => [p.id, p.id === 'waterfall' ? 0 : Infinity]));
    for (let pass = 0; pass < world.pois.length; pass++) for (const { a, b, meters } of edges) {
        distances[a] = Math.min(distances[a], distances[b] + meters);
        distances[b] = Math.min(distances[b], distances[a] + meters);
    }
    const farthest = Math.max(...Object.values(distances).filter(Number.isFinite));
    samples.push({ seed: world.seed, radius: g.island.radius, dryAreaSquareMeters: dryArea,
        spawnToWaterMeters: trailLength(world.spawnPosition, g.poiById.waterfall.position),
        farthestLandPOIToWaterTrailMeters: farthest,
        farthestLandPOIToWaterWalkingSeconds: farthest / PLAYER_BALANCE.walkSpeed,
        completeTrailNetworkMeters: edges.reduce((sum, edge) => sum + edge.meters, 0),
        wreckDepthMeters: -g.poiById.offshore_wreck.position[1], edges });
}
const range = key => ({ min: Math.min(...samples.map(s => s[key])), max: Math.max(...samples.map(s => s[key])) });
function exposureScenarios(balance) {
const scenarios = {};
for (const [name, context] of Object.entries({ nightRain: { isNight: true, rainFactor: 1 },
    dayWater: { inWater: true }, nightWater: { inWater: true, isNight: true }, dryNight: { isNight: true } })) {
    const exposure = new ExposureSystem({}, balance);
    let coldAt = null, freezingAt = null, damage = 0;
    for (let second = 1; second <= 600; second++) {
        damage += exposure.update(1, context).damage;
        if (coldAt === null && exposure.warmth < 40) coldAt = second;
        if (freezingAt === null && exposure.warmth < 20) freezingAt = second;
    }
    scenarios[name] = { coldAt, freezingAt, damageOverTenMinutes: damage };
}
return scenarios;
}
const cached = await import('node:fs/promises').then(async fs => {
    try {
        const data = JSON.parse(await fs.readFile(new URL('../tasks/island-traversal.json', import.meta.url), 'utf8'));
        return { source: 'tasks/island-traversal.json', warning: 'Historical traversal with full vitals/protection; not a balance acceptance test.',
            walkedMeters: data.legs.reduce((sum, leg) => sum + leg.walked, 0),
            playSeconds: data.legs.reduce((sum, leg) => sum + leg.playSeconds, 0) };
    } catch { return null; }
});
const report = { seedCount: samples.length, method: '4 m dry-land grid; 1 m terrain samples on graded trails. Excludes props, interiors, search and combat. Water routes follow the trail graph; offshore wreck is excluded.',
    ranges: Object.fromEntries(['radius', 'dryAreaSquareMeters', 'spawnToWaterMeters', 'farthestLandPOIToWaterTrailMeters',
        'farthestLandPOIToWaterWalkingSeconds', 'completeTrailNetworkMeters', 'wreckDepthMeters'].map(key => [key, range(key)])),
    baselineExposure: exposureScenarios(EXPOSURE_BALANCE), campaignExposure: exposureScenarios(CAMPAIGN_EXPOSURE_BALANCE),
    currentMetabolism: { hungerMinutes: 100 / CAMPAIGN_BALANCE.hungerDrainPerSecond / 60,
        thirstMinutes: 100 / CAMPAIGN_BALANCE.thirstDrainPerSecond / 60 }, historicalTraversal: cached, samples };
await writeFile(new URL('../tasks/vitals-balance-audit.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ ...report, samples: undefined }, null, 2));
