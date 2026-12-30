import { useEffect, useRef, useState } from "react";
import "./NeonGalaxy.css";
import { DroneSprite, GalaxyDefs, OrbitingSaw, UpgradeIcon } from "./NeonGalaxySvg";
import { drawNeonGalaxy } from "./NeonGalaxyCanvas";

const WIDTH = 460;
const HEIGHT = 720;
const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
const JOYSTICK = { x: CENTER.x, y: 630, radius: 47 };
const VECTOR_ORIGIN = { x: 0, y: 0, angle: 0 };
const STARTING_HP = 10;
const LIGHTNING_RANGE = 150;
const LIGHTNING_CHAIN_RANGE = 50;
const LIGHTNING_INTERVAL = 1.3;
const SAW_RADIUS = 100;
const SAW_REVOLUTION = 4;
const SAW_SELF_REVOLUTION = 1.2;
const SAW_RENDER_SCALE = 0.3;
const CHOICE_MILESTONES = [30, 60, 100, 150];
const MAX_ENEMIES = 120;
const ENEMY_CULL_DISTANCE = 1100;
const HUD_UPDATE_INTERVAL = 0.1;

const WEAPON_CHOICES = [
  { id: "rapid", title: "Raketa 2x", detail: "Har 0.5 sekundda" },
  { id: "drone", title: "Dron", detail: "0.2s · zarar 2" },
  { id: "lightning", title: "Lightning Strike", detail: "1.3s · 150px · 10/8/6" },
  { id: "burst", title: "Burst", detail: "5s · 6 ta missile · 10 zarar" },
  { id: "orbitSaw", title: "Orbiting Saw", detail: "100px · 3 ta · 4s aylanish" },
];

const INITIAL_ENGINE = {
  elapsed: 0,
  hp: STARTING_HP,
  score: 0,
  enemies: [],
  enemyById: new Map(),
  enemyPool: [],
  projectiles: [],
  projectilePool: [],
  nextId: 1,
  spawnTimer: 0,
  fireTimer: 0,
  droneTimer: 0,
  lightningTimer: 0,
  burstTimer: 0,
  lightningEffects: [],
  running: false,
  choiceMilestoneIndex: 0,
  choiceOptions: [],
  upgrades: [],
  joystick: { x: 0, y: 0 },
  plane: { x: CENTER.x, y: CENTER.y, heading: -Math.PI / 2 },
  drone: { x: CENTER.x + 42, y: CENTER.y, angle: 0, targetId: null },
  shift: { x: 0, y: 0 },
};

function freshEngine() {
  return {
    ...INITIAL_ENGINE,
    enemies: [],
    enemyById: new Map(),
    enemyPool: [],
    projectiles: [],
    projectilePool: [],
    lightningEffects: [],
    burstTimer: 0,
    choiceMilestoneIndex: 0,
    choiceOptions: [],
    upgrades: [],
    joystick: { x: 0, y: 0 },
    plane: { x: CENTER.x, y: CENTER.y, heading: -Math.PI / 2 },
    drone: { x: CENTER.x + 42, y: CENTER.y, angle: 0, targetId: null },
    shift: { x: 0, y: 0 },
  };
}

function distanceBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function normalizeAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function findNearestEnemy(enemies, source, excludedIds, preferredTargetId, enemyById) {
  const preferredTarget = preferredTargetId == null ? null : enemyById?.get(preferredTargetId);
  if (preferredTarget && !preferredTarget.dead && !excludedIds?.has(preferredTarget.id)) return preferredTarget;

  let closestTarget = null;
  let closestDistance = Infinity;
  for (let index = 0; index < enemies.length; index += 1) {
    const enemy = enemies[index];
    if (enemy.dead || excludedIds?.has(enemy.id)) continue;
    const enemyDistance = distanceBetween(source, enemy);
    if (enemyDistance < closestDistance) {
      closestTarget = enemy;
      closestDistance = enemyDistance;
    }
  }
  return closestTarget;
}

function getRandomWeaponOptions(ownedWeapons) {
  const weapons = WEAPON_CHOICES.filter((weapon) => !ownedWeapons.includes(weapon.id));
  for (let index = weapons.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [weapons[index], weapons[randomIndex]] = [weapons[randomIndex], weapons[index]];
  }
  return weapons.slice(0, 2).map((weapon) => weapon.id);
}

function scoreForEnemy(type) {
  if (type === "defender") return 30;
  return type === "grunt" ? 15 : 10;
}

function makeLightningPath(start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy) || 1;
  const perpendicular = { x: -dy / length, y: dx / length };
  const points = [start];

  for (let step = 1; step < 6; step += 1) {
    const progress = step / 6;
    const offset = (Math.random() - 0.5) * Math.min(18, length * 0.28);
    points.push({
      x: start.x + dx * progress + perpendicular.x * offset,
      y: start.y + dy * progress + perpendicular.y * offset,
    });
  }
  points.push(end);
  return points;
}

function strikeLightning(engine) {
  const candidates = engine.enemies.filter((enemy) => (
    !enemy.dead && distanceBetween(engine.plane, enemy) <= LIGHTNING_RANGE
  ));
  const firstTarget = findNearestEnemy(candidates, engine.plane);
  if (!firstTarget) return false;

  const segments = [];
  const struckIds = new Set();
  let previousTarget = engine.plane;
  let target = firstTarget;

  for (let chainIndex = 0; chainIndex < 3 && target; chainIndex += 1) {
    if (chainIndex > 0 && distanceBetween(previousTarget, target) > LIGHTNING_CHAIN_RANGE) break;

    segments.push(makeLightningPath(previousTarget, target));
    target.hp -= 10 - chainIndex * 2;
    struckIds.add(target.id);
    if (target.hp <= 0) {
      target.dead = true;
      engine.score += scoreForEnemy(target.type);
    }

    previousTarget = target;
    if (chainIndex === 2) break;
    target = findNearestEnemy(engine.enemies, previousTarget, struckIds, undefined, engine.enemyById);
  }

  engine.lightningEffects.push({
    id: engine.nextId++,
    segments,
    life: 0.2,
  });
  return true;
}

function spawnEnemy(engine) {
  if (engine.enemies.length >= MAX_ENEMIES) return;
  let type = "scout";
  const typeRoll = Math.random();
  if (engine.elapsed >= 60) {
    type = typeRoll < 1 / 3 ? "scout" : typeRoll < 2 / 3 ? "grunt" : "defender";
  } else if (engine.elapsed >= 50) {
    type = typeRoll < 0.5 ? "scout" : "grunt";
  } else if (engine.elapsed >= 30) {
    type = typeRoll < 0.7 ? "scout" : "grunt";
  }
  const spawnAngle = Math.random() * Math.PI * 2;
  const x = engine.plane.x + Math.cos(spawnAngle) * 250;
  const y = engine.plane.y + Math.sin(spawnAngle) * 250;
  const maxHp = type === "defender" ? 25 : type === "grunt" ? 15 : 10;

  const enemy = engine.enemyPool.pop() || { sawHitAt: [] };
  enemy.id = engine.nextId++;
  enemy.type = type;
  enemy.x = x;
  enemy.y = y;
  enemy.hp = maxHp;
  enemy.maxHp = maxHp;
  enemy.speed = type === "defender" ? 26 : type === "grunt" ? 30 : 42;
  enemy.sawHitAt[0] = undefined;
  enemy.sawHitAt[1] = undefined;
  enemy.sawHitAt[2] = undefined;
  enemy.dead = false;
  enemy.angle = Math.atan2(engine.plane.y - y, engine.plane.x - x) * (180 / Math.PI) + 90;
  engine.enemies.push(enemy);
  engine.enemyById.set(enemy.id, enemy);
}

function addProjectile(engine, source, damage, kind, initialAngle, preferredTargetId) {
  if (!engine.enemies.length) return;

  const target = findNearestEnemy(engine.enemies, source, undefined, preferredTargetId, engine.enemyById);
  if (!target) return;

  const directionX = target.x - source.x;
  const directionY = target.y - source.y;

  const projectile = engine.projectilePool.pop() || {};
  projectile.id = engine.nextId++;
  projectile.x = source.x;
  projectile.y = source.y;
  projectile.angle = initialAngle ?? Math.atan2(directionY, directionX);
  projectile.targetId = target.id;
  projectile.damage = damage;
  projectile.kind = kind;
  projectile.speed = kind === "missile" ? 22 : 270;
  projectile.acceleration = kind === "missile" ? 250 : 0;
  projectile.maxSpeed = kind === "missile" ? 285 : 270;
  projectile.turnRate = kind === "missile" ? 2.8 : 0;
  projectile.lifetime = kind === "missile" ? 5 : 1.5;
  engine.projectiles.push(projectile);
}

function getPoint(event, canvas) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - bounds.left) / bounds.width) * WIDTH,
    y: ((event.clientY - bounds.top) / bounds.height) * HEIGHT,
  };
}

function createHudSnapshot(engine) {
  return {
    elapsed: engine.elapsed,
    hp: engine.hp,
    score: engine.score,
    choiceMilestoneIndex: engine.choiceMilestoneIndex,
    choiceOptions: [...engine.choiceOptions],
    upgrades: [...engine.upgrades],
  };
}

export default function NeonGalaxy({ onBack }) {
  const [hud, setHud] = useState(() => createHudSnapshot(freshEngine()));
  const [gameStatus, setGameStatus] = useState("ready");
  const activePointerId = useRef(null);
  const canvasRef = useRef(null);
  const vectorWorldRef = useRef(null);
  const vectorOverlayRef = useRef(null);
  const vectorNodesRef = useRef({ drone: null, saws: null });
  const engineRef = useRef(freshEngine());
  const requestFrameRef = useRef(() => {});

  useEffect(() => {
    let animationFrame = null;
    let alive = true;
    let previousTime = performance.now();
    let hudAccumulator = HUD_UPDATE_INTERVAL;

    const updateVectorLayer = (current) => {
      const svg = vectorOverlayRef.current;
      const world = vectorWorldRef.current;
      if (!svg || !world) return;

      world.setAttribute("transform", `translate(${CENTER.x - current.plane.x} ${CENTER.y - current.plane.y})`);

      const nodes = vectorNodesRef.current;
      if (current.upgrades.includes("drone")) {
        if (!nodes.drone?.isConnected) nodes.drone = svg.querySelector(".neon-drone");
        nodes.drone?.setAttribute(
          "transform",
          `translate(${current.drone.x} ${current.drone.y}) rotate(${(current.drone.angle * 180) / Math.PI + 90})`,
        );
      } else {
        nodes.drone = null;
      }

      if (current.upgrades.includes("orbitSaw")) {
        if (!nodes.saws?.length || !nodes.saws[0]?.isConnected) {
          nodes.saws = svg.querySelectorAll(".neon-orbit-saw");
        }
        const baseAngle = (current.elapsed * Math.PI * 2) / SAW_REVOLUTION;
        const ownRotation = (current.elapsed * Math.PI * 2) / SAW_SELF_REVOLUTION;
        for (let index = 0; index < nodes.saws.length; index += 1) {
          const angle = baseAngle + (index * Math.PI * 2) / 3;
          const x = current.plane.x + Math.cos(angle) * SAW_RADIUS;
          const y = current.plane.y + Math.sin(angle) * SAW_RADIUS;
          nodes.saws[index].setAttribute(
            "transform",
          `translate(${x} ${y}) rotate(${((angle + Math.PI / 2 + ownRotation) * 180) / Math.PI}) scale(${SAW_RENDER_SCALE})`,
          );
        }
      } else {
        nodes.saws = null;
      }
    };

    const runFrame = (time) => {
      animationFrame = null;
      const delta = Math.min((time - previousTime) / 1000, 0.05);
      previousTime = time;
      const current = engineRef.current;
      let publishHud = false;

      if (current.running) {
        current.elapsed += delta;
        current.spawnTimer += delta;
        current.fireTimer += delta;
        current.droneTimer += delta;
        current.lightningTimer += delta;
        current.burstTimer += delta;
        hudAccumulator += delta;

        for (let index = current.lightningEffects.length - 1; index >= 0; index -= 1) {
          const effect = current.lightningEffects[index];
          effect.life -= delta;
          if (effect.life <= 0) current.lightningEffects.splice(index, 1);
        }

        const joystickMagnitude = Math.hypot(current.joystick.x, current.joystick.y);
        if (joystickMagnitude > 0.05) {
          current.plane.x += current.joystick.x * 155 * delta;
          current.plane.y += current.joystick.y * 155 * delta;
          current.plane.heading = Math.atan2(current.joystick.y, current.joystick.x);
        }
        current.shift.x = ((CENTER.x - current.plane.x) % WIDTH + WIDTH) % WIDTH;
        current.shift.y = ((CENTER.y - current.plane.y) % HEIGHT + HEIGHT) % HEIGHT;

        if (current.upgrades.includes("drone")) {
          const droneTarget = findNearestEnemy(current.enemies, current.plane);
          const directionX = droneTarget ? droneTarget.x - current.plane.x : 1;
          const directionY = droneTarget ? droneTarget.y - current.plane.y : 0;
          const directionLength = Math.hypot(directionX, directionY) || 1;
          const destinationX = current.plane.x + (directionX / directionLength) * 58;
          const destinationY = current.plane.y + (directionY / directionLength) * 58;
          const droneX = destinationX - current.drone.x;
          const droneY = destinationY - current.drone.y;
          const droneDistance = Math.hypot(droneX, droneY) || 1;
          const droneStep = Math.min(droneDistance, 180 * delta);
          current.drone.x += (droneX / droneDistance) * droneStep;
          current.drone.y += (droneY / droneDistance) * droneStep;
          current.drone.angle = Math.atan2(directionY, directionX);
          current.drone.targetId = droneTarget?.id ?? null;
        }

        const spawnDelay = current.elapsed < 10 ? 1 : current.elapsed < 20 ? 0.8 : current.elapsed < 30 ? 0.7 : 0.5;
        while (current.spawnTimer >= spawnDelay) {
          current.spawnTimer -= spawnDelay;
          spawnEnemy(current);
        }

        const fireDelay = current.upgrades.includes("rapid") ? 0.5 : 1;
        if (current.enemies.length) {
          while (current.fireTimer >= fireDelay) {
            current.fireTimer -= fireDelay;
            addProjectile(current, current.plane, 10, "missile", current.plane.heading);
          }
        } else {
          current.fireTimer = Math.min(current.fireTimer, fireDelay);
        }

        if (current.upgrades.includes("burst")) {
          if (current.enemies.length) {
            while (current.burstTimer >= 5) {
              current.burstTimer -= 5;
              const targets = current.enemies.filter((enemy) => !enemy.dead);
              for (let index = targets.length - 1; index > 0; index -= 1) {
                const randomIndex = Math.floor(Math.random() * (index + 1));
                [targets[index], targets[randomIndex]] = [targets[randomIndex], targets[index]];
              }
              if (targets.length) {
                for (let missileIndex = 0; missileIndex < 6; missileIndex += 1) {
                  const target = targets[missileIndex % targets.length];
                  const launchAngle = (missileIndex * Math.PI * 2) / 6;
                  addProjectile(current, {
                    x: current.plane.x + Math.cos(launchAngle) * 9,
                    y: current.plane.y + Math.sin(launchAngle) * 9,
                  }, 10, "missile", undefined, target.id);
                }
              }
            }
          } else {
            current.burstTimer = Math.min(current.burstTimer, 5);
          }
        }

        if (current.upgrades.includes("drone")) {
          if (current.enemies.length) {
            while (current.droneTimer >= 0.2) {
              current.droneTimer -= 0.2;
              addProjectile(current, current.drone, 2, "drone-shot", undefined, current.drone.targetId);
            }
          } else {
            current.droneTimer = Math.min(current.droneTimer, 0.2);
          }
        }

        for (let index = 0; index < current.enemies.length; index += 1) {
          const enemy = current.enemies[index];
          if (enemy.dead) continue;
          const directionX = current.plane.x - enemy.x;
          const directionY = current.plane.y - enemy.y;
          const length = Math.hypot(directionX, directionY) || 1;
          enemy.x += (directionX / length) * enemy.speed * delta;
          enemy.y += (directionY / length) * enemy.speed * delta;
          enemy.angle = Math.atan2(directionY, directionX) * (180 / Math.PI) + 90;
        }

        if (current.upgrades.includes("orbitSaw")) {
          const sawAngle = (current.elapsed * Math.PI * 2) / SAW_REVOLUTION;
          const sawOffsetX0 = Math.cos(sawAngle) * SAW_RADIUS;
          const sawOffsetY0 = Math.sin(sawAngle) * SAW_RADIUS;
          const sawOffsetX1 = Math.cos(sawAngle + 2.0943951) * SAW_RADIUS;
          const sawOffsetY1 = Math.sin(sawAngle + 2.0943951) * SAW_RADIUS;
          const sawOffsetX2 = Math.cos(sawAngle + 4.1887902) * SAW_RADIUS;
          const sawOffsetY2 = Math.sin(sawAngle + 4.1887902) * SAW_RADIUS;
          for (let enemyIndex = 0; enemyIndex < current.enemies.length; enemyIndex += 1) {
            const enemy = current.enemies[enemyIndex];
            if (enemy.dead) continue;
            for (let sawIndex = 0; sawIndex < 3 && !enemy.dead; sawIndex += 1) {
              const sawOffsetX = sawIndex === 0 ? sawOffsetX0 : sawIndex === 1 ? sawOffsetX1 : sawOffsetX2;
              const sawOffsetY = sawIndex === 0 ? sawOffsetY0 : sawIndex === 1 ? sawOffsetY1 : sawOffsetY2;
              const dx = enemy.x - current.plane.x - sawOffsetX;
              const dy = enemy.y - current.plane.y - sawOffsetY;
              const hitRadius = enemy.type === "defender" ? 25 : 20;
              const lastHitAt = enemy.sawHitAt[sawIndex] ?? -Infinity;
              if (dx * dx + dy * dy > hitRadius * hitRadius || current.elapsed - lastHitAt < 0.45) continue;
              enemy.sawHitAt[sawIndex] = current.elapsed;
              enemy.hp -= 3;
              if (enemy.hp <= 0) {
                enemy.dead = true;
                current.score += scoreForEnemy(enemy.type);
              }
            }
          }
        }

        if (current.upgrades.includes("lightning")) {
          while (current.lightningTimer >= LIGHTNING_INTERVAL) {
            if (!strikeLightning(current)) {
              current.lightningTimer = Math.min(current.lightningTimer, LIGHTNING_INTERVAL);
              break;
            }
            current.lightningTimer -= LIGHTNING_INTERVAL;
          }
        }

        let survivingProjectileCount = 0;
        for (let index = 0; index < current.projectiles.length; index += 1) {
          const projectile = current.projectiles[index];
          projectile.lifetime -= delta;
          let target = current.enemyById.get(projectile.targetId);
          if (!target || target.dead) {
            target = findNearestEnemy(current.enemies, projectile, undefined, undefined, current.enemyById);
            if (target) projectile.targetId = target.id;
          }
          let keepProjectile = false;
          if (target && projectile.lifetime > 0) {
            const directionX = target.x - projectile.x;
            const directionY = target.y - projectile.y;
            const targetAngle = Math.atan2(directionY, directionX);
            const angleDifference = normalizeAngle(targetAngle - projectile.angle);
            const turnAmount = projectile.turnRate * delta;
            projectile.angle += clamp(angleDifference, -turnAmount, turnAmount);
            projectile.speed = Math.min(projectile.maxSpeed, projectile.speed + projectile.acceleration * delta);
            projectile.x += Math.cos(projectile.angle) * projectile.speed * delta;
            projectile.y += Math.sin(projectile.angle) * projectile.speed * delta;

            const hitX = target.x - projectile.x;
            const hitY = target.y - projectile.y;
            if (hitX * hitX + hitY * hitY < 256) {
              target.hp -= projectile.damage;
              if (target.hp <= 0) {
                target.dead = true;
                current.score += scoreForEnemy(target.type);
              }
            } else {
              keepProjectile = true;
            }
          }
          if (keepProjectile) {
            current.projectiles[survivingProjectileCount] = projectile;
            survivingProjectileCount += 1;
          } else if (current.projectilePool.length < 160) {
            current.projectilePool.push(projectile);
          }
        }
        current.projectiles.length = survivingProjectileCount;

        let survivingEnemyCount = 0;
        for (let index = 0; index < current.enemies.length; index += 1) {
          const enemy = current.enemies[index];
          const dx = enemy.x - current.plane.x;
          const dy = enemy.y - current.plane.y;
          if (enemy.dead || dx * dx + dy * dy > ENEMY_CULL_DISTANCE * ENEMY_CULL_DISTANCE) {
            current.enemyById.delete(enemy.id);
            if (current.enemyPool.length < MAX_ENEMIES) current.enemyPool.push(enemy);
            continue;
          }
          if (dx * dx + dy * dy < 28 * 28) {
            current.hp -= enemy.type === "defender" ? 2 : 1;
            current.enemyById.delete(enemy.id);
            if (current.enemyPool.length < MAX_ENEMIES) current.enemyPool.push(enemy);
            continue;
          }
          current.enemies[survivingEnemyCount] = enemy;
          survivingEnemyCount += 1;
        }
        current.enemies.length = survivingEnemyCount;

        if (current.hp <= 0) {
          current.hp = 0;
          current.running = false;
          setGameStatus("gameover");
          publishHud = true;
        } else if (current.elapsed >= CHOICE_MILESTONES[current.choiceMilestoneIndex]) {
          current.choiceMilestoneIndex += 1;
          current.choiceOptions = getRandomWeaponOptions(current.upgrades);
          current.running = false;
          setGameStatus("choice");
          publishHud = true;
        }

        if (hudAccumulator >= HUD_UPDATE_INTERVAL) {
          hudAccumulator %= HUD_UPDATE_INTERVAL;
          publishHud = true;
        }
      }

      if (publishHud) setHud(createHudSnapshot(current));
      drawNeonGalaxy(canvasRef.current, current);
      updateVectorLayer(current);
      if (current.running) requestNextFrame();
    };

    const requestNextFrame = () => {
      if (alive && animationFrame === null) animationFrame = requestAnimationFrame(runFrame);
    };
    requestFrameRef.current = requestNextFrame;
    requestNextFrame();
    return () => {
      alive = false;
      requestFrameRef.current = () => {};
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    };
  }, []);

  function startGame() {
    const nextEngine = freshEngine();
    nextEngine.running = true;
    engineRef.current = nextEngine;
    activePointerId.current = null;
    setHud(createHudSnapshot(nextEngine));
    setGameStatus("playing");
    requestFrameRef.current();
  }

  function chooseUpgrade(upgrade) {
    const current = engineRef.current;
    if (current.upgrades.includes(upgrade)) return;
    current.upgrades.push(upgrade);
    current.choiceOptions = [];
    current.running = true;
    current.fireTimer = 0;
    current.droneTimer = 0;
    current.lightningTimer = 0;
    current.burstTimer = 0;
    if (upgrade === "drone") {
      current.drone = { x: current.plane.x + 42, y: current.plane.y, angle: 0, targetId: null };
    }
    setHud(createHudSnapshot(current));
    setGameStatus("playing");
    requestFrameRef.current();
  }

  function updateJoystick(point) {
    const dx = point.x - JOYSTICK.x;
    const dy = point.y - JOYSTICK.y;
    const length = Math.hypot(dx, dy) || 1;
    const scale = Math.min(length, JOYSTICK.radius) / JOYSTICK.radius;
    engineRef.current.joystick.x = (dx / length) * scale;
    engineRef.current.joystick.y = (dy / length) * scale;
  }

  function handlePointerDown(event) {
    if (gameStatus !== "playing" || activePointerId.current !== null) return;
    const point = getPoint(event, canvasRef.current);
    if (distanceBetween(point, JOYSTICK) > JOYSTICK.radius + 24) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    activePointerId.current = event.pointerId;
    updateJoystick(point);
  }

  function handlePointerMove(event) {
    if (activePointerId.current !== event.pointerId) return;
    event.preventDefault();
    updateJoystick(getPoint(event, canvasRef.current));
  }

  function stopJoystick(event) {
    if (activePointerId.current === null || (event && activePointerId.current !== event.pointerId)) return;
    event?.preventDefault();
    activePointerId.current = null;
    engineRef.current.joystick.x = 0;
    engineRef.current.joystick.y = 0;
  }

  const phase = hud.elapsed < 10 ? "SEKTOR 01" : hud.elapsed < 20 ? "SEKTOR 02" : "SEKTOR 03";
  const hpPercent = `${Math.max(0, hud.hp) * 10}%`;
  const choiceMilestone = CHOICE_MILESTONES[hud.choiceMilestoneIndex - 1] ?? 30;

  return (
    <main className="neon-galaxy-page">
      <header className="neon-galaxy-header">
        <button className="neon-back" type="button" onClick={onBack} aria-label="O‘yinlar ro‘yxatiga qaytish">‹</button>
        <div>
          <span className="neon-eyebrow">SAKURA · MINI O‘YIN</span>
          <h1>Neon Galaxy</h1>
        </div>
        <button className="neon-restart" type="button" onClick={startGame}>Qayta</button>
      </header>

      <div className="neon-hud" aria-label="O‘yin ma'lumotlari">
        <div><span>BALL</span><strong>{hud.score}</strong></div>
        <div><span>VAQT</span><strong>{Math.floor(hud.elapsed)}s</strong></div>
        <div className="neon-health"><span>QALQON {hud.hp}/10</span><i><b style={{ width: hpPercent }} /></i></div>
      </div>

      <section className="neon-stage" aria-label="Neon Galaxy o‘yin maydoni">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          role="application"
          aria-label="Pastdagi kursorni burab samolyot yo‘nalishini boshqaring"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={stopJoystick}
          onPointerCancel={stopJoystick}
          onLostPointerCapture={stopJoystick}
        />
        <svg
          ref={vectorOverlayRef}
          className="neon-vector-overlay"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          aria-hidden="true"
        >
          <GalaxyDefs />
          <g ref={vectorWorldRef}>
            {hud.upgrades.includes("drone") && (
              <DroneSprite position={VECTOR_ORIGIN} rotation={0} />
            )}
            {hud.upgrades.includes("orbitSaw") && (
              <>
                <OrbitingSaw position={VECTOR_ORIGIN} />
                <OrbitingSaw position={VECTOR_ORIGIN} />
                <OrbitingSaw position={VECTOR_ORIGIN} />
              </>
            )}
          </g>
        </svg>

        {gameStatus === "ready" && (
          <div className="neon-overlay">
            <span className="neon-overlay-kicker">SEKTOR 01 · SCOUT SIGNAL</span>
            <h2>Galaktikaga uching</h2>
            <p>Pastdagi kursorni buring. Samolyotni ekranda o‘zingiz xohlagan tomonga olib boring va dushmanlardan qoching.</p>
            <button type="button" onClick={startGame}>O‘YINNI BOSHLASH <span>→</span></button>
          </div>
        )}

        {gameStatus === "choice" && (
          <div className="neon-overlay neon-choice-overlay">
            <span className="neon-overlay-kicker">{choiceMilestone} SEKUND · QUROL TANLOVI</span>
            <h2>Yo‘lingizni tanlang</h2>
            <p>Mavjud qurollardan tasodifiy berilgan variantlardan birini tanlang.</p>
            <div className={`neon-choice-grid${hud.choiceOptions.length === 1 ? " neon-choice-grid--single" : ""}`}>
              {hud.choiceOptions.map((weaponId) => {
                const weapon = WEAPON_CHOICES.find((item) => item.id === weaponId);
                if (!weapon) return null;
                return (
                  <button key={weapon.id} type="button" onClick={() => chooseUpgrade(weapon.id)}>
                    <UpgradeIcon type={weapon.id} />
                    <strong>{weapon.title}</strong><small>{weapon.detail}</small>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {gameStatus === "gameover" && (
          <div className="neon-overlay">
            <span className="neon-overlay-kicker">SIGNAL LOST</span>
            <h2>Samolyot qulab tushdi</h2>
            <p>Yakuniy ball: <strong>{hud.score}</strong>. Galaktika hali ham sizni kutmoqda.</p>
            <button type="button" onClick={startGame}>QAYTA URINISH <span>↻</span></button>
          </div>
        )}
      </section>

      <div className="neon-footer-hint"><span className="neon-live-dot" />{phase} <i /> Kursorni ushlab, yo‘nalishni tanlang</div>
    </main>
  );
}
