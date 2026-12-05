import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Alert, Badge, Button, Field, Icon } from "../components/ui";

export function Register() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to="/student" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await api.post("/v1/auth/register", {
        name: name.trim(),
        email: email.trim(),
        password,
      });

      await login(email.trim(), password);
      navigate("/student", { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Gagal mendaftar. Cek email dan password, lalu coba lagi."
        )
      );
    } finally {
      setLoading(false);
    }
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
          <Badge>Daftar sebagai siswa</Badge>
          <h1>Buat akun dan mulai pesan hari ini.</h1>
          <p>
            Pendaftaran dibuat otomatis dengan role Siswa. Setelah akun
            terbentuk, Anda bisa memilih tenant, melihat menu, dan membuat
            keranjang.
          </p>

          <ul className="login-features">
            <li>
              <Icon name="check" size={18} />
              Tanpa kebutuhan konfigurasi tambahan
            </li>
            <li>
              <Icon name="check" size={18} />
              Langsung masuk ke halaman buat pesanan
            </li>
            <li>
              <Icon name="check" size={18} />
              Data akun disimpan di backend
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
            <span className="login-kicker">Daftar</span>
            <h1>Buat akun siswa</h1>
            <p>
              Isi nama, email, dan password. Akun yang dibuat otomatis memiliki
              role Siswa.
            </p>
          </div>

          {error && (
            <Alert tone="error" title="Gagal mendaftar">
              {error}
            </Alert>
          )}

          <form className="form" onSubmit={handleSubmit}>
            <Field label="Nama lengkap" htmlFor="name">
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Nama Anda"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                required
              />
            </Field>

            <Field label="Email" htmlFor="email">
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

            <Field
              label="Password"
              htmlFor="password"
              hint="Minimal 8 karakter, maksimal 72 karakter."
            >
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                maxLength={72}
                required
              />
            </Field>

            <Button
              type="submit"
              className="btn-block"
              loading={loading}
              disabled={!name || !email || !password}
            >
              {loading ? "Mendaftar..." : "Daftar sebagai Siswa"}
            </Button>
          </form>

          <p className="login-switch">
            Sudah punya akun? <Link to="/login">Masuk di sini</Link>
          </p>
        </div>
      </main>
    </div>
  );
}