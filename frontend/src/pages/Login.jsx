import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { getErrorMessage } from "../api/client";
import { Alert, Badge, Button, Field, Icon } from "../components/ui";

// Demo quick-login accounts. Only student and merchant are auto-filled:
// the Admin password is a private deployment credential and is intentionally
// never stored, defaulted, or pre-filled in the frontend. Admin is reached
// through the normal manual email/password form.
const DEMO_ACCOUNTS = {
  student: {
    label: "Siswa",
    email: "student@smartcanteen.com",
    password: "Demo123!",
  },
  merchant: {
    label: "Merchant",
    email: "merchant@smartcanteen.com",
    password: "Demo123!",
  },
};

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to={`/${user.role.toLowerCase()}`} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const nextSession = await login(email.trim(), password);
      navigate(`/${nextSession.role.toLowerCase()}`, { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(err, "Gagal masuk. Periksa email dan password.")
      );
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(key) {
    const account = DEMO_ACCOUNTS[key];
    setEmail(account.email);
    setPassword(account.password);
    setError("");
  }

  return (
    <div className="login-page">
      <aside className="login-aside">
        <div className="login-brand">
          <span className="brand-mark brand-mark-lg">🍜</span>
          <div>
            <strong>Smart Canteen</strong>
            <span>Kampus digital</span>
          </div>
        </div>

        <div className="login-aside-body">
          <Badge>Lebih cepat pesan di canteen</Badge>
          <h1>Pesan makanan, pantau status, dan selesaikan pembayaran dalam satu tempat.</h1>
          <p>
            Buat pesanan dari tenant pilihan, konfirmasi pembayaran QRIS
            simulasi, dan ikuti progres order secara real-time.
          </p>

          <ul className="login-features">
            <li>
              <Icon name="check" size={18} />
              Menu dan tenant terpilih
            </li>
            <li>
              <Icon name="check" size={18} />
              Keranjang sederhana dan total otomatis
            </li>
            <li>
              <Icon name="check" size={18} />
              Status order dari pesan sampai selesai
            </li>
          </ul>
        </div>

        <div className="login-aside-footer">
          <span>Demo untuk proyek akhir · Phase 7B</span>
          <span>Backend FastAPI + PostgreSQL</span>
        </div>
      </aside>

      <main className="login-main">
        <div className="login-card">
          <div className="login-card-header">
            <span className="login-kicker">Smart Canteen UI</span>
            <h1>Masuk ke akun Anda</h1>
            <p>
              Gunakan akun siswa, merchant, atau admin untuk mengakses
              dashboard sesuai peran.
            </p>
          </div>

          {error && (
            <Alert tone="error" title="Gagal masuk">
              {error}
            </Alert>
          )}

          <form className="form" onSubmit={handleSubmit}>
            <Field
              label="Email"
              htmlFor="email"
              error={undefined}
            >
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="nama@contoh.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </Field>

            <Field label="Password" htmlFor="password">
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Masukkan password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>

            <Button
              type="submit"
              className="btn-block"
              loading={loading}
              disabled={!email || !password}
            >
              {loading ? "Masuk..." : "Masuk"}
            </Button>
          </form>

          <div className="login-divider">
            <span>atau coba akun demo</span>
          </div>

          <div className="demo-accounts">
            {Object.entries(DEMO_ACCOUNTS).map(([key, account]) => (
              <button
                key={key}
                type="button"
                className="demo-account"
                onClick={() => fillDemo(key)}
              >
                <span className="demo-account-label">{account.label}</span>
                <span className="demo-account-email">{account.email}</span>
              </button>
            ))}
          </div>

          <p className="demo-password">
            Password demo akun siswa &amp; merchant: <code>Demo123!</code>
          </p>

          <p className="login-switch">
            Belum punya akun? <Link to="/register">Daftar sebagai siswa</Link>
          </p>
        </div>
      </main>
    </div>
  );
}