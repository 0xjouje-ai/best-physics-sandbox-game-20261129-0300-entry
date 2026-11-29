// Mouse and keyboard input: tool selection, drag-to-build with joint snapping,
// grab-and-throw, erase, and the pause / reset / gravity shortcuts.
import { TOOLS } from './config.js';
import { addBeam, addPlank, addBall, addWheel, addRope, addAnchor, findJoint } from './parts.js';
import { playClick, playPlace, playBoom } from './audio.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.mouse = { x: 0, y: 0, down: false };
    this.drag = null; // {tool, x1, y1}
    this.grabbed = null;
    this.bind();
  }

  bind() {
    const canvas = this.canvas;
    canvas.addEventListener('mousedown', (e) => this.onDown(e));
    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('mouseup', () => this.onUp());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  // Convert a client point to world coordinates through the renderer's transform.
  clientToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = (clientX - rect.left) * dpr;
    const py = (clientY - rect.top) * dpr;
    const r = this.game.renderer;
    return { x: (px - r.ox) / r.scale, y: (py - r.oy) / r.scale };
  }

  onDown(e) {
    if (this.game.won) return;
    const p = this.clientToWorld(e.clientX, e.clientY);
    this.mouse.down = true;
    this.mouse.x = p.x;
    this.mouse.y = p.y;
    const tool = this.game.tool;
    const world = this.game.world;
    if (tool === 'grab') {
      const part = world.particleAt(p.x, p.y, 40);
      if (part) {
        this.grabbed = part;
        this.grabbed.px = p.x;
        this.grabbed.py = p.y;
      }
      return;
    }
    if (tool === 'erase') {
      const part = world.partAt(p.x, p.y);
      if (part) {
        this.game.spendRefund(part);
        world.removePart(part);
        playClick();
      }
      return;
    }
    if (tool === 'bomb') {
      world.explode(p.x, p.y);
      playBoom();
      return;
    }
    if (tool === 'anchor') {
      const part = addAnchor(world, p.x, p.y);
      if (part) {
        this.game.charge(part.cost);
        playPlace();
      }
      return;
    }
    if (tool === 'ball' || tool === 'wheel') {
      if (!this.game.canAfford(tool === 'ball' ? 2 : 4)) return;
      const part = tool === 'ball' ? addBall(world, p.x, p.y) : addWheel(world, p.x, p.y);
      this.game.charge(part.cost);
      playPlace();
      return;
    }
    // Drag tools: beam, plank, rope.
    this.drag = { tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
  }

  onMove(e) {
    const p = this.clientToWorld(e.clientX, e.clientY);
    this.mouse.x = p.x;
    this.mouse.y = p.y;
    if (this.grabbed) {
      this.grabbed.x = p.x;
      this.grabbed.y = p.y;
      this.grabbed.px = p.x;
      this.grabbed.py = p.y;
      return;
    }
    if (this.drag) {
      this.drag.x2 = p.x;
      this.drag.y2 = p.y;
      const len = Math.hypot(p.x - this.drag.x1, p.y - this.drag.y1);
      this.game.ghost = {
        x1: this.drag.x1, y1: this.drag.y1, x2: p.x, y2: p.y,
        valid: len > 24 && this.game.canAfford(4),
      };
      this.game.dragLine = null;
    }
  }

  onUp() {
    this.mouse.down = false;
    if (this.grabbed) {
      // Throw: keep the fling velocity by offsetting the previous position.
      const p = this.grabbed;
      const vx = (p.x - p.px) * 0.6;
      const vy = (p.y - p.py) * 0.6;
      p.px = p.x - vx;
      p.py = p.y - vy;
      this.grabbed = null;
      return;
    }
    if (this.drag) {
      const d = this.drag;
      const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
      if (len > 24) {
        let part = null;
        if (d.tool === 'beam' && this.game.canAfford(3)) part = addBeam(this.game.world, d.x1, d.y1, d.x2, d.y2);
        else if (d.tool === 'plank' && this.game.canAfford(4)) part = addPlank(this.game.world, d.x1, d.y1, d.x2, d.y2);
        else if (d.tool === 'rope' && this.game.canAfford(2)) part = addRope(this.game.world, d.x1, d.y1, d.x2, d.y2);
        if (part) {
          this.game.charge(part.cost);
          playPlace();
        }
      }
      this.drag = null;
      this.game.ghost = null;
    }
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const tool = TOOLS.find((t) => t.key === e.key);
    if (tool) {
      this.game.setTool(tool.id);
      return;
    }
    const k = e.key.toLowerCase();
    if (k === ' ') {
      e.preventDefault();
      this.game.togglePause();
    } else if (k === 'r') {
      this.game.resetChallenge();
    } else if (k === 'c') {
      this.game.clearBuild();
    } else if (k === 'g') {
      this.game.toggleGravity();
    } else if (k === 'n') {
      this.game.nextChallenge();
    } else if (k === 'h') {
      this.game.toggleHelp();
    } else if (k === 'm') {
      this.game.toggleMute();
    }
  }

  /** Where a drag would snap, for the ghost preview. */
  snapPoint(x, y) {
    const joint = findJoint(this.game.world, x, y);
    return joint ? { x: joint.x, y: joint.y } : { x, y };
  }
}
