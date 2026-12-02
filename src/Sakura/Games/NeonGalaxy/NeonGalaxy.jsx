import { useEffect, useRef, useState } from "react";
import "./NeonGalaxy.css";
import {
  DroneShot,
  DroneSprite,
  GalaxyBackdrop,
  GalaxyDefs,
  Grunt,
  Joystick,
  Missile,
  PlaneSprite,
  Scout,
  UpgradeIcon,
} from "./NeonGalaxySvg";

const WIDTH = 460;
const HEIGHT = 720;
const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
const JOYSTICK = { x: 78, y: 630, radius: 47 };
const MAX_JOYSTICK = 35;
const STARTING_HP = 10;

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
  running: false,
  choiceShown: false,
  upgrade: null,
  joystick: { x: 0, y: 0 },
  plane: { x: CENTER.x, y: CENTER.y, heading: -Math.PI / 2 },
};

function freshEngine() {
  return {
    ...INITIAL_ENGINE,
    enemies: [],
    projectiles: [],
    joystick: { x: 0, y: 0 },
    plane: { x: CENTER.x, y: CENTER.y, heading: -Math.PI / 2 },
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

function spawnEnemy(engine) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 390 + Math.random() * 95;
  const grunt = engine.elapsed >= 30 && Math.random() >= 0.7;
  const type = grunt ? "grunt" : "scout";
  const x = CENTER.x + Math.cos(angle) * radius;
  const y = CENTER.y + Math.sin(angle) * radius;
  const maxHp = grunt ? 15 : 10;

  engine.enemies.push({
    id: engine.nextId++,
    type,
    x,
    y,
    hp: maxHp,
    maxHp,
    speed: grunt ? 30 : 42,
    angle: Math.atan2(engine.plane.y - y, engine.plane.x - x) * (180 / Math.PI) + 90,
  });
}

function addProjectile(engine, source, damage, color, kind, initialAngle) {
  if (!engine.enemies.length) return;

  let target = engine.enemies[0];
  let closestDistance = distanceBetween(source, target);
  engine.enemies.slice(1).forEach((enemy) => {
    const enemyDistance = distanceBetween(source, enemy);
    if (enemyDistance < closestDistance) {
      target = enemy;
      closestDistance = enemyDistance;
    }
  });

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
    turnRate: kind === "missile" ? 4.8 : 0,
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
  const pointerDown = useRef(false);
  const engineRef = useRef(engine);

  useEffect(() => {
    engineRef.current = engine;
  }, [engine]);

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

        if (Math.hypot(current.joystick.x, current.joystick.y) > 0.05) {
          current.plane.x = clamp(current.plane.x + current.joystick.x * 155 * delta, 28, WIDTH - 28);
          current.plane.y = clamp(current.plane.y + current.joystick.y * 155 * delta, 32, HEIGHT - 32);
          current.plane.heading = Math.atan2(current.joystick.y, current.joystick.x);
        }

        const spawnDelay = current.elapsed < 10 ? 1 : current.elapsed < 20 ? 0.8 : current.elapsed < 30 ? 0.7 : 0.5;
        while (current.spawnTimer >= spawnDelay) {
          current.spawnTimer -= spawnDelay;
          spawnEnemy(current);
        }

        const fireDelay = current.upgrade === "rapid" ? 0.5 : 1;
        while (current.fireTimer >= fireDelay) {
          current.fireTimer -= fireDelay;
          addProjectile(current, current.plane, 10, "#b7ff4e", "missile", current.plane.heading);
        }

        if (current.upgrade === "drone") {
          while (current.droneTimer >= 0.2) {
            current.droneTimer -= 0.2;
            const droneAngle = current.elapsed * 2.8;
            const droneSource = {
              x: current.plane.x + Math.cos(droneAngle) * 48,
              y: current.plane.y + Math.sin(droneAngle) * 48,
            };
            addProjectile(current, droneSource, 2, "#67e9ff", "drone-shot");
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
        current.projectiles.forEach((projectile) => {
          const target = current.enemies.find((enemy) => enemy.id === projectile.targetId);
          if (!target) return;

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
              current.score += target.type === "grunt" ? 15 : 10;
            }
          } else {
            survivingProjectiles.push(projectile);
          }
        });

        current.projectiles = survivingProjectiles;
        current.enemies = current.enemies.filter((enemy) => {
          if (defeatedIds.has(enemy.id)) return false;
          if (distanceBetween(enemy, current.plane) < 28) {
            current.hp -= 1;
            return false;
          }
          return true;
        });

        if (current.hp <= 0) {
          current.hp = 0;
          current.running = false;
          setGameStatus("gameover");
        } else if (current.elapsed >= 30 && !current.choiceShown) {
          current.choiceShown = true;
          current.running = false;
          setGameStatus("choice");
        }

        setEngine({
          ...current,
          enemies: [...current.enemies],
          projectiles: [...current.projectiles],
          joystick: { ...current.joystick },
          plane: { ...current.plane },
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
    pointerDown.current = false;
    setGameStatus("playing");
  }

  function chooseUpgrade(upgrade) {
    const current = engineRef.current;
    current.upgrade = upgrade;
    current.running = true;
    current.fireTimer = 0;
    current.droneTimer = 0;
    setEngine({ ...current, enemies: [...current.enemies], projectiles: [...current.projectiles] });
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
    if (gameStatus !== "playing") return;
    const point = getPoint(event);
    if (distanceBetween(point, JOYSTICK) > JOYSTICK.radius + 24) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointerDown.current = true;
    updateJoystick(point);
  }

  function handlePointerMove(event) {
    if (!pointerDown.current) return;
    event.preventDefault();
    updateJoystick(getPoint(event));
  }

  function stopJoystick(event) {
    if (!pointerDown.current) return;
    event.preventDefault();
    pointerDown.current = false;
    const nextJoystick = { x: 0, y: 0 };
    engineRef.current.joystick = nextJoystick;
    setJoystick(nextJoystick);
  }

  const planeAngle = engine.plane.heading * (180 / Math.PI) + 90;
  const droneAngle = engine.elapsed * 2.8;
  const dronePosition = {
    x: engine.plane.x + Math.cos(droneAngle) * 48,
    y: engine.plane.y + Math.sin(droneAngle) * 48,
  };
  const phase = engine.elapsed < 10 ? "SEKTOR 01" : engine.elapsed < 20 ? "SEKTOR 02" : "SEKTOR 03";
  const hpPercent = `${Math.max(0, engine.hp) * 10}%`;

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
        >
          <GalaxyDefs />
          <GalaxyBackdrop width={WIDTH} height={HEIGHT} stars={STAR_FIELD} />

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
                {enemy.type === "grunt" ? <Grunt enemy={enemy} /> : <Scout enemy={enemy} />}
                <rect className="neon-enemy-health-bg" x={enemy.x - 16} y={enemy.y + 24} width="32" height="3" rx="1.5" />
                <rect className="neon-enemy-health" x={enemy.x - 16} y={enemy.y + 24} width={32 * (enemy.hp / enemy.maxHp)} height="3" rx="1.5" />
              </g>
            ))}
          </g>

          {engine.upgrade === "drone" && (
            <DroneSprite position={dronePosition} rotation={droneAngle * (180 / Math.PI) + 90} />
          )}

          <PlaneSprite position={engine.plane} rotation={planeAngle} />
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
            <span className="neon-overlay-kicker">30 SEKUND · UPGRADE</span>
            <h2>Yo‘lingizni tanlang</h2>
            <p>Keyingi janglar uchun bitta kuchaytirishni tanlang.</p>
            <div className="neon-choice-grid">
              <button type="button" onClick={() => chooseUpgrade("rapid")}>
                <UpgradeIcon type="rapid" />
                <strong>Raketa 2x</strong><small>Har 0.5 sekundda</small>
              </button>
              <button type="button" onClick={() => chooseUpgrade("drone")}>
                <UpgradeIcon type="drone" />
                <strong>Dron</strong><small>0.2s · zarar 2</small>
              </button>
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
