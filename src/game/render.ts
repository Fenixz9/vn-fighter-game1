// Canvas 2D renderer: cached stages, procedural fighters, projectiles and hit effects.
import type { ArenaDef } from "./arenas";
import type { Match, Particle, Projectile } from "./match";
import { drawFighter } from "./fighter-art";
import { drawStage } from "./stage";

export { drawFighter } from "./fighter-art";
export { drawStage } from "./stage";

export function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, time: number) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const r = 42 + Math.sin(time * 0.6) * 5;
  const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.35, p.color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(p.x - Math.sign(p.vx) * 50, p.y, 60, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, list: Particle[]) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const p of list) {
    const k = p.life / p.max;
    ctx.globalAlpha = k;
    if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 8 * k;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - k) + 4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * k + 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawMatchWorld(ctx: CanvasRenderingContext2D, m: Match, time: number, arena: ArenaDef, showHitboxes = false) {
  const [a, b] = m.f;
  const sh = m.shake;
  ctx.save();
  // The gameplay camera is fixed: walking never drags the arena or the opponent.
  if (sh > 0) ctx.translate(Math.sin(time * 2.17) * sh * 0.5, Math.cos(time * 1.71) * sh * 0.35);
  drawStage(ctx, time, arena);
  const order = a.st === "attack" ? [b, a] : [a, b];
  for (const f of order) drawFighter(ctx, f, time);
  for (const p of m.projectiles) drawProjectile(ctx, p, time);
  drawParticles(ctx, m.particles);
  if (showHitboxes) {
    for (const f of m.f) {
      const hurt = f.hurtbox();
      ctx.fillStyle = "rgba(70,220,255,0.12)";
      ctx.strokeStyle = "#46dcff";
      ctx.lineWidth = 3;
      ctx.fillRect(hurt.x, hurt.y, hurt.w, hurt.h);
      ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);
      const hit = f.hitbox();
      if (hit) {
        ctx.fillStyle = "rgba(255,60,90,0.2)";
        ctx.strokeStyle = "#ff3c5a";
        ctx.fillRect(hit.x, hit.y, hit.w, hit.h);
        ctx.strokeRect(hit.x, hit.y, hit.w, hit.h);
      }
    }
  }
  ctx.restore();
}
