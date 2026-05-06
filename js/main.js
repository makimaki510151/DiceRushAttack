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

/** 遭遇直後〜「ダイスを振る」まで */
let encounterActive = false;

/** 「進む」待ち：まだ奥へ踏み込んでいない見え方（敵を遠く右奥に置く） */
const IDLE_BACK_PX = 430;
/** 断面ウォーク終了〜遭遇：敵の手前まで寄せるが、まだダイス前 */
const ENCOUNTER_STAGING_PX = 44;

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
  const layer = $("dungeon-layer");
  layer.style.width = `${state.layoutPxWidth()}px`;
}

/**
 * @param {boolean} visible
 * @param {boolean} [scrolling]
 */
function setCrossSectionVisible(visible, scrolling = false) {
  const cs = $("dungeon-cross-section");
  const track = cs.querySelector(".cross-section__track");
  const vp = $("dungeon-viewport");
  cs.classList.toggle("cross-section--visible", visible);
  vp.classList.toggle("dungeon-viewport--tunnel", visible);
  if (track) {
    if (!visible) track.classList.remove("cross-section__track--scrolling");
    else track.classList.toggle("cross-section__track--scrolling", scrolling);
  }
}

function syncDungeonScroll(beforeEncounter = IDLE_BACK_PX) {
  const layer = $("dungeon-layer");
  layer.style.transition = "none";
  const focus = 200 + state.nodeIndex * NODE_SPACING - beforeEncounter;
  const vw = window.innerWidth;
  const offset = Math.max(0, focus - vw * 0.32);
  layer.style.transform = `translateX(${-offset}px)`;
  requestAnimationFrame(() => {
    layer.style.removeProperty("transition");
  });
}

/** リサイズ時：待機中は手前、遭遇中は手前寄り */
function syncScrollToMatchState() {
  if (!$("screen-dungeon").classList.contains("screen--active")) return;
  if (encounterActive) {
    const i = state.nodeIndex;
    const base = 200 + i * NODE_SPACING;
    const vw = window.innerWidth;
    const offset = Math.max(0, base - ENCOUNTER_STAGING_PX - vw * 0.32);
    const layer = $("dungeon-layer");
    layer.style.transition = "none";
    layer.style.transform = `translateX(${-offset}px)`;
    requestAnimationFrame(() => layer.style.removeProperty("transition"));
  } else {
    syncDungeonScroll(IDLE_BACK_PX);
  }
}

/**
 * 洞窟の奥へスクロールしながら自キャラが進む演出のあと、戦闘へ
 * @param {() => void} onDone
 */
function animateWalkToEncounter(onDone) {
  setCrossSectionVisible(true, true);
  const layer = $("dungeon-layer");
  const vw = window.innerWidth;
  const i = state.nodeIndex;
  const base = 200 + i * NODE_SPACING;
  const offIdle = Math.max(0, base - IDLE_BACK_PX - vw * 0.32);
  const offStaging = Math.max(0, base - ENCOUNTER_STAGING_PX - vw * 0.32);
  layer.style.transition = "none";
  layer.style.transform = `translateX(${-offIdle}px)`;
  requestAnimationFrame(() => {
    layer.style.transition =
      "transform 0.78s cubic-bezier(0.25, 0.1, 0.25, 1)";
    layer.style.transform = `translateX(${-offStaging}px)`;
    window.setTimeout(() => {
      layer.style.removeProperty("transition");
      setCrossSectionVisible(false);
      busy = false;
      onDone();
    }, 800);
  });
}

function showEncounterPanel() {
  const node = state.currentNode();
  if (!node || node.type !== "enemy") {
    refreshAdvanceButton();
    return;
  }
  encounterActive = true;
  const foe = getEnemy(node.enemyId);
  $("encounter-enemy-line").textContent = `「${foe.name}」が道をふさぐ！`;
  $("encounter-panel").classList.remove("hidden");
  $("btn-roll-dice").disabled = false;
  refreshAdvanceButton();
}

function hideEncounterPanel() {
  $("encounter-panel").classList.add("hidden");
}

function enterDungeonView() {
  busy = false;
  encounterActive = false;
  hideEncounterPanel();
  setCrossSectionVisible(false);
  showScreen("screen-dungeon");
  buildDungeonEntities();
  syncDungeonScroll();
  updateHud();
  refreshAdvanceButton();
}

function updateHudHint() {
  const hint = document.getElementById("hud-cave-hint");
  const vp = document.getElementById("dungeon-viewport");
  const node = state.currentNode();
  const can =
    !busy &&
    !postVictoryPhase &&
    !encounterActive &&
    state.initialDicePicksLeft === 0 &&
    !!node &&
    !state.victory;
  if (vp) {
    vp.classList.toggle(
      "dungeon-viewport--idle-at-mouth",
      !!(can && node && node.type === "enemy")
    );
  }
  if (!hint) return;
  if (can && node && node.type === "enemy") {
    const e = getEnemy(node.enemyId);
    hint.textContent = `いまは洞窟の「手前」で止まっています（まだ奥へは進んでいません）。右奥に次の敵「${e.name}」の気配。「進む」で足を踏み入れます。`;
    hint.classList.remove("hidden");
  } else {
    hint.textContent = "";
    hint.classList.add("hidden");
  }
}

function refreshAdvanceButton() {
  const btn = $("btn-advance");
  const node = state.currentNode();
  const can =
    !busy &&
    !postVictoryPhase &&
    !encounterActive &&
    state.initialDicePicksLeft === 0 &&
    !!node &&
    !state.victory;
  btn.disabled = !can;
  updateHudHint();
}

/**
 * @param {number[]} faces
 */
function renderFaceStrip(faces) {
  const wrap = document.createElement("div");
  wrap.className = "dice-face-strip";
  const label = document.createElement("div");
  label.className = "dice-face-strip-label";
  label.textContent = "6面の出目（振ったときに出る数）";
  wrap.appendChild(label);
  const row = document.createElement("div");
  row.className = "dice-face-strip-row";
  faces.forEach((n, idx) => {
    const cell = document.createElement("span");
    cell.className = "dice-face-cell";
    cell.textContent = String(n);
    cell.title = `面${idx + 1}：${n}`;
    if (n >= 5) cell.classList.add("dice-face-cell--high");
    else if (n <= 2) cell.classList.add("dice-face-cell--low");
    row.appendChild(cell);
  });
  wrap.appendChild(row);
  return wrap;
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
    if (o.faces && Array.isArray(o.faces)) {
      body.appendChild(renderFaceStrip(o.faces));
    } else if (o.description) {
      body.classList.add("choice-card-body--skill");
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

function setChestLidOpen(open) {
  const v = document.querySelector(".chest-visual");
  if (v) v.classList.toggle("chest-visual--open", open);
}

function openPostVictoryDice() {
  postVictoryPhase = "post_dice";
  state.rollChestOffer("dice");
  const offer = state.chestOffer;
  if (!offer) {
    postVictoryPhase = null;
    enterDungeonView();
    return;
  }
  $("chest-title").textContent = "戦利品の宝箱";
  $("chest-sub").textContent =
    "戦闘勝利！ 現れた宝箱からダイスを1つ選んで受け取ろう（候補は毎回ランダム）。";
  setChestLidOpen(false);
  renderChoiceCards($("chest-cards"), offer.options, (id) => {
    state.applyChestPick(id);
    openPostVictorySkill();
  });
  $("screen-chest").classList.add("chest-screen--reward");
  showScreen("screen-chest");
  requestAnimationFrame(() => setChestLidOpen(true));
}

function openPostVictorySkill() {
  postVictoryPhase = "post_skill";
  state.rollChestOffer("skill");
  const offer = state.chestOffer;
  if (!offer) {
    state.needsPostVictoryPicks = false;
    postVictoryPhase = null;
    $("screen-chest").classList.remove("chest-screen--reward");
    enterDungeonView();
    return;
  }
  $("chest-title").textContent = "宝箱にまだ光が…";
  $("chest-sub").textContent =
    "続けてパッシブスキルを1つ選べる。組み合わせが深まる。";
  setChestLidOpen(false);
  renderChoiceCards($("chest-cards"), offer.options, (id) => {
    state.applyChestPick(id);
    state.needsPostVictoryPicks = false;
    postVictoryPhase = null;
    $("screen-chest").classList.remove("chest-screen--reward");
    setChestLidOpen(false);
    enterDungeonView();
  });
  showScreen("screen-chest");
  requestAnimationFrame(() => setChestLidOpen(true));
}

function runBattle() {
  const node = state.currentNode();
  if (!node || node.type !== "enemy") return;
  busy = true;
  encounterActive = false;
  refreshAdvanceButton();
  state.startBattle(node.enemyId);
  const { defs, initialRolls } = state.prepare3dRoll();
  if (!defs.length) {
    busy = false;
    encounterActive = true;
    $("encounter-panel").classList.remove("hidden");
    $("btn-roll-dice").disabled = false;
    refreshAdvanceButton();
    alert("ダイスがありません。");
    return;
  }
  const foe = getEnemy(node.enemyId);
  $("dice3d-enemy-tag").textContent = foe.name;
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
    if (v >= 5) d.classList.add("die-face--high");
    else if (v <= 2) d.classList.add("die-face--low");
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
  if (busy || postVictoryPhase || encounterActive) return;
  const node = state.currentNode();
  if (!node) return;
  busy = true;
  refreshAdvanceButton();
  animateWalkToEncounter(() => showEncounterPanel());
}

function onRollDice() {
  if (!encounterActive || busy) return;
  encounterActive = false;
  hideEncounterPanel();
  $("btn-roll-dice").disabled = true;
  runBattle();
}

function resetGame() {
  window.removeEventListener("resize", onResize3d);
  state = new GameState();
  postVictoryPhase = null;
  busy = false;
  encounterActive = false;
  hideEncounterPanel();
  setCrossSectionVisible(false);
  showScreen("screen-title");
  refreshAdvanceButton();
}

function init() {
  state = new GameState();
  $("btn-start").addEventListener("click", () => {
    openInitialDiceChoice();
  });
  $("btn-advance").addEventListener("click", onAdvance);
  $("btn-roll-dice").addEventListener("click", onRollDice);
  $("btn-battle-continue").addEventListener("click", onBattleContinue);
  $("btn-retry").addEventListener("click", resetGame);
  window.addEventListener("resize", () => {
    syncScrollToMatchState();
  });
  refreshAdvanceButton();
}

init();
