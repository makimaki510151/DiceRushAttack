import { getSkillById } from "./data/skills.js";

/**
 * @typedef {{ value: number, usedReroll?: boolean }} WorkingDie
 * @typedef {import('./data/dice.js').DiceDef} DiceDef
 * @typedef {{
 *   rng: import('./rng.js').Rng,
 *   diceDefs: DiceDef[],
 *   working: WorkingDie[],
 *   log: string[],
 *   flatBonus: number,
 *   initialRolls: number[],
 * }} ResolveCtx
 */

/**
 * @param {DiceDef[]} diceDefs
 * @param {string[]} skillIds
 * @param {import('./rng.js').Rng} rng
 */
export function resolveBattle(diceDefs, skillIds, rng) {
  /** @type {WorkingDie[]} */
  const working = diceDefs.map(() => ({
    value: 0,
    usedReroll: false,
  }));

  for (let i = 0; i < diceDefs.length; i++) {
    const faces = diceDefs[i].faces;
    working[i].value = faces[rng.int(faces.length)];
  }

  const initialRolls = working.map((w) => w.value);

  /** @type {ResolveCtx} */
  const ctx = {
    rng,
    diceDefs,
    working,
    log: [],
    flatBonus: 0,
    initialRolls,
  };

  const skills = skillIds
    .map((id) => getSkillById(id))
    .filter(Boolean)
    .sort((a, b) => a.priority - b.priority);

  for (const s of skills) {
    s.apply(ctx);
  }

  const sumDice = ctx.working.reduce((a, w) => a + w.value, 0);
  const total = sumDice + ctx.flatBonus;

  return {
    finalValues: ctx.working.map((w) => w.value),
    sumDice,
    flatBonus: ctx.flatBonus,
    totalDamage: total,
    log: ctx.log,
    initialRolls,
  };
}
