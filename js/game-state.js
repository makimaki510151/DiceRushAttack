import { DUNGEON_LAYOUT, NODE_SPACING } from "./data/dungeon-nodes.js";
import { getEnemy } from "./data/enemies.js";
import { getDiceById, pickRandomDiceOptions } from "./data/dice.js";
import { pickRandomSkillOptions } from "./data/skills.js";
import { Rng } from "./rng.js";
import { resolveBattle } from "./battle-resolve.js";

export const Phases = {
  TITLE: "title",
  DUNGEON: "dungeon",
  CHOICE_DICE: "choice_dice",
  CHOICE_SKILL: "choice_skill",
  CHEST: "chest",
  BATTLE_ROLL_3D: "battle_roll_3d",
  BATTLE_UI: "battle_ui",
  RESULT: "result",
};

export class GameState {
  constructor() {
    this.rng = new Rng();
    /** @type {string[]} */
    this.diceIds = [];
    /** @type {string[]} */
    this.skillIds = [];
    this.nodeIndex = 0;
    /** 初期: ダイス3回→スキル1。以降は勝利ごとにダイス1・スキル1 */
    this.initialDicePicksLeft = 3;
    this.needsPostVictoryPicks = false;
    this.pendingEnemyId = null;
    /** @type {null | { kind: 'dice' | 'skill', options: { id: string, name: string, description?: string, faces?: number[] }[] }} */
    this.chestOffer = null;
    /** @type {ReturnType<typeof resolveBattle> | null} */
    this.lastBattle = null;
    /** @type {{ enemyId: string, initialRolls: number[] } | null} */
    this.pending3d = null;
    this.gameOverReason = "";
    this.victory = false;
  }

  get depth() {
    return this.nodeIndex;
  }

  getDiceDefs() {
    return this.diceIds.map((id) => getDiceById(id)).filter(Boolean);
  }

  scaledEnemy(enemyId) {
    const base = getEnemy(enemyId);
    const bonus = Math.min(8, Math.floor(this.nodeIndex / 2));
    return {
      ...base,
      hp: base.hp + bonus,
    };
  }

  currentNode() {
    return DUNGEON_LAYOUT[this.nodeIndex];
  }

  layoutPxWidth() {
    return DUNGEON_LAYOUT.length * NODE_SPACING + 400;
  }

  /**
   * @param {'dice' | 'skill'} [kind] 省略時はダイス／スキルをランダム
   */
  rollChestOffer(kind) {
    const pickKind =
      kind ?? (this.rng.int(2) === 0 ? "dice" : "skill");
    const excludeDice = new Set(this.diceIds);
    const excludeSkills = new Set(this.skillIds);
    if (pickKind === "dice") {
      const opts = pickRandomDiceOptions(this.rng, 3, excludeDice);
      this.chestOffer = {
        kind: "dice",
        options: opts.map((d) => ({
          id: d.id,
          name: d.name,
          faces: d.faces,
        })),
      };
    } else {
      const opts = pickRandomSkillOptions(this.rng, 3, excludeSkills);
      this.chestOffer = {
        kind: "skill",
        options: opts.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
        })),
      };
    }
  }

  applyChestPick(id) {
    if (!this.chestOffer) return;
    if (this.chestOffer.kind === "dice") this.diceIds.push(id);
    else this.skillIds.push(id);
    this.chestOffer = null;
  }

  startBattle(enemyId) {
    this.pendingEnemyId = enemyId;
  }

  prepare3dRoll() {
    const defs = this.getDiceDefs();
    const res = resolveBattle(defs, this.skillIds, this.rng);
    this.lastBattle = res;
    const enemyId = this.pendingEnemyId;
    this.pending3d = enemyId
      ? { enemyId, initialRolls: res.initialRolls }
      : null;
    return { defs, initialRolls: res.initialRolls, enemyId };
  }

  finishBattleFromLast() {
    const enemyId = this.pendingEnemyId;
    if (!enemyId || !this.lastBattle) return null;
    const enemy = this.scaledEnemy(enemyId);
    const win = this.lastBattle.totalDamage >= enemy.hp;
    if (win) {
      this.nodeIndex += 1;
      this.pendingEnemyId = null;
      this.needsPostVictoryPicks = true;
      if (this.nodeIndex >= DUNGEON_LAYOUT.length) {
        this.victory = true;
        this.needsPostVictoryPicks = false;
      }
    } else {
      this.gameOverReason = `${enemy.name} のHP(${enemy.hp})を超えるダメージが出せませんでした。相手の一撃が入り…`;
    }
    return { win, enemy };
  }
}
