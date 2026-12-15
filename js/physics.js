'use strict';
// Metres and seconds. z is clearance above grass, so the centre is z + radius.
const BALL_RADIUS = 0.11, FRAME_RADIUS = 0.065, G = 9.81;
const GL = 34 - 3.66, GR = 34 + 3.66, BAR = 2.44;
let FRIC = 4.2;
const AIR_DRAG = 0.0025;
// Initial speed times flight time needed to cover d under quadratic drag.
const flightDistance = d => Math.expm1(AIR_DRAG*d)/AIR_DRAG;

function beyondTouchline(b) {
  return b.x < -BALL_RADIUS || b.x > 68 + BALL_RADIUS;
}

// The same integrator drives play, the aiming dots and the players' forecasts.
// Split at ground impact so bounce energy does not depend on frame rate.
function integrate(b, dt) {
  if (b.z <= 0 && b.vz < 0) b.vz = 0;
  while (dt > 1e-8) {
    const air = b.z > 0 || b.vz > 0;
    const impact = air ? (b.vz + Math.sqrt(b.vz*b.vz + 2*G*b.z)) / G : Infinity;
    const h = Math.min(impact, dt);
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 0) {
      const after = air ? speed / (1 + AIR_DRAG*speed*h) : Math.max(0, speed - FRIC*h);
      const turn = b.curl ? clamp(b.curl * h / Math.max(3, speed), -0.3, 0.3) : 0;
      const cos = Math.cos(turn), sin = Math.sin(turn);
      const vx = (b.vx*cos - b.vy*sin) * after / speed;
      const vy = (b.vx*sin + b.vy*cos) * after / speed;
      const move = after || air ? h : speed / FRIC;
      b.x += (b.vx+vx)*move/2; b.y += (b.vy+vy)*move/2;
      b.vx = vx; b.vy = vy;
    }
    if (b.curl) b.curl *= Math.exp(-(air ? 0.55 : 1.8)*h);
    if (air) {
      b.z = Math.max(0, b.z + b.vz*h - G*h*h/2);
      b.vz -= G*h;
      if (h === impact) {
        b.z = 0;
        const hard = b.vz < -2.2;
        b.vz = hard ? -b.vz * clamp(0.47 - (FRIC-4.2)*0.065, 0.34, 0.57) : 0;
        const retain = hard ? 0.81 : 0.96;
        b.vx *= retain; b.vy *= retain; b.curl *= 0.7;
      }
    }
    dt -= h;
  }
}

// First intersection of a moving point with a circle, as a fraction of a step.
function sweepDisc(x, y, dx, dy, radius) {
  const gap = x*x + y*y - radius*radius;
  if (gap <= 0) return 0;
  const dot = x*dx + y*dy, len = dx*dx + dy*dy;
  if (dot >= 0) return Infinity;
  const disc = dot*dot - len*gap;
  return disc < 0 ? Infinity : (-dot - Math.sqrt(disc))/len;
}
function atImpact(b, x, y, z, t) {
  b.x = x + (b.x-x)*t; b.y = y + (b.y-y)*t; b.z = z + (b.z-z)*t;
}
function reflectBall(b, nx, ny, nz, restitution, friction) {
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len;
  const impulse = Math.min(0, b.vx*nx + b.vy*ny + b.vz*nz) * (friction + restitution);
  b.vx = b.vx*friction - impulse*nx;
  b.vy = b.vy*friction - impulse*ny;
  b.vz = b.vz*friction - impulse*nz;
  b.curl *= 0.35;
}

// Cylinders around the two uprights and the crossbar. Only incoming contacts
// count, otherwise a rebounding ball could stick to the same post.
function frameContact(x, y, z, b) {
  const r = BALL_RADIUS + FRAME_RADIUS;
  if (Math.min(y,b.y) > r || Math.max(y,b.y) < -r) return null;
  let hit = null;
  function test(offset, delta, bar) {
    const t = sweepDisc(offset, y, delta, b.y-y, r);
    if (t > 1 || (hit && hit.t <= t)) return;
    const px = x+(b.x-x)*t, pz = z+BALL_RADIUS+(b.z-z)*t;
    if (bar ? px < GL || px > GR : pz > BAR + FRAME_RADIUS) return;
    const n = offset + t*delta, ny = y+(b.y-y)*t;
    if (n*delta + ny*(b.y-y) >= 0) return;
    hit = { t, bar, nx: bar ? 0 : n, ny, nz: bar ? n : 0 };
  }
  test(x-GL, b.x-x, false);
  test(x-GR, b.x-x, false);
  test(z+BALL_RADIUS-BAR, b.z-z, true);
  return hit;
}
