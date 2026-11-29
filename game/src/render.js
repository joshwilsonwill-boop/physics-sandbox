// All drawing for Wreck Yard: procedural background, materials with texture,
// effects, the HUD, the toolbar and the result panel. One canvas, no images.
import { COLORS, GROUND_Y, TOOL_HINT, TOOL_LABEL, TOOLS, VIEW } from './config.js';
import { createRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TOOLBAR_Y = 648;
const TOOLBAR_H = 64;
const BUTTON_W = 96;
const BUTTON_GAP = 8;
const BUTTON_X0 = 16;

function drawStarPath(ctx, x, y, r, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const deco = buildDecor(canvas);
  let shakeX = 0;
  let shakeY = 0;

  function buildDecor() {
    const random = createRandom(20261129);
    const clouds = [];
    for (let i = 0; i < 7; i += 1) {
      clouds.push({ x: range(random, 0, VIEW.width), y: range(random, 40, 180), s: range(random, 0.7, 1.5) });
    }
    const speckles = [];
    for (let i = 0; i < 260; i += 1) {
      speckles.push({ x: range(random, 0, VIEW.width), y: range(random, GROUND_Y + 14, VIEW.height), r: range(random, 1, 3) });
    }
    const grass = [];
    for (let i = 0; i < 120; i += 1) {
      grass.push({ x: range(random, 0, VIEW.width), h: range(random, 4, 10) });
    }
    return { clouds, speckles, grass };
  }

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(0.6, COLORS.skyMid);
    sky.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 2);
    // Sun with a soft glow.
    const glow = ctx.createRadialGradient(1120, 90, 10, 1120, 90, 90);
    glow.addColorStop(0, 'rgba(255, 236, 160, 0.95)');
    glow.addColorStop(1, 'rgba(255, 236, 160, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(1020, -10, 200, 200);
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(1120, 90, 34, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const c of deco.clouds) {
      const cx = ((c.x + time * 6) % (VIEW.width + 160)) - 80;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34 * c.s, c.y + 6, 36 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 34 * c.s, c.y + 7, 32 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = COLORS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= VIEW.width; x += 40) {
      ctx.lineTo(x, GROUND_Y - 70 - Math.sin(x * 0.006) * 34 - Math.sin(x * 0.013 + 2) * 14);
    }
    ctx.lineTo(VIEW.width, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= VIEW.width; x += 40) {
      ctx.lineTo(x, GROUND_Y - 34 - Math.sin(x * 0.009 + 4) * 18);
    }
    ctx.lineTo(VIEW.width, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Ground: dirt with speckles and a grass strip on top.
    ctx.fillStyle = COLORS.dirt;
    ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
    ctx.fillStyle = COLORS.dirtDark;
    for (const s of deco.speckles) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(0, GROUND_Y, VIEW.width, 10);
    ctx.fillStyle = COLORS.grassLight;
    for (const g of deco.grass) {
      ctx.fillRect(g.x, GROUND_Y - g.h, 3, g.h + 4);
    }
  }

  function drawStatics() {
    // Tower platform and launch ramp, drawn as timber.
    drawTimberBeam(880, 560, 1210, 560, 12);
    drawTimberBeam(880, 560, 880, GROUND_Y, 10);
    drawTimberBeam(1210, 560, 1210, GROUND_Y, 10);
    drawTimberBeam(60, GROUND_Y, 330, 540, 12);
    drawTimberBeam(330, 540, 330, GROUND_Y, 10);
    // Crane mast and arm.
    drawTimberBeam(470, GROUND_Y, 470, 120, 12);
    drawTimberBeam(430, 120, 560, 120, 10);
    ctx.fillStyle = COLORS.metalDark;
    ctx.beginPath();
    ctx.arc(470, 120, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CRANE', 495, 108);
    // Target marker above the tower.
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('KNOCK THE STAR DOWN', 1056, 300);
    ctx.strokeStyle = COLORS.danger;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1056, 312);
    ctx.lineTo(1056, 330);
    ctx.stroke();
  }

  function drawTimberBeam(x1, y1, x2, y2, w) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.fillStyle = COLORS.wood;
    ctx.beginPath();
    ctx.moveTo(x1 + nx * w / 2, y1 + ny * w / 2);
    ctx.lineTo(x2 + nx * w / 2, y2 + ny * w / 2);
    ctx.lineTo(x2 - nx * w / 2, y2 - ny * w / 2);
    ctx.lineTo(x1 - nx * w / 2, y1 - ny * w / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Grain line down the middle.
    ctx.strokeStyle = 'rgba(138, 92, 40, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawPlank(body, particles) {
    const a = particles[body.particles[0]];
    const b = particles[body.particles[1]];
    if (!a || !b) return;
    drawTimberBeam(a.x, a.y, b.x, b.y, 16);
    // End caps.
    ctx.fillStyle = COLORS.woodDark;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 8, 0, Math.PI * 2);
    ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.metalLight;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 2.5, 0, Math.PI * 2);
    ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBox(body, particles) {
    const pts = body.particles.map((i) => particles[i]);
    if (pts.some((p) => !p)) return;
    // A shattered crate: when the corners have flown apart, draw them as
    // loose wood chunks instead of a stretched quad.
    let longest = 0;
    for (let i = 0; i < 4; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % 4];
      longest = Math.max(longest, Math.hypot(b.x - a.x, b.y - a.y));
    }
    if (longest > 90) {
      for (const p of pts) {
        ctx.fillStyle = COLORS.crate;
        ctx.fillRect(p.x - 8, p.y - 8, 16, 16);
        ctx.strokeStyle = COLORS.crateDark;
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x - 8, p.y - 8, 16, 16);
      }
      return;
    }
    ctx.fillStyle = COLORS.crate;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.crateDark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Cross planks and rivets for a nailed-crate look.
    ctx.strokeStyle = 'rgba(160, 108, 46, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.moveTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.stroke();
    ctx.fillStyle = COLORS.metalDark;
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBall(body, particles) {
    const p = particles[body.particles[0]];
    if (!p) return;
    const grad = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.1, p.x, p.y, p.r);
    grad.addColorStop(0, '#ff8a5c');
    grad.addColorStop(1, COLORS.ball);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8f2f12';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWheel(body, particles) {
    const c = particles[body.particles[0]];
    if (!c) return;
    const rim = body.particles.slice(1).map((i) => particles[i]);
    ctx.fillStyle = COLORS.wheel;
    ctx.beginPath();
    ctx.arc(c.x, c.y, body.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#101216';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = COLORS.metalLight;
    ctx.lineWidth = 3;
    for (const r of rim) {
      if (!r) continue;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.wheelHub;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.metalDark;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRope(body, particles) {
    ctx.strokeStyle = COLORS.rope;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let started = false;
    for (const index of body.particles) {
      const p = particles[index];
      if (!p) continue;
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function drawTnt(body, particles) {
    const p = particles[body.particles[0]];
    if (!p) return;
    const fuse = body.fuse;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(0.12);
    ctx.fillStyle = COLORS.tnt;
    ctx.fillRect(-14, -11, 28, 22);
    ctx.fillStyle = COLORS.tntDark;
    ctx.fillRect(-14, -3, 28, 6);
    ctx.strokeStyle = '#5d1010';
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -11, 28, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, 0);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    // Fuse spark, blinking faster as the fuse runs out.
    if (fuse !== null && fuse !== undefined) {
      const blink = Math.floor(fuse * 12) % 2 === 0;
      if (blink) {
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.arc(p.x + 14, p.y - 14, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawStar(body, particles) {
    const p = particles[body.particles[0]];
    if (!p) return;
    const pulse = 1 + Math.sin(Date.now() / 300) * 0.06;
    const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 44 * pulse);
    glow.addColorStop(0, 'rgba(247, 201, 72, 0.55)');
    glow.addColorStop(1, 'rgba(247, 201, 72, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - 48, p.y - 48, 96, 96);
    ctx.fillStyle = COLORS.star;
    drawStarPath(ctx, p.x, p.y, 20 * pulse, 5);
    ctx.fill();
    ctx.strokeStyle = COLORS.starDark;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawAnchor(body) {
    ctx.fillStyle = COLORS.metal;
    ctx.beginPath();
    ctx.arc(body.x, body.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.metalDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(body.x, body.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBody(body, particles) {
    if (body.removed) return;
    if (body.kind === 'plank') drawPlank(body, particles);
    else if (body.kind === 'box') drawBox(body, particles);
    else if (body.kind === 'ball') drawBall(body, particles);
    else if (body.kind === 'wheel') drawWheel(body, particles);
    else if (body.kind === 'rope') drawRope(body, particles);
    else if (body.kind === 'tnt') drawTnt(body, particles);
    else if (body.kind === 'star') drawStar(body, particles);
    else if (body.kind === 'anchor') drawAnchor(body);
  }

  function drawEffects(physics) {
    for (const e of physics.effects) {
      const t = e.life / e.max;
      if (e.type === 'flash') {
        const grad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, e.size * (1 - t * 0.4));
        grad.addColorStop(0, `rgba(255, 240, 170, ${0.95 * (1 - t)})`);
        grad.addColorStop(0.5, `rgba(255, 140, 40, ${0.8 * (1 - t)})`);
        grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'ring') {
        ctx.strokeStyle = `rgba(255, 220, 120, ${0.9 * (1 - t)})`;
        ctx.lineWidth = 4 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * (0.2 + t * 0.9), 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.type === 'debris') {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.rot || 0);
        ctx.fillStyle = `rgba(90, 60, 30, ${1 - t})`;
        ctx.fillRect(-e.size / 2, -e.size / 2, e.size, e.size * 0.7);
        ctx.restore();
      } else if (e.type === 'smoke') {
        ctx.fillStyle = `rgba(120, 120, 120, ${0.4 * (1 - t)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * (0.6 + t), 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'dust') {
        ctx.fillStyle = `rgba(190, 160, 110, ${0.55 * (1 - t)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * (0.7 + t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawGhost(ghost) {
    if (!ghost) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([6, 5]);
    if (ghost.kind === 'plank' || ghost.kind === 'rope') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = ghost.kind === 'plank' ? 16 : 4;
      ctx.beginPath();
      ctx.moveTo(ghost.x1, ghost.y1);
      ctx.lineTo(ghost.x2, ghost.y2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      const r = ghost.kind === 'wheel' ? 26 : ghost.kind === 'ball' ? 16 : ghost.kind === 'tnt' ? 13 : 26;
      if (ghost.kind === 'box') ctx.strokeRect(ghost.x1 - 26, ghost.y1 - 26, 52, 52);
      else {
        ctx.beginPath();
        ctx.arc(ghost.x1, ghost.y1, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawHud(world, screen) {
    // Top bar.
    ctx.fillStyle = 'rgba(29, 39, 51, 0.92)';
    ctx.fillRect(0, 0, VIEW.width, 44);
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WRECK YARD', 16, 29);
    ctx.fillStyle = COLORS.text;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Build it. Break it. Knock the star down.', 190, 28);
    const starDown = world.result && world.result.won;
    ctx.textAlign = 'right';
    ctx.fillStyle = starDown ? COLORS.ok : COLORS.textDim;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(starDown ? 'STAR DOWN' : 'STAR UP ON THE TOWER', 760, 28);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`PARTS ${world.partsUsed}/${world.budget}`, 920, 28);
    ctx.fillText(`TIME ${Math.floor(world.time)}s`, 1050, 28);
    ctx.fillStyle = COLORS.accent;
    ctx.fillText(`BEST ${world.best}`, 1180, 28);
    ctx.textAlign = 'left';
    // Mode chip.
    ctx.fillStyle = 'rgba(29, 39, 51, 0.6)';
    ctx.fillRect(0, 46, VIEW.width, 26);
    ctx.fillStyle = world.mode === 'play' ? COLORS.ok : COLORS.accent;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(world.mode === 'play' ? 'PLAYING - SPACE to pause' : 'BUILD MODE - SPACE to play', 16, 62);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('1-8 tools - R reset - C clear - click TNT in play to blow it', 300, 62);
    if (world.message && world.time - world.messageAt < 4) {
      ctx.fillStyle = COLORS.danger;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(world.message, 16, 84);
    }
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(20, 28, 38, 0.72)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = 'center';
      ctx.font = 'bold 54px system-ui, sans-serif';
      ctx.fillText('WRECK YARD', VIEW.width / 2, 250);
      ctx.fillStyle = COLORS.accent;
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('A build-and-break physics playground', VIEW.width / 2, 292);
      ctx.fillStyle = COLORS.text;
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillText('Place planks, crates, wheels and TNT. Press SPACE to let gravity in.', VIEW.width / 2, 330);
      ctx.fillText('Topple the tower and knock the gold star to the ground.', VIEW.width / 2, 358);
      ctx.fillStyle = COLORS.accent;
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText('Click anywhere or press SPACE to start building', VIEW.width / 2, 410);
      ctx.textAlign = 'left';
    }
  }

  function drawToolbar(world) {
    ctx.fillStyle = 'rgba(29, 39, 51, 0.95)';
    ctx.fillRect(0, TOOLBAR_Y, VIEW.width, TOOLBAR_H);
    ctx.fillStyle = COLORS.panelEdge;
    ctx.fillRect(0, TOOLBAR_Y, VIEW.width, 2);
    TOOLS.forEach((tool, i) => {
      const x = BUTTON_X0 + i * (BUTTON_W + BUTTON_GAP);
      const y = TOOLBAR_Y + 8;
      const active = world.tool === tool;
      ctx.fillStyle = active ? COLORS.accent : '#2c3a49';
      ctx.fillRect(x, y, BUTTON_W, 48);
      ctx.strokeStyle = active ? '#ffffff' : COLORS.panelEdge;
      ctx.lineWidth = active ? 2 : 1;
      ctx.strokeRect(x, y, BUTTON_W, 48);
      drawToolIcon(tool, x + BUTTON_W / 2, y + 15);
      ctx.fillStyle = active ? '#1d2733' : COLORS.text;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(TOOL_LABEL[tool], x + BUTTON_W / 2, y + 40);
      ctx.textAlign = 'left';
    });
    // Play / reset buttons on the right.
    const px = BUTTON_X0 + TOOLS.length * (BUTTON_W + BUTTON_GAP) + 8;
    drawActionButton(px, TOOLBAR_Y + 8, 110, world.mode === 'play' ? 'PAUSE' : 'PLAY', world.mode === 'play');
    drawActionButton(px + 118, TOOLBAR_Y + 8, 90, 'RESET', false);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(TOOL_HINT[world.tool], px + 216, TOOLBAR_Y + 38);
  }

  function drawActionButton(x, y, w, label, active) {
    ctx.fillStyle = active ? COLORS.danger : COLORS.ok;
    ctx.fillRect(x, y, w, 48);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + 30);
    ctx.textAlign = 'left';
  }

  function drawToolIcon(tool, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    if (tool === 'plank') {
      ctx.fillStyle = COLORS.wood;
      ctx.fillRect(-16, -4, 32, 8);
      ctx.strokeStyle = COLORS.woodDark;
      ctx.lineWidth = 1;
      ctx.strokeRect(-16, -4, 32, 8);
    } else if (tool === 'box') {
      ctx.fillStyle = COLORS.crate;
      ctx.fillRect(-11, -11, 22, 22);
      ctx.strokeStyle = COLORS.crateDark;
      ctx.strokeRect(-11, -11, 22, 22);
      ctx.beginPath();
      ctx.moveTo(-11, -11);
      ctx.lineTo(11, 11);
      ctx.moveTo(11, -11);
      ctx.lineTo(-11, 11);
      ctx.stroke();
    } else if (tool === 'ball') {
      ctx.fillStyle = COLORS.ball;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'wheel') {
      ctx.fillStyle = COLORS.wheel;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.metalLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 8);
      ctx.stroke();
    } else if (tool === 'rope') {
      ctx.strokeStyle = COLORS.rope;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.lineTo(10, 10);
      ctx.stroke();
      ctx.fillStyle = COLORS.rope;
      ctx.beginPath();
      ctx.arc(-10, -10, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'tnt') {
      ctx.fillStyle = COLORS.tnt;
      ctx.fillRect(-11, -8, 22, 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TNT', 0, 3);
      ctx.textAlign = 'left';
    } else if (tool === 'anchor') {
      ctx.fillStyle = COLORS.metal;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'erase') {
      ctx.strokeStyle = '#ff6b5e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(8, 8);
      ctx.moveTo(8, -8);
      ctx.lineTo(-8, 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawResult(world) {
    const r = world.result;
    if (!r) return;
    ctx.fillStyle = 'rgba(20, 28, 38, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(cx - 260, 190, 520, 280);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 260, 190, 520, 280);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(r.title, cx, 258);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`SCORE ${r.score}`, cx, 310);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(`Time ${r.time}s - Parts used ${r.partsUsed} of ${world.budget}`, cx, 348);
    ctx.fillText(`Joints snapped ${r.broken} - Best ${world.best}`, cx, 378);
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Press R to build again and beat it', cx, 424);
    ctx.textAlign = 'left';
  }

  function draw(world, screen, ghost) {
    const physics = world.physics;
    shakeX = physics.shake > 0.2 ? (Math.random() - 0.5) * physics.shake : 0;
    shakeY = physics.shake > 0.2 ? (Math.random() - 0.5) * physics.shake : 0;
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.translate(shakeX, shakeY);
    drawBackground(world.time);
    drawStatics();
    for (const body of world.bodies) drawBody(body, physics.particles);
    drawEffects(physics);
    drawGhost(ghost);
    ctx.restore();
    drawHud(world, screen);
    drawToolbar(world);
    drawResult(world);
  }

  return { draw };
}
