/**
 * 左→右に進むノード列（敵のみ）。宝箱は戦闘勝利後に出現する。
 * @typedef {{ type: 'enemy', enemyId: string }} DungeonNode
 */

/** @type {DungeonNode[]} */
export const DUNGEON_LAYOUT = [
  { type: "enemy", enemyId: "moss_slime" },
  { type: "enemy", enemyId: "cave_bat" },
  { type: "enemy", enemyId: "rock_crab" },
  { type: "enemy", enemyId: "shadow_knight" },
  { type: "enemy", enemyId: "deep_wyrm" },
];

export const NODE_SPACING = 220;
