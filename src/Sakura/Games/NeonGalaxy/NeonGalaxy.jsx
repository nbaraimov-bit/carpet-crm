import { useEffect, useRef, useState } from "react";
import "./NeonGalaxy.css";

const WIDTH = 400;
const HEIGHT = 640;
const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
const JOYSTICK = { x: 72, y: 560, radius: 47 };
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
  shift: { x: 0, y: 0 },
};

function freshEngine() {
  return {
    ...INITIAL_ENGINE,
    enemies: [],
    projectiles: [],
    joystick: { x: 0, y: 0 },
    shift: { x: 0, y: 0 },
  };
}

function distanceBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function spawnEnemy(engine) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 340 + Math.random() * 95;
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
    angle: Math.atan2(CENTER.y - y, CENTER.x - x) * (180 / Math.PI) + 90,
  });
}

function addProjectile(engine, source, damage, color) {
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
    vx: direction.x / length,
    vy: direction.y / length,
    targetId: target.id,
    damage,
    color,
    speed: source === CENTER ? 310 : 270,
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

function StarLayer({ shift }) {
  const offsets = [-WIDTH, 0, WIDTH];

  return offsets.flatMap((offsetX) => offsets.map((offsetY) => (
    <g key={`${offsetX}-${offsetY}`} transform={`translate(${shift.x + offsetX} ${shift.y + offsetY})`}>
      {STAR_FIELD.map((star, index) => (
        <circle
          key={`${offsetX}-${offsetY}-${index}`}
          cx={star.x}
          cy={star.y}
          r={star.r}
          fill={index % 5 === 0 ? "#94fff0" : "#ffffff"}
          opacity={star.opacity}
        />
      ))}
    </g>
  )));
}

function Scout({ enemy }) {
  return (
    <g className="neon-enemy neon-scout" transform={`translate(${enemy.x} ${enemy.y}) rotate(${enemy.angle})`}>
      <path d="M0-19 9-7 22 5 7 7 0 18-7 7-22 5-9-7Z" />
      <path d="M0-12 5-3 0 7-5-3Z" className="neon-enemy-core" />
      <path d="M-18 4-29 9M18 4l11 5" className="neon-enemy-wing" />
      <circle cy="-3" r="2.5" className="neon-enemy-eye" />
    </g>
  );
}

function Grunt({ enemy }) {
  return (
    <g className="neon-enemy neon-grunt" transform={`translate(${enemy.x} ${enemy.y}) rotate(${enemy.angle})`}>
      <path d="M0-23 13-13 21 8 10 17 0 12-10 17-21 8-13-13Z" />
      <path d="M-7-10h14l4 12H-11Z" className="neon-enemy-core" />
      <path d="M-16-2-28 10M16-2l12 12M-7 16l-6 10M7 16l6 10" className="neon-enemy-wing" />
      <circle cy="-4" r="3" className="neon-enemy-eye" />
    </g>
  );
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
        current.shift.x = (current.shift.x - current.joystick.x * delta * 42 + WIDTH * 2) % WIDTH;
        current.shift.y = (current.shift.y - current.joystick.y * delta * 42 + HEIGHT * 2) % HEIGHT;

        const spawnDelay = current.elapsed < 10 ? 0.7 : current.elapsed < 20 ? 0.5 : 0.4;
        while (current.spawnTimer >= spawnDelay) {
          current.spawnTimer -= spawnDelay;
          spawnEnemy(current);
        }

        const fireDelay = current.upgrade === "rapid" ? 0.5 : 1;
        while (current.fireTimer >= fireDelay) {
          current.fireTimer -= fireDelay;
          addProjectile(current, CENTER, 10, "#b7ff4e");
        }

        if (current.upgrade === "drone") {
          while (current.droneTimer >= 0.2) {
            current.droneTimer -= 0.2;
            const droneAngle = current.elapsed * 2.8;
            const droneSource = {
              x: CENTER.x + Math.cos(droneAngle) * 48,
              y: CENTER.y + Math.sin(droneAngle) * 48,
            };
            addProjectile(current, droneSource, 2, "#67e9ff");
          }
        }

        current.enemies.forEach((enemy) => {
          const direction = { x: CENTER.x - enemy.x, y: CENTER.y - enemy.y };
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
          const length = Math.hypot(direction.x, direction.y) || 1;
          projectile.vx = direction.x / length;
          projectile.vy = direction.y / length;
          projectile.x += projectile.vx * projectile.speed * delta;
          projectile.y += projectile.vy * projectile.speed * delta;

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
          if (distanceBetween(enemy, CENTER) < 28) {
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
          shift: { ...current.shift },
          joystick: { ...current.joystick },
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

  const planeAngle = Math.atan2(joystick.y, joystick.x) * (180 / Math.PI) + 90;
  const droneAngle = engine.elapsed * 2.8;
  const dronePosition = {
    x: CENTER.x + Math.cos(droneAngle) * 48,
    y: CENTER.y + Math.sin(droneAngle) * 48,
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
          <defs>
            <linearGradient id="neon-space" x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#070a25" />
              <stop offset=".52" stopColor="#101344" />
              <stop offset="1" stopColor="#160a2f" />
            </linearGradient>
            <radialGradient id="neon-nebula" cx="50%" cy="45%" r="72%">
              <stop stopColor="#1bd5d0" stopOpacity=".18" />
              <stop offset=".45" stopColor="#6d3dce" stopOpacity=".12" />
              <stop offset="1" stopColor="#0a0924" stopOpacity="0" />
            </radialGradient>
            <filter id="neon-glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <filter id="neon-soft-glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
          </defs>

          <rect width={WIDTH} height={HEIGHT} fill="url(#neon-space)" />
          <ellipse cx="205" cy="285" rx="225" ry="285" fill="url(#neon-nebula)" />
          <path className="neon-galaxy-ribbon" d="M-80 185C65 60 199 124 480 20M-110 490C100 372 238 442 480 314" />
          <StarLayer shift={engine.shift} />

          <g className="neon-projectiles">
            {engine.projectiles.map((projectile) => (
              <g key={projectile.id} transform={`translate(${projectile.x} ${projectile.y}) rotate(${Math.atan2(projectile.vy, projectile.vx) * (180 / Math.PI) + 90})`}>
                <path d="M0-10 3 6 0 10-3 6Z" fill={projectile.color} filter="url(#neon-glow)" />
              </g>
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
            <g className="neon-drone" transform={`translate(${dronePosition.x} ${dronePosition.y}) rotate(${droneAngle * (180 / Math.PI) + 90})`}>
              <circle r="15" />
              <path d="M0-11 7 8 0 5-7 8Z" />
              <path d="M-14 0h-6M14 0h6" />
            </g>
          )}

          <g className="neon-plane" transform={`translate(${CENTER.x} ${CENTER.y}) rotate(${planeAngle})`}>
            <circle r="36" className="neon-plane-aura" />
            <path d="M0-30 16 21 0 14-16 21Z" className="neon-plane-body" />
            <path d="M0-18 5 8 0 5-5 8Z" className="neon-plane-cockpit" />
            <path d="M-12 13h24" className="neon-plane-wing" />
          </g>

          <g className="neon-joystick" transform={`translate(${JOYSTICK.x} ${JOYSTICK.y})`}>
            <circle r="48" className="neon-joystick-base" />
            <circle r="35" className="neon-joystick-ring" />
            <circle cx={joystick.x * MAX_JOYSTICK} cy={joystick.y * MAX_JOYSTICK} r="16" className="neon-joystick-knob" />
            <path d="m0-26 4 8h-8ZM26 0l-8 4v-8ZM0 26l-4-8h8ZM-26 0l8-4v8Z" className="neon-joystick-arrows" />
            <text y="72" textAnchor="middle">BURING</text>
          </g>
        </svg>

        {gameStatus === "ready" && (
          <div className="neon-overlay">
            <span className="neon-overlay-kicker">SEKTOR 01 · SCOUT SIGNAL</span>
            <h2>Galaktikaga uching</h2>
            <p>Pastdagi kursorni buring. Samolyot markazda qoladi, galaktika esa siz tanlagan tomonga oqadi.</p>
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
                <svg viewBox="0 0 40 40" aria-hidden="true"><path d="m23 3-14 19h10l-2 15 14-20H21Z" /></svg>
                <strong>Raketa 2x</strong><small>Har 0.5 sekundda</small>
              </button>
              <button type="button" onClick={() => chooseUpgrade("drone")}>
                <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="8" /><path d="M12 20H4m32 0h-8M20 12V4m0 32v-8" /></svg>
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
