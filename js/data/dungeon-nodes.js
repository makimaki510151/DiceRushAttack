/**
 * 左→右に進むノード列。敵は固定ID、宝箱はランダム中身は game-state で生成。
 * @typedef {{ type: 'chest' } | { type: 'enemy', enemyId: string }} DungeonNode
 */

/** @type {DungeonNode[]} */
export const DUNGEON_LAYOUT = [
  { type: "chest" },
  { type: "enemy", enemyId: "moss_slime" },
  { type: "chest" },
  { type: "enemy", enemyId: "cave_bat" },
  { type: "chest" },
  { type: "chest" },
  { type: "enemy", enemyId: "rock_crab" },
  { type: "chest" },
  { type: "enemy", enemyId: "shadow_knight" },
  { type: "chest" },
  { type: "enemy", enemyId: "deep_wyrm" },
];

export const NODE_SPACING = 220;
