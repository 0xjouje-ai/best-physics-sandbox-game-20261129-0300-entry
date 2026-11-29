// Canvas rendering: sky, hills, ground, every part with a material look, and effects.
// Strain tints a beam red before it snaps, so the player can see a weak joint coming.
import { WORLD_WIDTH, WORLD_HEIGHT, GROUND_Y, COLORS } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clouds = [];
    for (let i = 0; i < 6; i++) {
      this.clouds.push({ x: (i * 230 + 60) % WORLD_WIDTH, y: 40 + (i % 3) * 42, s: 0.7 + (i % 3) * 0.3, v: 4 + (i % 3) * 3 });
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * dpr));
    this.scale = Math.min(this.canvas.width / WORLD_WIDTH, this.canvas.height / WORLD_HEIGHT);
    this.ox = (this.canvas.width - WORLD_WIDTH * this.scale) / 2;
    this.oy = (this.canvas.height - WORLD_HEIGHT * this.scale) / 2;
  }

  draw(game) {
    const ctx = this.ctx;
    const world = game.world;
    ctx.save();
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const shake = world.shake;
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    ctx.translate(this.ox + sx * this.scale, this.oy + sy * this.scale);
    ctx.scale(this.scale, this.scale);
    this.drawSky(ctx, world.time);
    this.drawHills(ctx);
    this.drawGround(ctx, world);
    this.drawChallengeProps(ctx, game);
    for (const part of world.parts) this.drawPart(ctx, part, world.time);
    this.drawEffects(ctx, world);
    if (game.ghost) this.drawGhost(ctx, game.ghost);
    if (game.dragLine) this.drawDragLine(ctx, game.dragLine);
    ctx.restore();
  }

  drawSky(ctx, time) {
    const g = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    g.addColorStop(0, COLORS.skyTop);
    g.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(-40, -40, WORLD_WIDTH + 80, WORLD_HEIGHT + 80);
    // Sun with a soft halo.
    const sx = 1090;
    const sy = 92;
    const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 110);
    halo.addColorStop(0, 'rgba(255, 236, 150, 0.9)');
    halo.addColorStop(1, 'rgba(255, 236, 150, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 110, sy - 110, 220, 220);
    ctx.fillStyle = '#ffdf5e';
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const c of this.clouds) {
      const x = ((c.x + time * c.v) % (WORLD_WIDTH + 220)) - 110;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 52 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * c.s, c.y + 6, 36 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 36 * c.s, c.y + 7, 32 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHills(ctx) {
    ctx.fillStyle = COLORS.hillFar;
    ctx.beginPath();
    ctx.moveTo(-40, GROUND_Y);
    ctx.quadraticCurveTo(220, 520, 480, GROUND_Y);
    ctx.quadraticCurveTo(760, 500, 1040, GROUND_Y);
    ctx.quadraticCurveTo(1180, 560, 1320, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.hillNear;
    ctx.beginPath();
    ctx.moveTo(-40, GROUND_Y);
    ctx.quadraticCurveTo(300, 580, 640, GROUND_Y);
    ctx.quadraticCurveTo(980, 570, 1320, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  drawGround(ctx, world) {
    for (const s of world.segments) {
      if (s.kind === 'ground') {
        // A solid dirt block from the surface down past the bottom of the world.
        const x = Math.min(s.x1, s.x2);
        const w = Math.abs(s.x2 - s.x1);
        ctx.fillStyle = COLORS.ground;
        ctx.fillRect(x, GROUND_Y, w, WORLD_HEIGHT - GROUND_Y + 40);
        // Grass lip on top.
        ctx.strokeStyle = COLORS.groundTop;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1 - 2);
        ctx.lineTo(s.x2, s.y2 - 2);
        ctx.stroke();
        continue;
      }
      const dx = s.x2 - s.x1;
      const dy = s.y2 - s.y1;
      const len = Math.hypot(dx, dy);
      const nx = -dy / len;
      const ny = dx / len;
      const thick = 12;
      ctx.strokeStyle = s.kind === 'ramp' ? COLORS.woodDark : COLORS.ground;
      ctx.lineWidth = thick;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x1 + nx * thick * 0.4, s.y1 + ny * thick * 0.4);
      ctx.lineTo(s.x2 + nx * thick * 0.4, s.y2 + ny * thick * 0.4);
      ctx.stroke();
    }
  }

  drawChallengeProps(ctx, game) {
    const refs = game.refs;
    if (!refs) return;
    if (refs.flag) {
      const f = refs.flag;
      ctx.strokeStyle = '#5b4632';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(f.x, GROUND_Y);
      ctx.lineTo(f.x, f.y);
      ctx.stroke();
      const wave = Math.sin(game.world.time * 4) * 4;
      ctx.fillStyle = COLORS.flag;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.quadraticCurveTo(f.x + 26, f.y + 8 + wave, f.x + 48, f.y + 2);
      ctx.lineTo(f.x, f.y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#22303e';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH', f.x + 24, f.y + 46);
    }
    if (refs.star) {
      const s = refs.star;
      const pulse = 1 + Math.sin(game.world.time * 3) * 0.08;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = COLORS.star;
      ctx.strokeStyle = '#d9a400';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? s.r : s.r * 0.45;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#22303e';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TOUCH THE STAR', s.x, s.y + s.r + 22);
    }
  }

  drawPart(ctx, part, time) {
    if (part.kind === 'beam' || part.kind === 'plank') {
      const [a, b] = part.particles;
      // A snapped link draws nothing: the pieces are apart, not joined.
      const alive = part.constraints.filter((c) => !c.broken);
      if (alive.length === 0) return;
      const strain = Math.max(...alive.map((c) => Math.abs(c.strain ?? 0)));
      const width = part.kind === 'plank' ? 13 : 10;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      // Strain heat: pale wood -> orange -> red as the link nears snapping.
      let color = part.material === 'metal' ? COLORS.metal : COLORS.wood;
      if (strain > 0.06) color = '#c96a2e';
      if (strain > 0.11) color = '#d43d1e';
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (part.kind === 'plank') {
        // Draw each surviving span of the plank, so a snapped plank shows its pieces.
        const m = part.particles[1];
        const [c1, c2, c3] = part.constraints;
        if (!c1.broken) { ctx.moveTo(a.x, a.y); ctx.lineTo(m.x, m.y); }
        if (!c2.broken) { ctx.moveTo(m.x, m.y); ctx.lineTo(b.x, b.y); }
        if (!c3.broken) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      } else {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      // Wood grain along the beam (only across a span that is still joined).
      const mainAlive = part.kind === 'plank' ? !part.constraints[2].broken : !part.constraints[0].broken;
      if (part.material !== 'metal' && mainAlive) {
        ctx.strokeStyle = 'rgba(90, 50, 10, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(a.x + nx * 2.5, a.y + ny * 2.5);
        ctx.lineTo(b.x + nx * 2.5, b.y + ny * 2.5);
        ctx.stroke();
      }
      // Joints as bolts.
      for (const p of [a, b]) {
        ctx.fillStyle = '#3d2b16';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8dcc0';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      if (part.kind === 'plank') {
        const m = part.particles[1];
        ctx.fillStyle = '#3d2b16';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (part.kind === 'rope') {
      // Draw each surviving link, so a snapped rope shows its two ends.
      ctx.strokeStyle = COLORS.rope;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      part.constraints.forEach((c, i) => {
        if (c.broken) return;
        ctx.moveTo(c.a.x, c.a.y);
        ctx.lineTo(c.b.x, c.b.y);
      });
      ctx.stroke();
    } else if (part.kind === 'ball' || part.kind === 'cart' || part.kind === 'wrecker' || part.kind === 'crown') {
      const p = part.particles[0];
      if (part.kind === 'crown') {
        ctx.fillStyle = COLORS.crown;
        ctx.strokeStyle = '#a87e00';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x - 20, p.y + 12);
        ctx.lineTo(p.x - 20, p.y - 6);
        ctx.lineTo(p.x - 10, p.y + 2);
        ctx.lineTo(p.x, p.y - 12);
        ctx.lineTo(p.x + 10, p.y + 2);
        ctx.lineTo(p.x + 20, p.y - 6);
        ctx.lineTo(p.x + 20, p.y + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        return;
      }
      const base = part.material === 'metal' ? COLORS.metal : COLORS.ball;
      const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.1, p.x, p.y, p.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.25, base);
      g.addColorStop(1, part.material === 'metal' ? COLORS.metalDark : '#a8321a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (part.kind === 'wrecker') {
        ctx.strokeStyle = '#2e4057';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p.x - p.r * 0.5, p.y - p.r * 0.5);
        ctx.lineTo(p.x + p.r * 0.5, p.y + p.r * 0.5);
        ctx.moveTo(p.x + p.r * 0.5, p.y - p.r * 0.5);
        ctx.lineTo(p.x - p.r * 0.5, p.y + p.r * 0.5);
        ctx.stroke();
      }
    } else if (part.kind === 'wheel') {
      const p = part.particles[0];
      ctx.fillStyle = COLORS.wheel;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#93a5bd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r - 3, 0, Math.PI * 2);
      ctx.stroke();
      // Spokes rotate with the roll.
      ctx.strokeStyle = '#d7e2ef';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = p.spin + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 4), p.y + Math.sin(a) * (p.r - 4));
        ctx.stroke();
      }
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (part.kind === 'anchor') {
      const p = part.particles[0];
      ctx.fillStyle = '#2e4057';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5c542';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawEffects(ctx, world) {
    for (const e of world.effects) {
      const t = Math.max(0, e.life / e.maxLife);
      if (e.kind === 'flash') {
        ctx.fillStyle = `rgba(255, 200, 80, ${0.55 * t})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * (1.6 - t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'dust') {
        ctx.fillStyle = e.color;
        ctx.globalAlpha = 0.75 * t;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * (0.6 + (1 - t) * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  drawGhost(ctx, ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = ghost.valid ? '#2e9e5b' : '#d43d1e';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1);
    ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawDragLine(ctx, line) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 48, 62, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(line.x1, line.y1);
    ctx.lineTo(line.x2, line.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}
