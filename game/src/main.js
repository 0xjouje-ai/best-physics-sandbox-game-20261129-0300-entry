// Wreckyard — game loop, challenge state, HUD and toolbar wiring.
// The world runs on a fixed 60 Hz step; rendering is decoupled via requestAnimationFrame.
import { WORLD_WIDTH, WORLD_HEIGHT, CHALLENGES, TOOLS, PART_COST } from './config.js';
import { World } from './physics.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { setupChallenge, checkWin } from './levels.js';
import { stageShot } from './shots.js';
import { playThud, playSnap, playWin, playClick, setMuted, isMuted } from './audio.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.world = new World();
    this.renderer = new Renderer(canvas);
    this.challengeIndex = 0;
    this.challengeId = CHALLENGES[0].id;
    this.refs = setupChallenge(this.world, this.challengeId);
    this.tool = 'beam';
    this.paused = false;
    this.gravityOn = true;
    this.scrapSpent = 0;
    this.partsBuilt = 0;
    this.won = false;
    this.winTime = 0;
    this.elapsed = 0;
    this.ghost = null;
    this.dragLine = null;
    this.shotMode = false;
    this.input = new Input(this, canvas);
    this.buildHud();
    this.bindHud();
    this.updateHud();
    window.addEventListener('resize', () => this.renderer.resize());
    this.renderer.resize();
  }

  get challenge() {
    return CHALLENGES[this.challengeIndex];
  }

  get budget() {
    return this.challenge.budget;
  }

  canAfford(cost) {
    if (this.budget === Infinity) return this.world.parts.length < 220;
    return this.scrapSpent + cost <= this.budget && this.world.parts.length < 220;
  }

  charge(cost) {
    this.scrapSpent += cost;
    this.partsBuilt += 1;
    this.updateHud();
  }

  spendRefund(part) {
    this.scrapSpent = Math.max(0, this.scrapSpent - (part.cost ?? 0));
    this.partsBuilt = Math.max(0, this.partsBuilt - 1);
    this.updateHud();
  }

  setTool(id) {
    this.tool = id;
    this.ghost = null;
    document.querySelectorAll('#toolbar button').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === id);
    });
    const tool = TOOLS.find((t) => t.id === id);
    const hint = document.getElementById('hint');
    if (hint && tool) hint.textContent = tool.verb;
    playClick();
  }

  togglePause() {
    this.paused = !this.paused;
    const btn = document.getElementById('pause-btn');
    if (btn) btn.textContent = this.paused ? '▶ Play' : '⏸ Pause';
  }

  toggleGravity() {
    this.gravityOn = !this.gravityOn;
    const btn = document.getElementById('gravity-btn');
    if (btn) btn.textContent = this.gravityOn ? 'Gravity: on' : 'Gravity: off';
  }

  toggleMute() {
    setMuted(!isMuted());
    const btn = document.getElementById('sound-btn');
    if (btn) btn.textContent = isMuted() ? '🔇 Sound' : '🔊 Sound';
  }

  toggleHelp() {
    const help = document.getElementById('help');
    if (help) help.classList.toggle('open');
  }

  resetChallenge() {
    this.refs = setupChallenge(this.world, this.challengeId);
    this.scrapSpent = 0;
    this.partsBuilt = 0;
    this.won = false;
    this.elapsed = 0;
    this.paused = false;
    const banner = document.getElementById('win-banner');
    if (banner) banner.classList.remove('show');
    this.updateHud();
  }

  clearBuild() {
    this.world.clearParts();
    this.scrapSpent = 0;
    this.partsBuilt = 0;
    this.updateHud();
  }

  nextChallenge() {
    this.challengeIndex = (this.challengeIndex + 1) % CHALLENGES.length;
    this.challengeId = this.challenge.id;
    this.resetChallenge();
  }

  selectChallenge(index) {
    this.challengeIndex = index;
    this.challengeId = CHALLENGES[index].id;
    this.resetChallenge();
  }

  win() {
    if (this.won) return;
    this.won = true;
    this.winTime = this.elapsed;
    playWin();
    const banner = document.getElementById('win-banner');
    if (banner) {
      const stars = this.starsEarned();
      document.getElementById('win-text').textContent =
        `${this.challenge.name} complete in ${this.winTime.toFixed(1)}s — ${this.partsBuilt} parts used.`;
      document.getElementById('win-stars').textContent = stars > 0 ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '★ Complete!';
      banner.classList.add('show');
    }
    this.updateHud();
  }

  starsEarned() {
    const tiers = this.challenge.stars;
    if (!tiers) return 0;
    if (this.partsBuilt <= tiers[0]) return 3;
    if (this.partsBuilt <= tiers[1]) return 2;
    if (this.partsBuilt <= tiers[2]) return 1;
    return 0;
  }

  buildHud() {
    const toolbar = document.getElementById('toolbar');
    for (const tool of TOOLS) {
      const btn = document.createElement('button');
      btn.dataset.tool = tool.id;
      btn.className = tool.id === this.tool ? 'active' : '';
      btn.innerHTML = `<span class="key">${tool.key}</span> ${tool.label}`;
      btn.addEventListener('click', () => this.setTool(tool.id));
      toolbar.appendChild(btn);
    }
    const select = document.getElementById('challenge-select');
    CHALLENGES.forEach((c, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = c.name;
      select.appendChild(opt);
    });
    select.addEventListener('change', () => this.selectChallenge(Number(select.value)));
    const spacer = document.createElement('span');
    spacer.className = 'spacer';
    toolbar.appendChild(spacer);
    for (const [id, label] of [['reset-btn', '↺ Reset (R)'], ['clear-btn', '✕ Clear (C)'], ['next-btn', 'Next challenge (N) →']]) {
      const btn = document.createElement('button');
      btn.id = id;
      btn.type = 'button';
      btn.textContent = label;
      toolbar.appendChild(btn);
    }
    const tip = document.createElement('span');
    tip.className = 'tip';
    tip.textContent = 'Space pause · G gravity · H help';
    toolbar.appendChild(tip);
  }

  bindHud() {
    document.getElementById('pause-btn').addEventListener('click', () => this.togglePause());
    document.getElementById('reset-btn').addEventListener('click', () => this.resetChallenge());
    document.getElementById('clear-btn').addEventListener('click', () => this.clearBuild());
    document.getElementById('gravity-btn').addEventListener('click', () => this.toggleGravity());
    document.getElementById('sound-btn').addEventListener('click', () => this.toggleMute());
    document.getElementById('help-btn').addEventListener('click', () => this.toggleHelp());
    document.getElementById('next-btn').addEventListener('click', () => this.nextChallenge());
    document.getElementById('win-again').addEventListener('click', () => {
      document.getElementById('win-banner').classList.remove('show');
      this.nextChallenge();
    });
    document.getElementById('win-replay').addEventListener('click', () => {
      document.getElementById('win-banner').classList.remove('show');
      this.resetChallenge();
    });
  }

  updateHud() {
    const c = this.challenge;
    document.getElementById('challenge-name').textContent = c.name;
    document.getElementById('objective').textContent = c.goal;
    document.getElementById('scrap').textContent =
      c.budget === Infinity ? `${this.scrapSpent} scrap` : `${this.scrapSpent} / ${c.budget} scrap`;
    document.getElementById('parts').textContent = `${this.world.parts.length} parts`;
    document.getElementById('timer').textContent = `${this.elapsed.toFixed(1)}s`;
    const select = document.getElementById('challenge-select');
    if (select) select.value = String(this.challengeIndex);
  }

  frame() {
    if (!this.paused) {
      this.world.step();
      this.elapsed += 1 / 60;
      // Sound: the loudest impacts this frame become thuds; broken links snap.
      for (const hit of this.world.impacts) playThud(hit.power);
      if (this.world.brokenCount > 0) playSnap();
      if (!this.won && checkWin(this.world, this.challengeId, this.refs)) this.win();
    }
    this.renderer.draw(this);
  }

  run() {
    const loop = () => {
      this.frame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.wreckyard = game;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(game, shot);
  game.renderer.draw(game);
} else {
  game.run();
}
