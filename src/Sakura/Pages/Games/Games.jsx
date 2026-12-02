import "./Games.css";

const games = [
  {
    id: "block-puzzle",
    title: "Block Puzzle",
    description: "Bloklarni joylashtiring va doskani to‘ldiring.",
    artwork: "blocks",
    available: true,
    page: "blockPuzzle",
  },
  {
    id: "bubble-shooter",
    title: "Bubble Shooter",
    description: "Rangli pufaklarni moslab, nishonga oling.",
    artwork: "bubbles",
    available: true,
    page: "bubbleShooter",
  },
  {
    id: "neon-galaxy",
    title: "Neon Galaxy",
    description: "Neon samolyot bilan galaktikani kesib o‘ting.",
    artwork: "neon",
    available: true,
    page: "neonGalaxy",
  },
  {
    id: "sausage-dash",
    title: "Sausage Dash",
    description: "To‘siqlardan qochib, marraga yetib boring.",
    artwork: "sausage",
    available: false,
  },
];

function GameArtwork({ type }) {
  if (type === "bubbles") {
    return (
      <svg viewBox="0 0 180 140" aria-hidden="true" focusable="false">
        <circle className="game-art-bubble bubble-one" cx="52" cy="48" r="20" />
        <circle className="game-art-bubble bubble-two" cx="91" cy="36" r="21" />
        <circle className="game-art-bubble bubble-three" cx="130" cy="51" r="19" />
        <circle className="game-art-bubble bubble-four" cx="73" cy="82" r="19" />
        <circle className="game-art-bubble bubble-five" cx="111" cy="83" r="20" />
        <path className="game-art-launcher" d="M90 126 73 103a22 22 0 0 1 34 0L90 126Z" />
        <circle className="game-art-shot" cx="90" cy="105" r="9" />
      </svg>
    );
  }

  if (type === "sausage") {
    return <svg viewBox="0 0 180 140" aria-hidden="true"><path d="M33 93c-9-10-6-29 6-36l78-31c14-6 31 1 36 15s-2 30-16 35L59 108c-10 4-20-2-26-15Z" fill="#e98557" stroke="#ffd0a8" strokeWidth="4"/><path d="m43 80 101-39" stroke="#f7b17a" strokeWidth="4" strokeLinecap="round"/><path d="m28 39 15 11-9 15M145 99l13-13-3-16" fill="none" stroke="#d75c83" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  }

  if (type === "neon") {
    return (
      <svg viewBox="0 0 180 140" aria-hidden="true" focusable="false">
        <circle className="game-art-galaxy-orbit" cx="90" cy="70" r="51" />
        <circle className="game-art-galaxy-star star-a" cx="43" cy="37" r="3" />
        <circle className="game-art-galaxy-star star-b" cx="137" cy="35" r="2" />
        <circle className="game-art-galaxy-star star-c" cx="146" cy="101" r="3" />
        <path className="game-art-scout" d="m49 95 8-12 14-5 9 6-9 11-13 4Z" />
        <path className="game-art-plane" d="m90 28 16 51-16-8-16 8Z" />
        <path className="game-art-plane-core" d="m90 40 5 26-5-3-5 3Z" />
        <path className="game-art-flight-line" d="M90 83v35" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 180 140" aria-hidden="true" focusable="false">
      <rect className="game-art-block block-a" x="37" y="28" width="31" height="31" rx="8" />
      <rect className="game-art-block block-b" x="71" y="28" width="31" height="31" rx="8" />
      <rect className="game-art-block block-c" x="105" y="28" width="31" height="31" rx="8" />
      <rect className="game-art-block block-d" x="37" y="62" width="31" height="31" rx="8" />
      <rect className="game-art-block block-e" x="71" y="62" width="31" height="31" rx="8" />
      <rect className="game-art-block block-f" x="105" y="62" width="31" height="31" rx="8" />
      <rect className="game-art-block block-g" x="54" y="96" width="31" height="31" rx="8" />
      <rect className="game-art-block block-h" x="88" y="96" width="31" height="31" rx="8" />
    </svg>
  );
}

export default function Games({ setPage }) {
  return (
    <main className="mini-games-page" aria-labelledby="mini-games-title">
      <header className="mini-games-header">
        <span className="mini-games-eyebrow">SAKURA · DAM OLISH</span>
        <h1 id="mini-games-title">Mini o‘yinlar</h1>
        <p>Qisqa tanaffus qiling va sevimli o‘yiningizni tanlang.</p>
      </header>

      <section className="mini-games-list" aria-label="O‘yinlar ro‘yxati">
        {games.map((game, index) => (
          <button
            className={`mini-game-card mini-game-card--${game.artwork}`}
            key={game.id}
            type="button"
            disabled={!game.available}
            onClick={() => game.page && setPage(game.page)}
            aria-label={`${game.title} ${game.available ? "ekranini ochish" : "tez orada"}`}
          >
            <div className="mini-game-art">
              <span className="mini-game-number">0{index + 1}</span>
              <GameArtwork type={game.artwork} />
            </div>

            <div className="mini-game-info">
              <span className="mini-game-status">
                <i aria-hidden="true" />
                {game.available ? "Ekran tayyor" : "Tez orada"}
              </span>
              <h2>{game.title}</h2>
              <p>{game.description}</p>
              <span className="mini-game-button">
                {game.available ? "Ekranni ochish" : "Tez orada"}
              </span>
            </div>
          </button>
        ))}
      </section>
    </main>
  );
}
