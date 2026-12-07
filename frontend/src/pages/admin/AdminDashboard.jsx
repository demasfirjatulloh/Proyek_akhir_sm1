import { useCallback, useEffect, useMemo, useState } from "react";
import api, { getErrorMessage } from "../../api/client";
import { CategoryModal } from "./CategoryModal";
import { TenantModal } from "./TenantModal";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  FullScreenSpinner,
  Icon,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
} from "../../components/ui";
import { formatDateTime, formatRupiah } from "../../utils/format";

const CATEGORY_MOBILE_QUERY = "(max-width: 900px)";

function getIsMobile() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(CATEGORY_MOBILE_QUERY).matches
  );
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(getIsMobile);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mql = window.matchMedia(CATEGORY_MOBILE_QUERY);
    const update = () => setIsMobile(mql.matches);
    update();

    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", update);
      return () => mql.removeEventListener("change", update);
    }

    mql.addListener(update);
    return () => mql.removeListener(update);
  }, []);

  return isMobile;
}

export function AdminDashboard() {
  const isMobile = useIsMobile();
  const [tenants, setTenants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [tab, setTab] = useState("tenants");
  const [tenantModal, setTenantModal] = useState(null);
  const [categoryModal, setCategoryModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [tenantsResponse, categoriesResponse, ordersResponse] =
        await Promise.all([
          api.get("/v1/tenants/"),
          api.get("/v1/categories/"),
          api.get("/v1/orders/"),
        ]);

      setTenants(tenantsResponse.data);
      setCategories(categoriesResponse.data);
      setOrders(ordersResponse.data);
    } catch (err) {
      setError(getErrorMessage(err, "Gagal memuat data admin."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const counts = useMemo(
    () => ({
      tenants: tenants.length,
      categories: categories.length,
      orders: orders.length,
      active: orders.filter(
        (order) => !["COMPLETED", "CANCELLED"].includes(order.status)
      ).length,
    }),
    [tenants, categories, orders]
  );

  const recentOrders = useMemo(
    () => [...orders].sort((a, b) => b.id - a.id).slice(0, 5),
    [orders]
  );

  function handleSaved() {
    setSuccessMessage("Data berhasil disimpan.");
    loadAll();
  }

  async function handleDeleteCategory() {
    if (!deleteTarget) return;

    setDeleteLoading(true);
    setActionError("");

    try {
      await api.delete(`/v1/categories/${deleteTarget.id}/`);
      setSuccessMessage(`Kategori ${deleteTarget.name} berhasil dihapus.`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setActionError(
        getErrorMessage(
          err,
          "Gagal menghapus kategori. Pastikan kategori tidak memiliki menu."
        )
      );
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="Dashboard Admin"
        subtitle="Kelola tenant dan kategori menu. Data order dibaca untuk monitoring."
        actions={
          <Button variant="secondary" onClick={loadAll}>
            <Icon name="refresh" size={17} />
            Perbarui
          </Button>
        }
      />

      {successMessage && (
        <Alert
          tone="success"
          title="Update berhasil"
          onClose={() => setSuccessMessage("")}
        >
          {successMessage}
        </Alert>
      )}

      {actionError && (
        <Alert
          tone="error"
          title="Tidak dapat menyimpan perubahan"
          onClose={() => setActionError("")}
        >
          {actionError}
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Tidak dapat memuat data admin"
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="panel">
          <FullScreenSpinner label="Memuat data admin..." />
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <StatCard
              label="Tenant"
              value={counts.tenants}
              hint="Canteen aktif/nonaktif"
              icon="building"
              tone="slate"
            />
            <StatCard
              label="Kategori"
              value={counts.categories}
              hint="Kategori menu"
              icon="tag"
              tone="blue"
            />
            <StatCard
              label="Total order"
              value={counts.orders}
              hint="Semua order sistem"
              icon="receipt"
              tone="purple"
            />
            <StatCard
              label="Order aktif"
              value={counts.active}
              hint="Belum selesai/dibatalkan"
              icon="clock"
              tone="amber"
            />
          </div>

          <div className="admin-toolbar">
            <div className="tabs" role="tablist">
              <button
                type="button"
                className={tab === "tenants" ? "active" : ""}
                onClick={() => setTab("tenants")}
                role="tab"
                aria-selected={tab === "tenants"}
              >
                Tenant ({counts.tenants})
              </button>
              <button
                type="button"
                className={tab === "categories" ? "active" : ""}
                onClick={() => setTab("categories")}
                role="tab"
                aria-selected={tab === "categories"}
              >
                Kategori ({counts.categories})
              </button>
            </div>
          </div>

          {tab === "tenants" ? (
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Tenant</h2>
                  <p>Tambah atau ubah canteen dan status aktivitasnya.</p>
                </div>
                <Button
                  size="sm"
                  onClick={() => setTenantModal({ mode: "create" })}
                >
                  <Icon name="plus" size={16} />
                  Tambah Tenant
                </Button>
              </div>

              {tenants.length === 0 ? (
                <EmptyState
                  icon={<Icon name="building" size={42} />}
                  title="Belum ada tenant"
                >
                  Tambahkan tenant pertama untuk memulai.
                </EmptyState>
              ) : (
                <div className="tenants-grid">
                  {tenants.map((tenant) => (
                    <article className="tenant-card admin-tenant" key={tenant.id}>
                      <div className="tenant-card-top">
                        <span className="tenant-icon">
                          <Icon name="building" size={22} />
                        </span>
                        <Badge tone={tenant.is_active ? "green" : "slate"}>
                          {tenant.is_active ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>
                      <h3>{tenant.name}</h3>
                      <p>{tenant.description || "Tanpa deskripsi"}</p>
                      <div className="tenant-meta">
                        <span>ID #{tenant.id}</span>
                        <span>Owner #{tenant.owner_id ?? "-"}</span>
                      </div>
                      <div className="order-footer">
                        <span className="action-note">
                          {tenant.is_active
                            ? "Dapat dipesan siswa"
                            : "Ditambahkan, tetapi tidak dapat dipesan"}
                        </span>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setTenantModal({ mode: "edit", tenant })
                          }
                        >
                          Edit
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Kategori</h2>
                  <p>Kelola kategori menu yang tersedia di backend.</p>
                </div>
                <Button
                  size="sm"
                  onClick={() => setCategoryModal({ mode: "create" })}
                >
                  <Icon name="plus" size={16} />
                  Tambah Kategori
                </Button>
              </div>

              {categories.length === 0 ? (
                <EmptyState
                  icon={<Icon name="tag" size={42} />}
                  title="Belum ada kategori"
                >
                  Tambahkan kategori sebelum menambahkan menu.
                </EmptyState>
              ) : isMobile ? (
                <ul
                  className="category-cards"
                  aria-label="Daftar kategori menu yang tersedia di backend."
                >
                  {categories.map((category) => (
                    <li
                      className="category-card"
                      aria-label={`Kategori ${category.name}`}
                      key={category.id}
                    >
                      <div className="category-card-top">
                        <span className="category-card-id">#{category.id}</span>
                        <Badge tone="slate">Kategori</Badge>
                      </div>
                      <h3>{category.name}</h3>
                      <div className="action-row category-card-actions">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setCategoryModal({
                              mode: "edit",
                              category,
                            })
                          }
                          aria-label={`Edit kategori ${category.name}`}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setDeleteTarget(category)}
                          loading={
                            deleteLoading &&
                            deleteTarget?.id === category.id
                          }
                          disabled={
                            deleteLoading &&
                            deleteTarget?.id === category.id
                          }
                          aria-label={`Hapus kategori ${category.name}`}
                        >
                          Hapus
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <caption className="sr-only">
                      Daftar kategori menu yang tersedia di backend.
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">ID</th>
                        <th scope="col">Nama</th>
                        <th scope="col" className="table-action">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map((category) => (
                        <tr key={category.id}>
                          <td>#{category.id}</td>
                          <td>{category.name}</td>
                          <td className="table-action">
                            <div className="action-row">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  setCategoryModal({
                                    mode: "edit",
                                    category,
                                  })
                                }
                                aria-label={`Edit kategori ${category.name}`}
                              >
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setDeleteTarget(category)}
                                loading={deleteLoading && deleteTarget?.id === category.id}
                                disabled={
                                  deleteLoading &&
                                  deleteTarget?.id === category.id
                                }
                                aria-label={`Hapus kategori ${category.name}`}
                              >
                                Hapus
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <section className="panel recent-orders">
            <div className="section-heading">
              <div>
                <h2>Aktifitas order terbaru</h2>
                <p>Tiga lima order terakhir untuk monitoring singkat.</p>
              </div>
              <Badge tone="slate">{orders.length} total</Badge>
            </div>

            {recentOrders.length === 0 ? (
              <EmptyState
                icon={<Icon name="receipt" size={42} />}
                title="Belum ada order"
              >
                Order dari siswa akan muncul di sini.
              </EmptyState>
            ) : (
              <div className="order-list">
                {recentOrders.map((order) => (
                  <article className="order-card compact" key={order.id}>
                    <div className="order-head">
                      <div>
                        <div className="order-id">{order.order_number}</div>
                        <div className="order-meta">
                          <span>{order.tenant_name}</span>
                          <span>{formatDateTime(order.created_at)}</span>
                        </div>
                      </div>
                      <div className="order-badges">
                        <StatusBadge status={order.status} />
                        <Badge tone="slate">
                          {formatRupiah(order.total_amount)}
                        </Badge>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <TenantModal
        open={Boolean(tenantModal)}
        mode={tenantModal?.mode || "create"}
        tenant={tenantModal?.tenant}
        onClose={() => setTenantModal(null)}
        onSaved={handleSaved}
      />

      <CategoryModal
        open={Boolean(categoryModal)}
        mode={categoryModal?.mode || "create"}
        category={categoryModal?.category}
        onClose={() => setCategoryModal(null)}
        onSaved={handleSaved}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleteLoading) setDeleteTarget(null);
        }}
        title="Hapus kategori?"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteLoading}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteCategory}
              loading={deleteLoading}
            >
              Hapus Kategori
            </Button>
          </>
        }
      >
        {deleteTarget && (
          <p>
            Kategori <strong>{deleteTarget.name}</strong> akan dihapus. Jika
            kategori masih memiliki menu, backend akan menolak penghapusan.
          </p>
        )}
      </Modal>
    </div>
  );
}