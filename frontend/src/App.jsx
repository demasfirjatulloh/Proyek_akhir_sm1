import { Link, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import { AuthProvider } from "./auth/AuthContext";
import { DashboardLayout } from "./components/Layout";
import { RequireAnyAuth, RequireRole } from "./components/ProtectedRoute";
import { AdminDashboard } from "./pages/admin/AdminDashboard";
import { Login } from "./pages/Login";
import { MerchantDashboard } from "./pages/merchant/MerchantDashboard";
import { Register } from "./pages/Register";
import { StudentOrders } from "./pages/student/StudentOrders";
import { StudentOrdering } from "./pages/student/StudentOrdering";

function HomeRedirect() {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={`/${user.role.toLowerCase()}`} replace />;
}

function NotFound() {
  return (
    <div className="full-screen">
      <div className="not-found">
        <span className="not-found-code">404</span>
        <h1>Halaman tidak ditemukan</h1>
        <p>Konten yang Anda cari mungkin telah dipindahkan atau tidak ada.</p>
        <Link className="btn btn-primary" to="/">
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route element={<RequireAnyAuth />}>
          <Route element={<DashboardLayout />}>
            <Route
              path="/student"
              element={
                <RequireRole roles={["STUDENT"]}>
                  <StudentOrdering />
                </RequireRole>
              }
            />
            <Route
              path="/student/orders"
              element={
                <RequireRole roles={["STUDENT"]}>
                  <StudentOrders />
                </RequireRole>
              }
            />
            <Route
              path="/merchant"
              element={
                <RequireRole roles={["MERCHANT"]}>
                  <MerchantDashboard />
                </RequireRole>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireRole roles={["ADMIN"]}>
                  <AdminDashboard />
                </RequireRole>
              }
            />
          </Route>
        </Route>

        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  );
}