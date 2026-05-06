/** @typedef {{ id: string, name: string, hp: number, flavor: string }} EnemyDef */

/** 固定配置（強さは deep に応じて少し上げるのは game-state で） */
export const ENEMIES = {
  moss_slime: {
    id: "moss_slime",
    name: "苔スライム",
    hp: 9,
    flavor: "ぷるぷるしている。油断は禁物。",
  },
  cave_bat: {
    id: "cave_bat",
    name: "洞窟コウモリ",
    hp: 11,
    flavor: "羽音だけが先に届く。",
  },
  rock_crab: {
    id: "rock_crab",
    name: "岩ガニ",
    hp: 14,
    flavor: "硬い。でも1ターンで畳み掛けろ。",
  },
  shadow_knight: {
    id: "shadow_knight",
    name: "影の騎士",
    hp: 18,
    flavor: "奥の番人。",
  },
  deep_wyrm: {
    id: "deep_wyrm",
    name: "深淵ワーム（ボス）",
    hp: 24,
    flavor: "洞窟の最奥。ここまで来た証。",
  },
};

/** @param {string} id @returns {EnemyDef} */
export function getEnemy(id) {
  const e = ENEMIES[id];
  if (!e) throw new Error(`Unknown enemy ${id}`);
  return e;
}
