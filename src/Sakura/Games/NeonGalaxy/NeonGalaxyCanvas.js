const VIEW_WIDTH = 460;
const VIEW_HEIGHT = 720;
const CENTER_X = VIEW_WIDTH / 2;
const CENTER_Y = VIEW_HEIGHT / 2;
const JOYSTICK_X = CENTER_X;
const JOYSTICK_Y = 630;
const JOYSTICK_RADIUS = 47;
const SAW_RADIUS = 100;
const SAW_REVOLUTION = 4;
const MAX_DPR = 1.25;

const STARS = Array.from({ length: 82 }, (_, index) => ({
  x: (index * 73 + 19) % VIEW_WIDTH,
  y: (index * 137 + 31) % VIEW_HEIGHT,
  radius: index % 9 === 0 ? 1.8 : index % 3 === 0 ? 1.15 : 0.65,
  opacity: 0.35 + (index % 6) * 0.1,
}));

const SHAPES = {
  scout: new Path2D("M0-19 9-7 22 5 7 7 0 18-7 7-22 5-9-7Z"),
  scoutCore: new Path2D("M0-12 5-3 0 7-5-3Z"),
  scoutWings: new Path2D("M-18 4-29 9M18 4l11 5"),
  grunt: new Path2D("M0-23 13-13 21 8 10 17 0 12-10 17-21 8-13-13Z"),
  gruntCore: new Path2D("M-7-10h14l4 12H-11Z"),
  gruntWings: new Path2D("M-16-2-28 10M16-2l12 10M-7 16l-6 10M7 16l6 10"),
  defender: new Path2D("M0-25 20-16 24 2 15 19 0 25-15 19-24 2-20-16Z"),
  defenderShield: new Path2D("M0-16 12-10 15 2 8 12 0 16-8 12-15 2-12-10Z"),
  defenderWings: new Path2D("M-24-4h-8m64 0h8M-10 20l-4 8m24-8 4 8"),
  plane: new Path2D("M0-20 18 15 0 8-18 15Z"),
  planeCore: new Path2D("M0-11 5 6 0 3-5 6Z"),
  missile: new Path2D("M0-15C4-10 5-1 3 7L0 12-3 7C-5-1-4-10 0-15Z"),
  missileFins: new Path2D("M-3 6-7 12 0 10 7 12 3 6Z"),
  saw: new Path2D("M0-17 5-6 15-11 9-2 18 4 7 6 9 17 0 9-9 17-7 6-18 4-9-2-15-11-5-6Z"),
  drone: new Path2D("M0-11 7 8 0 5-7 8Z"),
};

const surfaceCache = new WeakMap();

function modulo(value, size) {
  return ((value % size) + size) % size;
}

function drawStars(context, shift) {
  for (let index = 0; index < STARS.length; index += 1) {
    const star = STARS[index];
    const x = modulo(star.x + shift.x, VIEW_WIDTH);
    const y = modulo(star.y + shift.y, VIEW_HEIGHT);
    context.fillStyle = index % 5 === 0 ? "#94fff0" : "#ffffff";
    context.globalAlpha = star.opacity;
    const xCount = x < 2 || x > VIEW_WIDTH - 2 ? 2 : 1;
    const yCount = y < 2 || y > VIEW_HEIGHT - 2 ? 2 : 1;
    for (let xIndex = 0; xIndex < xCount; xIndex += 1) {
      const starX = xIndex === 0 ? x : x < 2 ? x + VIEW_WIDTH : x - VIEW_WIDTH;
      for (let yIndex = 0; yIndex < yCount; yIndex += 1) {
        const starY = yIndex === 0 ? y : y < 2 ? y + VIEW_HEIGHT : y - VIEW_HEIGHT;
        context.beginPath();
        context.arc(starX, starY, star.radius, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
  context.globalAlpha = 1;
}

function drawBackdrop(context, engine, gradients) {
  context.fillStyle = gradients.space;
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  context.fillStyle = gradients.nebula;
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  context.save();
  context.translate(engine.shift.x, engine.shift.y);
  context.strokeStyle = "rgba(70,228,214,.055)";
  context.lineWidth = 28;
  context.lineCap = "round";
  for (let xTile = -1; xTile <= 1; xTile += 1) {
    const offsetX = xTile * VIEW_WIDTH;
    for (let yTile = -1; yTile <= 1; yTile += 1) {
      const offsetY = yTile * VIEW_HEIGHT;
      context.save();
      context.translate(offsetX, offsetY);
      context.beginPath();
      context.moveTo(-80, 185);
      context.bezierCurveTo(65, 60, 199, 124, 480, 20);
      context.moveTo(-110, 490);
      context.bezierCurveTo(100, 372, 238, 442, 480, 314);
      context.stroke();
      context.restore();
    }
  }
  context.restore();
  drawStars(context, engine.shift);
}

function strokeGlow(context, path, fill, stroke) {
  context.fillStyle = fill;
  context.fill(path);
  context.lineJoin = "round";
  context.lineCap = "round";
  context.lineWidth = 5;
  const opacity = context.globalAlpha;
  context.globalAlpha = opacity * 0.28;
  context.strokeStyle = stroke;
  context.stroke(path);
  context.globalAlpha = opacity;
  context.lineWidth = 1.5;
  context.strokeStyle = stroke;
  context.stroke(path);
}

function drawEnemy(context, enemy, x, y) {
  const rotation = (enemy.angle * Math.PI) / 180;
  const isScout = enemy.type === "scout";
  const isGrunt = enemy.type === "grunt";
  const scale = enemy.type === "defender" ? 0.62 : 0.55;
  const body = isScout ? SHAPES.scout : isGrunt ? SHAPES.grunt : SHAPES.defender;
  const core = isScout ? SHAPES.scoutCore : isGrunt ? SHAPES.gruntCore : SHAPES.defenderShield;
  const wings = isScout ? SHAPES.scoutWings : isGrunt ? SHAPES.gruntWings : SHAPES.defenderWings;
  const bodyFill = isScout ? "#d51e49" : isGrunt ? "#a51f65" : "#6333a5";
  const bodyStroke = isScout ? "#ff7b86" : isGrunt ? "#ff7b86" : "#c19aff";

  context.save();
  context.translate(x, y);
  context.rotate(rotation);
  context.scale(scale, scale);
  strokeGlow(context, body, bodyFill, bodyStroke);
  context.fillStyle = isScout ? "#ff5266" : isGrunt ? "#ff5266" : "#9a55df";
  context.fill(core);
  context.strokeStyle = isScout || isGrunt ? "#ff536f" : "#c19aff";
  context.lineWidth = 3;
  context.stroke(wings);
  context.beginPath();
  context.arc(0, isScout ? -3 : isGrunt ? -4 : 0, isScout ? 2.5 : isGrunt ? 3 : 4, 0, Math.PI * 2);
  context.fillStyle = "#ffec8a";
  context.fill();
  context.restore();

  const healthWidth = enemy.type === "defender" ? 28 : 22;
  const healthY = y + (enemy.type === "defender" ? 19 : 16);
  context.fillStyle = "#270e2a";
  context.fillRect(x - healthWidth / 2, healthY, healthWidth, 2.5);
  context.fillStyle = "#ff526a";
  context.fillRect(x - healthWidth / 2, healthY, healthWidth * (enemy.hp / enemy.maxHp), 2.5);
}

function drawMissile(context, projectile, x, y) {
  context.save();
  context.translate(x, y);
  context.rotate(projectile.angle + Math.PI / 2);
  context.scale(0.72, 0.72);
  strokeGlow(context, SHAPES.missile, "#ffcf45", "#fff4b0");
  context.fillStyle = "#f05d4c";
  context.fill(SHAPES.missileFins);
  context.beginPath();
  context.moveTo(-3, 11);
  context.quadraticCurveTo(0, 22, 3, 11);
  context.quadraticCurveTo(0, 15, -3, 11);
  context.fillStyle = "#ff6b3d";
  context.fill();
  context.restore();
}

function drawPlane(context, engine) {
  context.save();
  context.translate(CENTER_X, CENTER_Y);
  context.rotate(engine.plane.heading + Math.PI / 2);
  context.beginPath();
  context.arc(0, 0, 34, 0, Math.PI * 2);
  context.fillStyle = "rgba(170,255,59,.08)";
  context.fill();
  strokeGlow(context, SHAPES.plane, "#aaff35", "#eaffbd");
  context.fillStyle = "#163c46";
  context.fill(SHAPES.planeCore);
  context.beginPath();
  context.moveTo(-13, 10);
  context.lineTo(13, 10);
  context.strokeStyle = "#e4ffad";
  context.lineWidth = 1.7;
  context.stroke();
  context.restore();
}

function drawDrone(context, engine, x, y) {
  const rotation = engine.drone.angle + Math.PI / 2;
  context.save();
  context.translate(x, y);
  context.rotate(rotation);
  context.beginPath();
  context.arc(0, 0, 15, 0, Math.PI * 2);
  context.fillStyle = "#102b4b";
  context.fill();
  context.strokeStyle = "#50e6f5";
  context.lineWidth = 1.5;
  context.stroke();
  context.fillStyle = "#48dff5";
  context.fill(SHAPES.drone);
  context.beginPath();
  context.moveTo(-20, 0);
  context.lineTo(-14, 0);
  context.moveTo(14, 0);
  context.lineTo(20, 0);
  context.strokeStyle = "#91f7ff";
  context.stroke();
  context.restore();
}

function drawSaw(context, x, y, angle) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  strokeGlow(context, SHAPES.saw, "#d8faff", "#5cf4ed");
  context.beginPath();
  context.arc(0, 0, 3.5, 0, Math.PI * 2);
  context.fillStyle = "#132e4d";
  context.fill();
  context.restore();
}

function drawLightning(context, engine) {
  const cameraX = CENTER_X - engine.plane.x;
  const cameraY = CENTER_Y - engine.plane.y;
  for (let effectIndex = 0; effectIndex < engine.lightningEffects.length; effectIndex += 1) {
    const effect = engine.lightningEffects[effectIndex];
    context.save();
    context.globalAlpha = effect.life / 0.2;
    context.translate(cameraX, cameraY);
    for (let segmentIndex = 0; segmentIndex < effect.segments.length; segmentIndex += 1) {
      const segment = effect.segments[segmentIndex];
      if (!segment.length) continue;
      context.beginPath();
      context.moveTo(segment[0].x, segment[0].y);
      for (let index = 1; index < segment.length; index += 1) {
        context.lineTo(segment[index].x, segment[index].y);
      }
      context.lineJoin = "bevel";
      context.lineCap = "round";
      context.strokeStyle = "rgba(165,247,255,.28)";
      context.lineWidth = 7;
      context.stroke();
      context.strokeStyle = "#d5fcff";
      context.lineWidth = 2.5;
      context.stroke();
    }
    context.restore();
  }
}

function drawJoystick(context, engine) {
  context.save();
  context.translate(JOYSTICK_X, JOYSTICK_Y);
  context.beginPath();
  context.arc(0, 0, JOYSTICK_RADIUS, 0, Math.PI * 2);
  context.fillStyle = "rgba(8,25,45,.78)";
  context.fill();
  context.setLineDash([3, 4]);
  context.strokeStyle = "#49daca";
  context.lineWidth = 1.3;
  context.stroke();
  context.setLineDash([]);
  context.beginPath();
  context.arc(0, 0, 35, 0, Math.PI * 2);
  context.strokeStyle = "rgba(94,229,214,.4)";
  context.stroke();
  context.beginPath();
  context.arc(engine.joystick.x * 35, engine.joystick.y * 35, 16, 0, Math.PI * 2);
  context.fillStyle = "#52ebd2";
  context.fill();
  context.strokeStyle = "#e0ffed";
  context.lineWidth = 1.5;
  context.stroke();
  context.fillStyle = "#9cc7d1";
  context.font = "800 7px sans-serif";
  context.textAlign = "center";
  context.fillText("BURING", 0, 72);
  context.restore();
}

function drawScene(context, engine, gradients) {
  drawBackdrop(context, engine, gradients);

  if (engine.upgrades.includes("lightning")) {
    context.beginPath();
    context.arc(CENTER_X, CENTER_Y, 150, 0, Math.PI * 2);
    context.fillStyle = "rgba(118,229,255,.025)";
    context.fill();
    context.setLineDash([5, 8]);
    context.strokeStyle = "rgba(140,239,255,.34)";
    context.lineWidth = 1.5;
    context.stroke();
    context.setLineDash([]);
  }

  if (engine.upgrades.includes("orbitSaw")) {
    context.beginPath();
    context.arc(CENTER_X, CENTER_Y, SAW_RADIUS, 0, Math.PI * 2);
    context.setLineDash([3, 8]);
    context.strokeStyle = "rgba(89,239,214,.22)";
    context.lineWidth = 1;
    context.stroke();
    context.setLineDash([]);
  }

  for (let index = 0; index < engine.projectiles.length; index += 1) {
    const projectile = engine.projectiles[index];
    const screenX = CENTER_X + projectile.x - engine.plane.x;
    const screenY = CENTER_Y + projectile.y - engine.plane.y;
    if (screenX < -40 || screenX > VIEW_WIDTH + 40 || screenY < -40 || screenY > VIEW_HEIGHT + 40) continue;
    if (projectile.kind === "missile") {
      drawMissile(context, projectile, screenX, screenY);
    } else {
      context.beginPath();
      context.arc(screenX, screenY, 4, 0, Math.PI * 2);
      context.fillStyle = "#67e9ff";
      context.fill();
      context.strokeStyle = "#d4fdff";
      context.lineWidth = 1;
      context.stroke();
    }
  }

  for (let index = 0; index < engine.enemies.length; index += 1) {
    const enemy = engine.enemies[index];
    const screenX = CENTER_X + enemy.x - engine.plane.x;
    const screenY = CENTER_Y + enemy.y - engine.plane.y;
    if (screenX < -50 || screenX > VIEW_WIDTH + 50 || screenY < -50 || screenY > VIEW_HEIGHT + 50) continue;
    drawEnemy(context, enemy, screenX, screenY);
  }

  if (engine.upgrades.includes("drone")) {
    drawDrone(
      context,
      engine,
      CENTER_X + engine.drone.x - engine.plane.x,
      CENTER_Y + engine.drone.y - engine.plane.y,
    );
  }

  if (engine.upgrades.includes("orbitSaw")) {
    for (let index = 0; index < 3; index += 1) {
      const angle = (engine.elapsed * Math.PI * 2) / SAW_REVOLUTION + (index * Math.PI * 2) / 3;
      drawSaw(
        context,
        CENTER_X + Math.cos(angle) * SAW_RADIUS,
        CENTER_Y + Math.sin(angle) * SAW_RADIUS,
        angle + Math.PI / 2,
      );
    }
  }

  drawLightning(context, engine);
  drawPlane(context, engine);
  drawJoystick(context, engine);
}

export function drawNeonGalaxy(canvas, engine) {
  if (!canvas) return;
  let surface = surfaceCache.get(canvas);

  if (!surface) {
    const context = canvas.getContext("2d", { alpha: false, desynchronized: true });
    if (!context) return;
    surface = { context, width: 0, height: 0, cssWidth: 0, cssHeight: 0, gradients: null, frameCount: 0 };
    surfaceCache.set(canvas, surface);
  }

  surface.frameCount += 1;
  if (!surface.cssWidth || surface.frameCount % 30 === 0) {
    const bounds = canvas.getBoundingClientRect();
    surface.cssWidth = bounds.width;
    surface.cssHeight = bounds.height;
    surface.pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  }
  if (!surface.cssWidth || !surface.cssHeight) return;

  const backingWidth = Math.max(1, Math.round(surface.cssWidth * surface.pixelRatio));
  const backingHeight = Math.max(1, Math.round(surface.cssHeight * surface.pixelRatio));

  if (surface.width !== backingWidth || surface.height !== backingHeight) {
    canvas.width = backingWidth;
    canvas.height = backingHeight;
    surface.width = backingWidth;
    surface.height = backingHeight;
    surface.gradients = null;
  }

  const context = surface.context;
  context.setTransform(backingWidth / VIEW_WIDTH, 0, 0, backingHeight / VIEW_HEIGHT, 0, 0);

  if (!surface.gradients) {
    const space = context.createLinearGradient(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    space.addColorStop(0, "#070a25");
    space.addColorStop(0.52, "#101344");
    space.addColorStop(1, "#160a2f");
    const nebula = context.createRadialGradient(CENTER_X, CENTER_Y * 0.88, 0, CENTER_X, CENTER_Y * 0.88, VIEW_HEIGHT * 0.62);
    nebula.addColorStop(0, "rgba(27,213,208,.15)");
    nebula.addColorStop(0.45, "rgba(109,61,206,.1)");
    nebula.addColorStop(1, "rgba(10,9,36,0)");
    surface.gradients = { space, nebula };
  }

  drawScene(context, engine, surface.gradients);
}
