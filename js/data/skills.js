/**
 * パッシブは battle パイプラインで順に適用される。
 * @typedef {{
 *   id: string,
 *   name: string,
 *   description: string,
 *   priority: number,
 *   apply: (ctx: import('../battle-resolve.js').ResolveCtx) => void
 * }} SkillDef
 */

/** @type {SkillDef[]} */
export const SKILL_POOL = [
  {
    id: "reroll_ones",
    name: "不屈の1",
    description: "出目1のダイスを、それぞれ1回だけ振り直す。",
    priority: 10,
    apply(ctx) {
      const { rng, working, log, diceDefs } = ctx;
      for (let i = 0; i < working.length; i++) {
        if (working[i].usedReroll) continue;
        if (working[i].value !== 1) continue;
        const faces = diceDefs[i].faces;
        const nv = faces[rng.int(faces.length)];
        log.push(`「不屈の1」: ダイス${i + 1} を振り直し ${working[i].value} → ${nv}`);
        working[i].value = nv;
        working[i].usedReroll = true;
      }
    },
  },
  {
    id: "plus_one_all",
    name: "鍛錬",
    description: "すべての出目に +1。",
    priority: 30,
    apply(ctx) {
      const { working, log } = ctx;
      for (let i = 0; i < working.length; i++) {
        working[i].value += 1;
      }
      log.push("「鍛錬」: すべて +1");
    },
  },
  {
    id: "double_four_plus",
    name: "渾身",
    description: "出目が4以上なら、そのダイスの値を2倍にする。",
    priority: 50,
    apply(ctx) {
      const { working, log } = ctx;
      for (let i = 0; i < working.length; i++) {
        const v = working[i].value;
        if (v >= 4) {
          working[i].value = v * 2;
          log.push(`「渾身」: ダイス${i + 1} (${v}) を2倍 → ${working[i].value}`);
        }
      }
    },
  },
  {
    id: "first_plus_three",
    name: "先制の一撃",
    description: "先頭のダイスの出目に +3。",
    priority: 40,
    apply(ctx) {
      const { working, log } = ctx;
      if (!working.length) return;
      const v = working[0].value;
      working[0].value = v + 3;
      log.push(`「先制の一撃」: ダイス1 に +3 (${v} → ${working[0].value})`);
    },
  },
  {
    id: "triple_six_bonus",
    name: "六の祝祭",
    description: "最初の出目に6が1つでもあれば、合計に +4。",
    priority: 60,
    apply(ctx) {
      const { initialRolls, log } = ctx;
      if (!initialRolls.some((v) => v === 6)) return;
      ctx.flatBonus += 4;
      log.push("「六の祝祭」: 初回出目に6があったため合計 +4");
    },
  },
  {
    id: "low_to_three",
    name: "底上げ",
    description: "出目が2以下のダイスを3にそろえる。",
    priority: 20,
    apply(ctx) {
      const { working, log } = ctx;
      for (let i = 0; i < working.length; i++) {
        if (working[i].value <= 2) {
          log.push(`「底上げ」: ダイス${i + 1} ${working[i].value} → 3`);
          working[i].value = 3;
        }
      }
    },
  },
];

/**
 * @param {string} id
 * @returns {SkillDef | undefined}
 */
export function getSkillById(id) {
  return SKILL_POOL.find((s) => s.id === id);
}

/**
 * @param {import('../rng.js').Rng} rng
 * @param {number} count
 * @param {Set<string>} [excludeIds]
 */
export function pickRandomSkillOptions(rng, count, excludeIds) {
  let pool = SKILL_POOL.filter((s) => !excludeIds?.has(s.id));
  if (pool.length < count) pool = [...SKILL_POOL];
  return rng.pickManyUnique(pool, count);
}
