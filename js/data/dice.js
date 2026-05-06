/** @typedef {{ id: string, name: string, faces: number[], color: string }} DiceDef */

/** @type {DiceDef[]} */
export const DICE_POOL = [
  {
    id: "d6_std",
    name: "標準6面",
    faces: [1, 2, 3, 4, 5, 6],
    color: "#c9b8a4",
  },
  {
    id: "d6_high",
    name: "ハイロール（4〜6）",
    faces: [4, 5, 6, 4, 5, 6],
    color: "#e8a060",
  },
  {
    id: "d6_low",
    name: "ロール（1〜3）",
    faces: [1, 2, 3, 1, 2, 3],
    color: "#88a8d8",
  },
  {
    id: "d6_even",
    name: "偶数ダイス",
    faces: [2, 2, 4, 4, 6, 6],
    color: "#a8d888",
  },
  {
    id: "d6_odd",
    name: "奇数ダイス",
    faces: [1, 1, 3, 3, 5, 5],
    color: "#d8a8e8",
  },
  {
    id: "d6_five_six",
    name: "鉄壁の5-6",
    faces: [5, 5, 5, 6, 6, 6],
    color: "#e85858",
  },
  {
    id: "d6_spike",
    name: "尖り（1か6）",
    faces: [1, 1, 1, 6, 6, 6],
    color: "#f0e868",
  },
  {
    id: "d6_mid",
    name: "中庸（2〜5）",
    faces: [2, 3, 4, 5, 2, 3],
    color: "#b0c4d8",
  },
];

/**
 * @param {string} id
 * @returns {DiceDef | undefined}
 */
export function getDiceById(id) {
  return DICE_POOL.find((d) => d.id === id);
}

/**
 * @param {import('../rng.js').Rng} rng
 * @param {number} count
 * @param {Set<string>} [excludeIds]
 * @returns {DiceDef[]}
 */
export function pickRandomDiceOptions(rng, count, excludeIds) {
  let pool = DICE_POOL.filter((d) => !excludeIds?.has(d.id));
  if (pool.length < count) pool = [...DICE_POOL];
  return rng.pickManyUnique(pool, count);
}
