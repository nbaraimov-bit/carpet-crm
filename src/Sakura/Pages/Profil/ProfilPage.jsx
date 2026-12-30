import { useState } from "react";
import "./ProfilPage.css";

const MOCK_EARNINGS = {
  today: "185 000",
  yesterday: "160 500",
  change: "+15.2%",
};

const MOCK_GOAL = {
  current: 185000,
  target: 200000,
};

const roleLabels = {
  worker: "Xodim",
  operator: "Operator",
  driver: "Haydovchi",
  washer: "Yuvuvchi",
  tayyorlovchi: "Qadoqlovchi",
  admin: "Admin",
  ega: "Ega",
};

export default function ProfilPage({ currentWorker, onChangePassword, onLogout }) {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const name = currentWorker?.name?.trim() || "Xodim";
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const role = roleLabels[currentWorker?.role] || currentWorker?.role || "Xodim";
  const goalPercent = Math.min(100, Math.round((MOCK_GOAL.current / MOCK_GOAL.target) * 100));

  const savePassword = async (event) => {
    event.preventDefault();
    setMessage("");
    if (newPassword.length < 8) return setMessage("Yangi parol kamida 8 ta belgidan iborat bo‘lsin.");
    if (newPassword !== confirmPassword) return setMessage("Yangi parollar mos kelmadi.");
    if (!onChangePassword) return setMessage("Parolni xavfsiz almashtirish hozircha sozlanmagan.");
    setBusy(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordOpen(false);
      setMessage("Parol yangilandi.");
    } catch (error) {
      setMessage(error?.message || "Parolni yangilab bo‘lmadi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="profile-page">
      <header className="profile-topbar">
        <div className="profile-topbar-title"><span aria-hidden="true">‹</span> Profil</div>
        <button className="profile-settings-button" type="button" aria-label="Parol sozlamalari" onClick={() => { setMessage(""); setPasswordOpen(true); }}>⚙</button>
      </header>

      <section className="profile-hero" aria-label="Profil rasmi namunasi">
        <div className="profile-hero-petals" aria-hidden="true">✿ ✧ ✿</div>
        <div className="profile-avatar" aria-label="Profil rasmi namunasi">{initials || "S"}</div>
        <button className="profile-camera-button" type="button" aria-label="Profil rasmi (namuna)" title="Rasm yuklash keyin qo‘shiladi">📷</button>
      </section>

      <section className="profile-identity">
        <div className="profile-name-line"><h1>{name}</h1></div>
        <p className="profile-role">◉ {role}</p>
        <p className="profile-active"><span /> Faol</p>
        <blockquote>“Ish, o‘yin va rivojlanish — mening asosiy maqsadim.”</blockquote>
        <div className="profile-phone-row"><span>Telefon</span><strong>{currentWorker?.phone || "—"}</strong></div>
        <button className="profile-logout-button" type="button" onClick={onLogout}>Chiqish</button>
      </section>

      <section className="profile-sample-card profile-earnings-card">
        <div className="profile-card-icon" aria-hidden="true">🪙</div>
        <div className="profile-card-main">
          <div className="profile-card-heading">Bugungi ish haqi <span className="profile-growth">{MOCK_EARNINGS.change} ↑</span></div>
          <strong className="profile-earnings-value">{MOCK_EARNINGS.today} so‘m</strong>
          <p>Kechagi: {MOCK_EARNINGS.yesterday} so‘m</p>
        </div>
        <span className="profile-sample-tag">Namuna</span>
      </section>

      <section className="profile-sample-card profile-goal-card">
        <div className="profile-goal-heading"><span className="profile-card-icon" aria-hidden="true">🎯</span><div><div className="profile-card-heading">Bugungi maqsad</div><strong>200 000 so‘m ishlab topish</strong></div><span className="profile-goal-check">✓</span></div>
        <div className="profile-goal-numbers">185 000 / 200 000 so‘m <span>Namuna</span></div>
        <div className="profile-progress-track"><div style={{ width: `${goalPercent}%` }} /></div>
        <div className="profile-progress-label">{goalPercent}%</div>
      </section>

      {message && !passwordOpen && <p className="profile-inline-message" role="status">{message}</p>}

      {passwordOpen && (
        <div className="profile-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPasswordOpen(false); }}>
          <form className="profile-modal" onSubmit={savePassword}>
            <button type="button" className="profile-modal-close" onClick={() => setPasswordOpen(false)} aria-label="Yopish">×</button>
            <h2>Parolni o‘zgartirish</h2>
            <label>Joriy parol<input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" /></label>
            <label>Yangi parol<input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" /></label>
            <label>Yangi parolni takrorlang<input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" /></label>
            {message && <p className="profile-form-message" role="alert">{message}</p>}
            <button className="profile-primary-button" type="submit" disabled={busy}>{busy ? "Saqlanmoqda…" : "Parolni yangilash"}</button>
          </form>
        </div>
      )}
    </main>
  );
}
