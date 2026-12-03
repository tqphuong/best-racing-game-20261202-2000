// Copperline Rush — skid marks, dust, smoke and sparks. Marks persist on
// the track (capped, oldest fade first); puffs and sparks are short-lived.
// The renderer draws these; the race loop feeds them from car reports.
export class ParticleField {
  constructor() {
    this.marks = []; // {x1,y1,x2,y2,life} dark tyre strokes, world space
    this.puffs = []; // {x,y,vx,vy,r,life,maxLife,kind}
  }

  addSkidMark(x1, y1, x2, y2) {
    this.marks.push({ x1, y1, x2, y2, life: 1 });
    if (this.marks.length > 700) this.marks.splice(0, this.marks.length - 700);
  }

  addPuff(x, y, vx, vy, kind) {
    this.puffs.push({
      x, y,
      vx: vx + (Math.random() - 0.5) * 30,
      vy: vy + (Math.random() - 0.5) * 30,
      r: kind === 'smoke' ? 7 : 4,
      life: 1,
      maxLife: kind === 'smoke' ? 0.9 : 0.45,
      kind,
    });
    if (this.puffs.length > 400) this.puffs.splice(0, this.puffs.length - 400);
  }

  addSparks(x, y, nx, ny) {
    for (let i = 0; i < 3; i++) {
      this.puffs.push({
        x, y,
        vx: nx * (120 + Math.random() * 160) + (Math.random() - 0.5) * 90,
        vy: ny * (120 + Math.random() * 160) + (Math.random() - 0.5) * 90,
        r: 2.5,
        life: 1,
        maxLife: 0.3 + Math.random() * 0.2,
        kind: 'spark',
      });
    }
  }

  update(dt) {
    for (const m of this.marks) m.life -= dt * 0.03;
    this.marks = this.marks.filter((m) => m.life > 0);
    for (const p of this.puffs) {
      p.life -= dt / p.maxLife;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 2;
      p.vy *= 1 - dt * 2;
      if (p.kind === 'smoke') p.r += dt * 26;
    }
    this.puffs = this.puffs.filter((p) => p.life > 0);
  }
}
