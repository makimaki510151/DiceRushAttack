import { GameState } from "./game-state.js";
import { DiceStage3D } from "./dice-3d.js";
import { pickRandomDiceOptions } from "./data/dice.js";
import { pickRandomSkillOptions } from "./data/skills.js";
import { DUNGEON_LAYOUT, NODE_SPACING } from "./data/dungeon-nodes.js";
import { getEnemy } from "./data/enemies.js";

/** @type {GameState} */
let state;
/** @type {DiceStage3D | null} */
let diceStage = null;

/** @type {'idle' | 'post_dice' | 'post_skill' | null} */
let postVictoryPhase = null;

let busy = false;

const $ = (id) => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
  return el;
};

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => {
    s.classList.toggle("screen--active", s.id === id);
  });
}

function updateHud() {
  $("hud-depth").textContent = `奥行: ${state.nodeIndex} / ${DUNGEON_LAYOUT.length}`;
  $("hud-dice-count").textContent = `ダイス: ${state.diceIds.length}`;
  $("hud-skill-count").textContent = `パッシブ: ${state.skillIds.length}`;
}

function buildDungeonEntities() {
  const host = $("dungeon-entities");
  host.innerHTML = "";
  const baseX = 200;
  DUNGEON_LAYOUT.forEach((node, i) => {
    const wrap = document.createElement("div");
    wrap.className = "dungeon-node";
    wrap.style.left = `${baseX + i * NODE_SPACING}px`;
    const label = document.createElement("span");
    label.className = "dungeon-node-label";
    if (node.type === "chest") {
      const s = document.createElement("div");
      s.className = "sprite sprite--chest";
      s.title = "宝箱";
      wrap.appendChild(s);
      label.textContent = `宝箱 ${i + 1}`;
    } else {
      const s = document.createElement("div");
      s.className = "sprite sprite--enemy-marker";
      const e = getEnemy(node.enemyId);
      s.title = e.name;
      wrap.appendChild(s);
      label.textContent = e.name;
    }
    wrap.appendChild(label);
    host.appendChild(wrap);
  });
  const layer = $("dungeon-layer");
  layer.style.width = `${state.layoutPxWidth()}px`;
}

function syncDungeonScroll() {
  const focus = 200 + state.nodeIndex * NODE_SPACING;
  const vw = window.innerWidth;
  const offset = Math.max(0, focus - vw * 0.32);
  $("dungeon-layer").style.transform = `translateX(${-offset}px)`;
}

function enterDungeonView() {
  showScreen("screen-dungeon");
  buildDungeonEntities();
  syncDungeonScroll();
  updateHud();
  refreshAdvanceButton();
}

function refreshAdvanceButton() {
  const btn = $("btn-advance");
  const node = state.currentNode();
  const can =
    !busy &&
    !postVictoryPhase &&
    state.initialDicePicksLeft === 0 &&
    !!node &&
    !state.victory;
  btn.disabled = !can;
}

function renderChoiceCards(container, options, onPick) {
  container.innerHTML = "";
  for (const o of options) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "choice-card";
    const name = document.createElement("div");
    name.className = "choice-card-name";
    name.textContent = o.name;
    card.appendChild(name);
    const body = document.createElement("div");
    body.className = "choice-card-body";
    if (o.faces) {
      body.textContent = `面: [${o.faces.join(", ")}]`;
    } else if (o.description) {
      body.textContent = o.description;
    }
    card.appendChild(body);
    card.addEventListener("click", () => onPick(o.id));
    container.appendChild(card);
  }
}

function openInitialDiceChoice() {
  const step = 4 - state.initialDicePicksLeft;
  $("choice-title").textContent = `ダイスを選ぶ (${step}/3)`;
  $("choice-desc").textContent =
    "3つの候補から1つを選び、計3回で手持ちのダイスを揃えます。";
  const opts = pickRandomDiceOptions(state.rng, 3);
  renderChoiceCards($("choice-cards"), opts, (id) => {
    state.diceIds.push(id);
    state.initialDicePicksLeft -= 1;
    if (state.initialDicePicksLeft > 0) {
      openInitialDiceChoice();
    } else {
      openInitialSkillChoice();
    }
  });
  showScreen("screen-choice");
}

function openInitialSkillChoice() {
  $("choice-title").textContent = "パッシブスキルを選ぶ";
  $("choice-desc").textContent =
    "初戦までに1つだけ。振り直しや倍率など、ダメージの伸ばし方が変わります。";
  const opts = pickRandomSkillOptions(state.rng, 3);
  renderChoiceCards($("choice-cards"), opts, (id) => {
    state.skillIds.push(id);
    enterDungeonView();
  });
  showScreen("screen-choice");
}

function openPostVictoryDice() {
  postVictoryPhase = "post_dice";
  $("choice-title").textContent = "勝利！ 新しいダイスを1つ選ぶ";
  $("choice-desc").textContent = "3択から1つ。以降の戦いでも振れます。";
  const exclude = new Set(state.diceIds);
  const opts = pickRandomDiceOptions(state.rng, 3, exclude);
  renderChoiceCards($("choice-cards"), opts, (id) => {
    state.diceIds.push(id);
    openPostVictorySkill();
  });
  showScreen("screen-choice");
}

function openPostVictorySkill() {
  postVictoryPhase = "post_skill";
  $("choice-title").textContent = "パッシブをもう1つ選ぶ";
  $("choice-desc").textContent = "既存と重ねがけされます（優先度順に処理）。";
  const exclude = new Set(state.skillIds);
  const opts = pickRandomSkillOptions(state.rng, 3, exclude);
  renderChoiceCards($("choice-cards"), opts, (id) => {
    state.skillIds.push(id);
    state.needsPostVictoryPicks = false;
    postVictoryPhase = null;
    enterDungeonView();
  });
  showScreen("screen-choice");
}

function openChestScreen() {
  busy = true;
  refreshAdvanceButton();
  state.rollChestOffer();
  const offer = state.chestOffer;
  if (!offer) {
    busy = false;
    refreshAdvanceButton();
    return;
  }
  $("chest-sub").textContent =
    offer.kind === "dice"
      ? "今回はダイスの宝箱。中身は毎回ランダムです。"
      : "今回はスキルの宝箱。中身は毎回ランダムです。";
  renderChoiceCards($("chest-cards"), offer.options, (id) => {
    state.applyChestPick(id);
    busy = false;
    enterDungeonView();
  });
  showScreen("screen-chest");
}

function runBattle() {
  const node = state.currentNode();
  if (!node || node.type !== "enemy") return;
  busy = true;
  refreshAdvanceButton();
  state.startBattle(node.enemyId);
  const { defs, initialRolls } = state.prepare3dRoll();
  if (!defs.length) {
    busy = false;
    refreshAdvanceButton();
    alert("ダイスがありません。");
    return;
  }
  showScreen("screen-dice3d");
  if (!diceStage) {
    diceStage = new DiceStage3D($("canvas-dice3d"));
  }
  window.addEventListener("resize", onResize3d);
  diceStage.roll(defs, initialRolls, () => {
    window.removeEventListener("resize", onResize3d);
    showBattleResolution();
  });
}

function onResize3d() {
  diceStage?.resize();
}

function showBattleResolution() {
  busy = true;
  const enemyId = state.pendingEnemyId;
  if (!enemyId || !state.lastBattle) return;
  const enemy = state.scaledEnemy(enemyId);
  const res = state.lastBattle;
  $("battle-enemy-name").textContent = `${enemy.name}（HP ${enemy.hp}）`;
  $("battle-enemy-hp").textContent = String(enemy.hp);
  $("battle-damage-total").textContent = String(res.totalDamage);

  const row = $("battle-dice-row");
  row.innerHTML = "";
  res.finalValues.forEach((v, i) => {
    const d = document.createElement("div");
    d.className = "die-face";
    if (v !== res.initialRolls[i]) d.classList.add("die-face--mod");
    d.textContent = String(v);
    d.title = `初期: ${res.initialRolls[i]}`;
    row.appendChild(d);
  });

  const log = $("battle-log");
  log.innerHTML = "";
  const p0 = document.createElement("p");
  p0.textContent = `初期出目: [${res.initialRolls.join(", ")}]`;
  log.appendChild(p0);
  for (const line of res.log) {
    const p = document.createElement("p");
    p.textContent = line;
    log.appendChild(p);
  }
  const sum = document.createElement("p");
  sum.textContent = `ダイス合計 ${res.sumDice}${
    res.flatBonus ? ` + ボーナス ${res.flatBonus}` : ""
  } = ${res.totalDamage}`;
  log.appendChild(sum);

  const cont = $("btn-battle-continue");
  cont.classList.remove("hidden");
  cont.textContent = "結果へ";
  showScreen("screen-battle-ui");
}

function onBattleContinue() {
  const r = state.finishBattleFromLast();
  $("btn-battle-continue").classList.add("hidden");
  busy = false;
  if (!r) return;
  if (!r.win) {
    showScreen("screen-result");
    $("result-title").textContent = "ゲームオーバー";
    $("result-title").classList.remove("result-title--win");
    $("result-title").classList.add("result-title--fail");
    $("result-body").textContent =
      state.gameOverReason ||
      "ダメージが足りず、敵の反撃を受けてしまった…。ダンジョンはそのまま背景に残る。";
    return;
  }
  if (state.victory) {
    showScreen("screen-result");
    $("result-title").textContent = "洞窟の最奥へ";
    $("result-title").classList.remove("result-title--fail");
    $("result-title").classList.add("result-title--win");
    $("result-body").textContent =
      "最後の敵を1ターンで仕留めた。貧弱体質の冒険家でも、ダイスとパッシブの組み合わせなら最奥へ届く。";
    return;
  }
  if (state.needsPostVictoryPicks) {
    openPostVictoryDice();
    return;
  }
  enterDungeonView();
}

function onAdvance() {
  if (busy || postVictoryPhase) return;
  const node = state.currentNode();
  if (!node) return;
  if (node.type === "chest") {
    openChestScreen();
  } else {
    runBattle();
  }
}

function resetGame() {
  window.removeEventListener("resize", onResize3d);
  state = new GameState();
  postVictoryPhase = null;
  busy = false;
  showScreen("screen-title");
  refreshAdvanceButton();
}

function init() {
  state = new GameState();
  $("btn-start").addEventListener("click", () => {
    openInitialDiceChoice();
  });
  $("btn-advance").addEventListener("click", onAdvance);
  $("btn-battle-continue").addEventListener("click", onBattleContinue);
  $("btn-retry").addEventListener("click", resetGame);
  window.addEventListener("resize", () => {
    if ($("screen-dungeon").classList.contains("screen--active")) {
      syncDungeonScroll();
    }
  });
}

init();
