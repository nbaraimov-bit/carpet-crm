export function GalaxyDefs() {
  return (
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
  );
}

export function GalaxyBackdrop({ width, height, stars, shift }) {
  const offsets = [-width, 0, width];

  return (
    <>
      <rect width={width} height={height} fill="url(#neon-space)" />
      {offsets.flatMap((offsetX) => offsets.map((offsetY) => (
        <g key={`${offsetX}-${offsetY}`} transform={`translate(${shift.x + offsetX} ${shift.y + offsetY})`}>
          <ellipse cx={width * 0.51} cy={height * 0.44} rx={width * 0.56} ry={height * 0.45} fill="url(#neon-nebula)" />
          <path className="neon-galaxy-ribbon" d={`M-90 ${height * 0.3}C${width * 0.18} ${height * 0.08} ${width * 0.55} ${height * 0.2} ${width + 40} 25M-120 ${height * 0.78}C${width * 0.24} ${height * 0.57} ${width * 0.62} ${height * 0.72} ${width + 40} ${height * 0.49}`} />
          <g className="neon-stars">
            {stars.map((star, index) => (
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
        </g>
      )))}
    </>
  );
}

export function Scout({ enemy }) {
  return (
    <g className="neon-enemy neon-scout" transform={`translate(${enemy.x} ${enemy.y}) rotate(${enemy.angle}) scale(.55)`}>
      <path d="M0-19 9-7 22 5 7 7 0 18-7 7-22 5-9-7Z" />
      <path d="M0-12 5-3 0 7-5-3Z" className="neon-enemy-core" />
      <path d="M-18 4-29 9M18 4l11 5" className="neon-enemy-wing" />
      <circle cy="-3" r="2.5" className="neon-enemy-eye" />
    </g>
  );
}

export function Grunt({ enemy }) {
  return (
    <g className="neon-enemy neon-grunt" transform={`translate(${enemy.x} ${enemy.y}) rotate(${enemy.angle}) scale(.55)`}>
      <path d="M0-23 13-13 21 8 10 17 0 12-10 17-21 8-13-13Z" />
      <path d="M-7-10h14l4 12H-11Z" className="neon-enemy-core" />
      <path d="M-16-2-28 10M16-2l12 10M-7 16l-6 10M7 16l6 10" className="neon-enemy-wing" />
      <circle cy="-4" r="3" className="neon-enemy-eye" />
    </g>
  );
}

export function Defender({ enemy }) {
  return (
    <g className="neon-enemy neon-defender" transform={`translate(${enemy.x} ${enemy.y}) rotate(${enemy.angle}) scale(.62)`}>
      <path d="M0-25 20-16 24 2 15 19 0 25-15 19-24 2-20-16Z" />
      <path d="M0-16 12-10 15 2 8 12 0 16-8 12-15 2-12-10Z" className="neon-defender-shield" />
      <path d="M-24-4h-8m64 0h8M-10 20l-4 8m24-8 4 8" className="neon-enemy-wing" />
      <circle r="4" className="neon-enemy-eye" />
    </g>
  );
}

export function Missile({ projectile }) {
  const rotation = projectile.angle * (180 / Math.PI) + 90;
  return (
    <g className="neon-missile" transform={`translate(${projectile.x} ${projectile.y}) rotate(${rotation}) scale(.72)`}>
      <path d="M0-15C4-10 5-1 3 7L0 12-3 7C-5-1-4-10 0-15Z" className="neon-missile-body" />
      <path d="M-3 6-7 12 0 10 7 12 3 6Z" className="neon-missile-fin" />
      <path d="M-3 11Q0 22 3 11 0 15-3 11Z" className="neon-missile-flame" />
    </g>
  );
}

export function DroneShot({ projectile }) {
  return <circle className="neon-drone-shot" cx={projectile.x} cy={projectile.y} r="4" />;
}

export function LightningStrike({ effect }) {
  return (
    <g className="neon-lightning-strike" opacity={effect.life / 0.2}>
      {effect.segments.map((path, index) => <path key={index} d={path} />)}
    </g>
  );
}

export function OrbitingSaw({ position }) {
  return (
    <g className="neon-orbit-saw" transform={`translate(${position.x} ${position.y}) rotate(${position.angle * (180 / Math.PI)})`}>
      <path d="M0-17 5-6 15-11 9-2 18 4 7 6 9 17 0 9-9 17-7 6-18 4-9-2-15-11-5-6Z" />
      <circle r="3.5" />
    </g>
  );
}

export function PlaneSprite({ position, rotation }) {
  return (
    <g className="neon-plane" transform={`translate(${position.x} ${position.y}) rotate(${rotation})`}>
      <circle r="34" className="neon-plane-aura" />
      <path d="M0-20 18 15 0 8-18 15Z" className="neon-plane-body" />
      <path d="M0-11 5 6 0 3-5 6Z" className="neon-plane-cockpit" />
      <path d="M-13 10h26" className="neon-plane-wing" />
    </g>
  );
}

export function DroneSprite({ position, rotation }) {
  return (
    <g className="neon-drone" transform={`translate(${position.x} ${position.y}) rotate(${rotation})`}>
      <circle r="15" />
      <path d="M0-11 7 8 0 5-7 8Z" />
      <path d="M-14 0h-6M14 0h6" />
    </g>
  );
}

export function Joystick({ position }) {
  return (
    <g className="neon-joystick" transform={`translate(${position.x} ${position.y})`}>
      <circle r="48" className="neon-joystick-base" />
      <circle r="35" className="neon-joystick-ring" />
      <circle cx={position.knobX} cy={position.knobY} r="16" className="neon-joystick-knob" />
      <path d="m0-26 4 8h-8ZM26 0l-8 4v-8ZM0 26l-4-8h8ZM-26 0l8-4v8Z" className="neon-joystick-arrows" />
      <text y="72" textAnchor="middle">BURING</text>
    </g>
  );
}

export function UpgradeIcon({ type }) {
  if (type === "rapid") {
    return <svg viewBox="0 0 40 40" aria-hidden="true"><path d="m23 3-14 19h10l-2 15 14-20H21Z" /></svg>;
  }

  if (type === "lightning") {
    return <svg viewBox="0 0 40 40" aria-hidden="true"><path d="m22 3-13 19h9l-1 15 15-22h-10Z" /></svg>;
  }

  if (type === "burst") {
    return <svg viewBox="0 0 40 40" aria-hidden="true"><path d="m9 5 4 11-5 9 9-5 11 5-5-10 5-9-10 5Z" /><path d="m30 24 2 5-4 7 7-3 4 2-2-6 3-4-6 1Z" /></svg>;
  }

  if (type === "orbitSaw") {
    return <svg viewBox="0 0 40 40" aria-hidden="true"><path d="m20 3 4 10 10-5-5 10 9 5-11 2 2 11-9-7-8 8 1-11-11-2 10-5-5-10 10 5Z" /><circle cx="20" cy="21" r="3" /></svg>;
  }

  return <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="8" /><path d="M12 20H4m32 0h-8M20 12V4m0 32v-8" /></svg>;
}
