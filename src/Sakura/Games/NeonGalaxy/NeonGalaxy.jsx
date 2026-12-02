import { useEffect, useRef, useState } from "react";
import "./NeonGalaxy.css";
import {
  DroneShot,
  DroneSprite,
  GalaxyBackdrop,
  GalaxyDefs,
  Grunt,
  Joystick,
  LightningStrike,
  Missile,
  OrbitingSaw,
  PlaneSprite,
  Scout,
  UpgradeIcon,
  Defender,
} from "./NeonGalaxySvg";

const WIDTH = 460;
const HEIGHT = 720;
const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
const JOYSTICK = { x: CENTER.x, y: 630, radius: 47 };
const MAX_JOYSTICK = 35;
const STARTING_HP = 10;
const LIGHTNING_RANGE = 150;
const LIGHTNING_CHAIN_RANGE = 50;
const LIGHTNING_INTERVAL = 1.3;
const SAW_RADIUS = 100;
const SAW_REVOLUTION = 4;
const CHOICE_MILESTONES = [30, 60, 100, 150];

const WEAPON_CHOICES = [
  { id: "rapid", title: "Raketa 2x", detail: "Har 0.5 sekundda" },
  { id: "drone", title: "Dron", detail: "0.2s · zarar 2" },
  { id: "lightning", title: "Lightning Strike", detail: "1.3s · 150px · 10/8/6" },
  { id: "burst", title: "Burst", detail: "5s · 6 ta missile · 10 zarar" },
  { id: "orbitSaw", title: "Orbiting Saw", detail: "100px · 3 ta · 4s aylanish" },
];

const STAR_FIELD = Array.from({ length: 82 }, (_, index) => ({
  x: (index * 73 + 19) % WIDTH,
  y: (index * 137 + 31) % HEIGHT,
  r: index % 9 === 0 ? 1.8 : index % 3 === 0 ? 1.15 : 0.65,
  opacity: 0.35 + (index % 6) * 0.1,
}));

const INITIAL_ENGINE = {
  elapsed: 0,
  hp: STARTING_HP,
  score: 0,
  enemies: [],
  projectiles: [],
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
    projectiles: [],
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

function findNearestEnemy(enemies, source, excludedIds = new Set(), preferredTargetId) {
  const preferredTarget = enemies.find((enemy) => enemy.id === preferredTargetId && !excludedIds.has(enemy.id));
  if (preferredTarget) return preferredTarget;

  let closestTarget = null;
  let closestDistance = Infinity;
  enemies.forEach((enemy) => {
    if (excludedIds.has(enemy.id)) return;
    const enemyDistance = distanceBetween(source, enemy);
    if (enemyDistance < closestDistance) {
      closestTarget = enemy;
      closestDistance = enemyDistance;
    }
  });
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

function getSawPositions(plane, elapsed) {
  return Array.from({ length: 3 }, (_, index) => {
    const angle = (elapsed * Math.PI * 2) / SAW_REVOLUTION + (index * Math.PI * 2) / 3;
    return {
      x: plane.x + Math.cos(angle) * SAW_RADIUS,
      y: plane.y + Math.sin(angle) * SAW_RADIUS,
      angle: angle + Math.PI / 2,
    };
  });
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
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
}

function strikeLightning(engine, defeatedIds) {
  const candidates = engine.enemies.filter((enemy) => (
    !defeatedIds.has(enemy.id) && distanceBetween(engine.plane, enemy) <= LIGHTNING_RANGE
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
      defeatedIds.add(target.id);
      engine.score += scoreForEnemy(target.type);
    }

    previousTarget = target;
    if (chainIndex === 2) break;
    target = findNearestEnemy(engine.enemies, previousTarget, new Set([...defeatedIds, ...struckIds]));
  }

  engine.lightningEffects.push({
    id: engine.nextId++,
    segments,
    life: 0.2,
  });
  return true;
}

function spawnEnemy(engine) {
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

  engine.enemies.push({
    id: engine.nextId++,
    type,
    x,
    y,
    hp: maxHp,
    maxHp,
    speed: type === "defender" ? 26 : type === "grunt" ? 30 : 42,
    sawHitAt: {},
    angle: Math.atan2(engine.plane.y - y, engine.plane.x - x) * (180 / Math.PI) + 90,
  });
}

function addProjectile(engine, source, damage, color, kind, initialAngle, preferredTargetId) {
  if (!engine.enemies.length) return;

  const target = findNearestEnemy(engine.enemies, source, new Set(), preferredTargetId);
  if (!target) return;

  const direction = {
    x: target.x - source.x,
    y: target.y - source.y,
  };
  const length = Math.hypot(direction.x, direction.y) || 1;

  engine.projectiles.push({
    id: engine.nextId++,
    x: source.x,
    y: source.y,
    angle: initialAngle ?? Math.atan2(direction.y, direction.x),
    targetId: target.id,
    damage,
    color,
    kind,
    speed: kind === "missile" ? 22 : 270,
    acceleration: kind === "missile" ? 250 : 0,
    maxSpeed: kind === "missile" ? 285 : 270,
    turnRate: kind === "missile" ? 2.8 : 0,
    lifetime: kind === "missile" ? 5 : 1.5,
    directionX: direction.x / length,
    directionY: direction.y / length,
  });
}

function getPoint(event) {
  const svg = event.currentTarget;
  const screenPoint = svg.createSVGPoint();
  screenPoint.x = event.clientX;
  screenPoint.y = event.clientY;
  const matrix = svg.getScreenCTM();
  if (!matrix) return JOYSTICK;
  return screenPoint.matrixTransform(matrix.inverse());
}

export default function NeonGalaxy({ onBack }) {
  const [engine, setEngine] = useState(freshEngine);
  const [gameStatus, setGameStatus] = useState("ready");
  const [joystick, setJoystick] = useState({ x: 0, y: 0 });
  const activePointerId = useRef(null);
  const engineRef = useRef(engine);

  useEffect(() => {
    let animationFrame;
    let previousTime = performance.now();

    const runFrame = (time) => {
      const delta = Math.min((time - previousTime) / 1000, 0.05);
      previousTime = time;
      const current = engineRef.current;

      if (current.running) {
        current.elapsed += delta;
        current.spawnTimer += delta;
        current.fireTimer += delta;
        current.droneTimer += delta;
        current.lightningTimer += delta;
        current.burstTimer += delta;
        current.lightningEffects = current.lightningEffects
          .map((effect) => ({ ...effect, life: effect.life - delta }))
          .filter((effect) => effect.life > 0);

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
          const targetDirection = droneTarget
            ? { x: droneTarget.x - current.plane.x, y: droneTarget.y - current.plane.y }
            : { x: 1, y: 0 };
          const targetDirectionLength = Math.hypot(targetDirection.x, targetDirection.y) || 1;

          const destination = {
            x: current.plane.x + (targetDirection.x / targetDirectionLength) * 58,
            y: current.plane.y + (targetDirection.y / targetDirectionLength) * 58,
          };
          const droneDirection = {
            x: destination.x - current.drone.x,
            y: destination.y - current.drone.y,
          };
          const droneDistance = Math.hypot(droneDirection.x, droneDirection.y) || 1;
          const droneStep = Math.min(droneDistance, 180 * delta);
          current.drone.x += (droneDirection.x / droneDistance) * droneStep;
          current.drone.y += (droneDirection.y / droneDistance) * droneStep;
          current.drone.angle = Math.atan2(targetDirection.y, targetDirection.x);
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
            addProjectile(current, current.plane, 10, "#b7ff4e", "missile", current.plane.heading);
          }
        } else {
          current.fireTimer = Math.min(current.fireTimer, fireDelay);
        }

        if (current.upgrades.includes("burst")) {
          if (current.enemies.length) {
            while (current.burstTimer >= 5) {
              current.burstTimer -= 5;
              const targets = [...current.enemies];
              for (let index = targets.length - 1; index > 0; index -= 1) {
                const randomIndex = Math.floor(Math.random() * (index + 1));
                [targets[index], targets[randomIndex]] = [targets[randomIndex], targets[index]];
              }
              for (let missileIndex = 0; missileIndex < 6; missileIndex += 1) {
                const target = targets[missileIndex % targets.length];
                const launchAngle = (missileIndex * Math.PI * 2) / 6;
                const source = {
                  x: current.plane.x + Math.cos(launchAngle) * 9,
                  y: current.plane.y + Math.sin(launchAngle) * 9,
                };
                addProjectile(current, source, 10, "#b7ff4e", "missile", undefined, target.id);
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
              const droneSource = {
                x: current.drone.x,
                y: current.drone.y,
              };
              addProjectile(current, droneSource, 2, "#67e9ff", "drone-shot", undefined, current.drone.targetId);
            }
          } else {
            current.droneTimer = Math.min(current.droneTimer, 0.2);
          }
        }

        current.enemies.forEach((enemy) => {
          const direction = { x: current.plane.x - enemy.x, y: current.plane.y - enemy.y };
          const length = Math.hypot(direction.x, direction.y) || 1;
          enemy.x += (direction.x / length) * enemy.speed * delta;
          enemy.y += (direction.y / length) * enemy.speed * delta;
          enemy.angle = Math.atan2(direction.y, direction.x) * (180 / Math.PI) + 90;
        });

        const survivingProjectiles = [];
        const defeatedIds = new Set();
        if (current.upgrades.includes("orbitSaw")) {
          const sawPositions = getSawPositions(current.plane, current.elapsed);
          current.enemies.forEach((enemy) => {
            if (defeatedIds.has(enemy.id)) return;
            sawPositions.forEach((saw, sawIndex) => {
              if (defeatedIds.has(enemy.id)) return;
              const hitRadius = enemy.type === "defender" ? 25 : 20;
              const lastHitAt = enemy.sawHitAt[sawIndex] ?? -Infinity;
              if (distanceBetween(enemy, saw) > hitRadius || current.elapsed - lastHitAt < 0.45) return;
              enemy.sawHitAt[sawIndex] = current.elapsed;
              enemy.hp -= 3;
              if (enemy.hp <= 0) {
                defeatedIds.add(enemy.id);
                current.score += scoreForEnemy(enemy.type);
              }
            });
          });
        }

        if (current.upgrades.includes("lightning")) {
          while (current.lightningTimer >= LIGHTNING_INTERVAL) {
            if (!strikeLightning(current, defeatedIds)) {
              current.lightningTimer = Math.min(current.lightningTimer, LIGHTNING_INTERVAL);
              break;
            }
            current.lightningTimer -= LIGHTNING_INTERVAL;
          }
        }

        current.projectiles.forEach((projectile) => {
          projectile.lifetime -= delta;
          const target = findNearestEnemy(current.enemies, projectile, defeatedIds, projectile.targetId);
          if (!target) return;
          if (projectile.lifetime <= 0) return;
          projectile.targetId = target.id;

          const direction = { x: target.x - projectile.x, y: target.y - projectile.y };
          const targetAngle = Math.atan2(direction.y, direction.x);
          const angleDifference = normalizeAngle(targetAngle - projectile.angle);
          const turnAmount = projectile.turnRate * delta;
          projectile.angle += clamp(angleDifference, -turnAmount, turnAmount);
          projectile.speed = Math.min(projectile.maxSpeed, projectile.speed + projectile.acceleration * delta);
          projectile.x += Math.cos(projectile.angle) * projectile.speed * delta;
          projectile.y += Math.sin(projectile.angle) * projectile.speed * delta;

          if (distanceBetween(projectile, target) < 16) {
            target.hp -= projectile.damage;
            if (target.hp <= 0) {
              defeatedIds.add(target.id);
              current.score += scoreForEnemy(target.type);
            }
          } else {
            survivingProjectiles.push(projectile);
          }
        });

        current.projectiles = survivingProjectiles;
        current.enemies = current.enemies.filter((enemy) => {
          if (defeatedIds.has(enemy.id)) return false;
          if (distanceBetween(enemy, current.plane) < 28) {
            current.hp -= enemy.type === "defender" ? 2 : 1;
            return false;
          }
          return true;
        });

        if (current.hp <= 0) {
          current.hp = 0;
          current.running = false;
          setGameStatus("gameover");
        } else if (current.elapsed >= CHOICE_MILESTONES[current.choiceMilestoneIndex]) {
          current.choiceMilestoneIndex += 1;
          current.choiceOptions = getRandomWeaponOptions(current.upgrades);
          current.running = false;
          setGameStatus("choice");
        }

        setEngine({
          ...current,
          enemies: [...current.enemies],
          projectiles: [...current.projectiles],
          joystick: { ...current.joystick },
          plane: { ...current.plane },
          drone: { ...current.drone },
          shift: { ...current.shift },
          upgrades: [...current.upgrades],
          choiceOptions: [...current.choiceOptions],
          lightningEffects: [...current.lightningEffects],
        });
      }

      animationFrame = requestAnimationFrame(runFrame);
    };

    animationFrame = requestAnimationFrame(runFrame);
    return () => cancelAnimationFrame(animationFrame);
  }, []);

  function startGame() {
    const nextEngine = freshEngine();
    nextEngine.running = true;
    engineRef.current = nextEngine;
    setEngine(nextEngine);
    setJoystick({ x: 0, y: 0 });
    activePointerId.current = null;
    setGameStatus("playing");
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
    setEngine({
      ...current,
      enemies: [...current.enemies],
      projectiles: [...current.projectiles],
      upgrades: [...current.upgrades],
      choiceOptions: [...current.choiceOptions],
    });
    setGameStatus("playing");
  }

  function updateJoystick(point) {
    const dx = point.x - JOYSTICK.x;
    const dy = point.y - JOYSTICK.y;
    const length = Math.hypot(dx, dy) || 1;
    const scale = Math.min(length, JOYSTICK.radius) / JOYSTICK.radius;
    const nextJoystick = {
      x: (dx / length) * scale,
      y: (dy / length) * scale,
    };
    engineRef.current.joystick = nextJoystick;
    setJoystick(nextJoystick);
  }

  function handlePointerDown(event) {
    if (gameStatus !== "playing" || activePointerId.current !== null) return;
    const point = getPoint(event);
    if (distanceBetween(point, JOYSTICK) > JOYSTICK.radius + 24) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    activePointerId.current = event.pointerId;
    updateJoystick(point);
  }

  function handlePointerMove(event) {
    if (activePointerId.current !== event.pointerId) return;
    event.preventDefault();
    updateJoystick(getPoint(event));
  }

  function stopJoystick(event) {
    if (activePointerId.current === null || (event && activePointerId.current !== event.pointerId)) return;
    event?.preventDefault();
    activePointerId.current = null;
    const nextJoystick = { x: 0, y: 0 };
    engineRef.current.joystick = nextJoystick;
    setJoystick(nextJoystick);
  }

  const planeAngle = engine.plane.heading * (180 / Math.PI) + 90;
  const dronePosition = engine.drone;
  const phase = engine.elapsed < 10 ? "SEKTOR 01" : engine.elapsed < 20 ? "SEKTOR 02" : "SEKTOR 03";
  const hpPercent = `${Math.max(0, engine.hp) * 10}%`;
  const choiceMilestone = CHOICE_MILESTONES[engine.choiceMilestoneIndex - 1] ?? 30;
  const sawPositions = engine.upgrades.includes("orbitSaw") ? getSawPositions(engine.plane, engine.elapsed) : [];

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
        <div><span>BALL</span><strong>{engine.score}</strong></div>
        <div><span>VAQT</span><strong>{Math.floor(engine.elapsed)}s</strong></div>
        <div className="neon-health"><span>QALQON {engine.hp}/10</span><i><b style={{ width: hpPercent }} /></i></div>
      </div>

      <section className="neon-stage" aria-label="Neon Galaxy o‘yin maydoni">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="application"
          aria-label="Pastdagi kursorni burab samolyot yo‘nalishini boshqaring"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={stopJoystick}
          onPointerCancel={stopJoystick}
          onLostPointerCapture={stopJoystick}
        >
          <GalaxyDefs />
          <GalaxyBackdrop width={WIDTH} height={HEIGHT} stars={STAR_FIELD} shift={engine.shift} />

          <g transform={`translate(${CENTER.x - engine.plane.x} ${CENTER.y - engine.plane.y})`}>
            {engine.upgrades.includes("lightning") && (
              <circle className="neon-lightning-range" cx={engine.plane.x} cy={engine.plane.y} r={LIGHTNING_RANGE} />
            )}
            {engine.upgrades.includes("orbitSaw") && (
              <circle className="neon-saw-orbit" cx={engine.plane.x} cy={engine.plane.y} r={SAW_RADIUS} />
            )}
            <g className="neon-projectiles">
              {engine.projectiles.map((projectile) => (
                projectile.kind === "missile"
                  ? <Missile key={projectile.id} projectile={projectile} />
                  : <DroneShot key={projectile.id} projectile={projectile} />
              ))}
            </g>

            <g className="neon-enemies">
              {engine.enemies.map((enemy) => (
                <g key={enemy.id}>
                  {enemy.type === "defender" ? <Defender enemy={enemy} /> : enemy.type === "grunt" ? <Grunt enemy={enemy} /> : <Scout enemy={enemy} />}
                  <rect className="neon-enemy-health-bg" x={enemy.x - 11} y={enemy.y + 16} width="22" height="2" rx="1" />
                  <rect className="neon-enemy-health" x={enemy.x - 11} y={enemy.y + 16} width={22 * (enemy.hp / enemy.maxHp)} height="2" rx="1" />
                </g>
              ))}

              {engine.upgrades.includes("drone") && (
                <DroneSprite position={dronePosition} rotation={engine.drone.angle * (180 / Math.PI) + 90} />
              )}
            </g>

            {engine.lightningEffects.map((effect) => (
              <LightningStrike key={effect.id} effect={effect} />
            ))}

            {sawPositions.map((position, index) => <OrbitingSaw key={index} position={position} />)}
          </g>

          <PlaneSprite position={CENTER} rotation={planeAngle} />
          <Joystick
            position={{
              x: JOYSTICK.x,
              y: JOYSTICK.y,
              knobX: joystick.x * MAX_JOYSTICK,
              knobY: joystick.y * MAX_JOYSTICK,
            }}
          />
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
            <span className="neon-overlay-kicker">
              {choiceMilestone} SEKUND · QUROL TANLOVI
            </span>
            <h2>Yo‘lingizni tanlang</h2>
            <p>Mavjud qurollardan tasodifiy berilgan variantlardan birini tanlang.</p>
            <div className={`neon-choice-grid${engine.choiceOptions.length === 1 ? " neon-choice-grid--single" : ""}`}>
              {engine.choiceOptions.map((weaponId) => {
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
            <p>Yakuniy ball: <strong>{engine.score}</strong>. Galaktika hali ham sizni kutmoqda.</p>
            <button type="button" onClick={startGame}>QAYTA URINISH <span>↻</span></button>
          </div>
        )}
      </section>

      <div className="neon-footer-hint"><span className="neon-live-dot" />{phase} <i /> Kursorni ushlab, yo‘nalishni tanlang</div>
    </main>
  );
}
