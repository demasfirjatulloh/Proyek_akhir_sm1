import fs from "node:fs/promises";
import path from "node:path";
import { artifactsDir, safeName } from "./paths.js";

const TENANTS = [
  {
    id: 1,
    name: "Kantin Nusantara",
    description: "Bubur, sayur, dan ayam bakar",
    is_active: true,
    owner_email: "merchant@smartcanteen.com",
  },
  {
    id: 2,
    name: "Rasa Lima",
    description: "Mie, ayam, dan minuman segar",
    is_active: true,
    owner_email: "merchant@smartcanteen.com",
  },
  {
    id: 3,
    name: "Kopi Magis",
    description: "Minuman dan camilan",
    is_active: true,
    owner_email: "other@smartcanteen.test",
  },
];

const CATEGORIES = [
  { id: 1, name: "Makanan" },
  { id: 2, name: "Minuman" },
  { id: 3, name: "Camilan" },
];

const MENU_BY_TENANT = {
  1: [
    { id: 11, name: "Nasi Bakar Ayam", price: "25000.00", category_id: 1 },
    { id: 12, name: "Teriyaki Chicken", price: "30000.00", category_id: 1 },
    { id: 13, name: "Es Teh Manis", price: "5000.00", category_id: 2 },
    { id: 14, name: "Gorengan Pangan", price: "3000.00", category_id: 3 },
    { id: 15, name: "Kopi Susu", price: "12000.00", category_id: 2 },
  ],
  2: [
    { id: 21, name: "Mie Ayam", price: "20000.00", category_id: 1 },
    { id: 22, name: "Air Mineral", price: "4000.00", category_id: 2 },
  ],
  3: [
    { id: 31, name: "Croissant", price: "15000.00", category_id: 3 },
    { id: 32, name: "Jus Jeruk", price: "10000.00", category_id: 2 },
  ],
};

function line(menuItemId, quantity, name, price, id) {
  return {
    id,
    menu_item_id: menuItemId,
    menu_item_name: name,
    price: Number(price).toFixed(2),
    quantity,
  };
}

function makeOrder({
  id,
  number,
  tenantId,
  status,
  paymentMethod,
  paymentStatus,
  items,
  createdAt,
  orderType = "INSTANT",
  customerEmail = "student@smartcanteen.com",
}) {
  const tenant = TENANTS.find((tenant) => tenant.id === tenantId);
  const total = items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  return {
    id,
    order_number: number,
    tenant_id: tenantId,
    tenant_name: tenant.name,
    customer_email: customerEmail,
    order_type: orderType,
    status,
    total_amount: total.toFixed(2),
    created_at: createdAt,
    payment: {
      id: 5000 + id,
      method: paymentMethod,
      status: paymentStatus,
      amount: total.toFixed(2),
    },
    items,
  };
}

const ORDERS = [
  makeOrder({
    id: 101,
    number: "ORD-101",
    tenantId: 1,
    status: "PENDING_PAYMENT",
    paymentMethod: "CASH",
    paymentStatus: "PENDING",
    items: [line(11, 1, "Nasi Bakar Ayam", "25000.00", 1001), line(13, 1, "Es Teh Manis", "5000.00", 1002)],
    createdAt: "2026-12-07T07:10:00+07:00",
  }),
  makeOrder({
    id: 102,
    number: "ORD-102",
    tenantId: 2,
    status: "PAID",
    paymentMethod: "QRIS",
    paymentStatus: "SUCCESS",
    items: [line(21, 1, "Mie Ayam", "20000.00", 1003), line(22, 1, "Air Mineral", "4000.00", 1004)],
    createdAt: "2026-12-07T07:25:00+07:00",
  }),
  makeOrder({
    id: 103,
    number: "ORD-103",
    tenantId: 1,
    status: "ACCEPTED",
    paymentMethod: "QRIS",
    paymentStatus: "SUCCESS",
    items: [line(12, 1, "Teriyaki Chicken", "30000.00", 1005)],
    createdAt: "2026-12-07T07:40:00+07:00",
  }),
  makeOrder({
    id: 104,
    number: "ORD-104",
    tenantId: 3,
    status: "PREPARING",
    paymentMethod: "CASH",
    paymentStatus: "SUCCESS",
    items: [line(31, 1, "Croissant", "15000.00", 1006), line(32, 1, "Jus Jeruk", "10000.00", 1007)],
    createdAt: "2026-12-07T07:55:00+07:00",
  }),
  makeOrder({
    id: 105,
    number: "ORD-105",
    tenantId: 2,
    status: "READY",
    paymentMethod: "QRIS",
    paymentStatus: "SUCCESS",
    items: [line(21, 2, "Mie Ayam", "20000.00", 1008)],
    createdAt: "2026-12-07T08:05:00+07:00",
  }),
  makeOrder({
    id: 106,
    number: "ORD-106",
    tenantId: 1,
    status: "COMPLETED",
    paymentMethod: "CASH",
    paymentStatus: "SUCCESS",
    items: [line(11, 1, "Nasi Bakar Ayam", "25000.00", 1009), line(14, 2, "Gorengan Pangan", "3000.00", 1010)],
    createdAt: "2026-12-07T08:20:00+07:00",
  }),
  makeOrder({
    id: 107,
    number: "ORD-107",
    tenantId: 3,
    status: "CANCELLED",
    paymentMethod: "QRIS",
    paymentStatus: "FAILED",
    items: [line(32, 1, "Jus Jeruk", "10000.00", 1011)],
    createdAt: "2026-12-07T08:35:00+07:00",
  }),
  makeOrder({
    id: 108,
    number: "ORD-108",
    tenantId: 2,
    status: "PENDING_PAYMENT",
    paymentMethod: "CASH",
    paymentStatus: "PENDING",
    items: [line(22, 2, "Air Mineral", "4000.00", 1012)],
    createdAt: "2026-12-07T08:45:00+07:00",
  }),
  makeOrder({
    id: 109,
    number: "ORD-109",
    tenantId: 2,
    status: "PAID",
    paymentMethod: "QRIS",
    paymentStatus: "SUCCESS",
    items: [line(21, 2, "Mie Ayam", "20000.00", 1013), line(22, 1, "Air Mineral", "4000.00", 1014)],
    createdAt: "2026-12-07T08:55:00+07:00",
  }),
  makeOrder({
    id: 110,
    number: "ORD-110",
    tenantId: 3,
    status: "PENDING_PAYMENT",
    paymentMethod: "QRIS",
    paymentStatus: "PENDING",
    items: [line(31, 1, "Croissant", "15000.00", 1015)],
    createdAt: "2026-12-07T09:05:00+07:00",
  }),
  makeOrder({
    id: 111,
    number: "ORD-111",
    tenantId: 1,
    status: "PENDING_PAYMENT",
    paymentMethod: "QRIS",
    paymentStatus: "PENDING",
    items: [line(15, 1, "Kopi Susu", "12000.00", 1016)],
    createdAt: "2026-12-07T09:15:00+07:00",
  }),
  makeOrder({
    id: 112,
    number: "ORD-112",
    tenantId: 1,
    status: "PREPARING",
    paymentMethod: "QRIS",
    paymentStatus: "SUCCESS",
    items: [line(14, 3, "Gorengan Pangan", "3000.00", 1017)],
    createdAt: "2026-12-07T09:25:00+07:00",
  }),
  makeOrder({
    id: 113,
    number: "ORD-113",
    tenantId: 1,
    status: "CANCELLED",
    paymentMethod: "CASH",
    paymentStatus: "FAILED",
    items: [line(13, 2, "Es Teh Manis", "5000.00", 1018)],
    createdAt: "2026-12-07T09:35:00+07:00",
  }),
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function b64url(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function makeToken(role, email) {
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    sub: email,
    role,
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  return `${b64url(header)}.${b64url(payload)}.mock-signature`;
}

function decodeToken(token) {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
  } catch {
    return null;
  }
}

// TEST ONLY — akun dan password mock di bawah ini hanya untuk mock API
// di dalam browser. Tidak ada di backend produksi dan jangan dipakai
// sebagai kredensial nyata.
const ACCOUNTS = {
  // TEST ONLY — siswa.
  "student@smartcanteen.com": { role: "STUDENT", password: "Demo123!" },
  // TEST ONLY — merchant.
  "merchant@smartcanteen.com": { role: "MERCHANT", password: "Demo123!" },
  // TEST ONLY — admin.
  "admin@smartcanteen.test": { role: "ADMIN", password: "MockAdmin123!" },
  // TEST ONLY — siswa tanpa riwayat pesanan.
  "empty@smartcanteen.test": { role: "STUDENT", password: "Demo123!" },
};

export class MockApi {
  constructor(page) {
    this.page = page;
    this.tenants = clone(TENANTS);
    this.categories = clone(CATEGORIES);
    this.orders = clone(ORDERS);
    this.nextOrderId = 201;
    this.nextTenantId = 201;
    this.nextCategoryId = 201;
    this.requests = [];
    this.startedAt = new Date().toISOString();
  }

  async install() {
    await this.page.route("**/api/v1/**", (route) => this.handle(route));
  }

  async handle(route) {
    const request = route.request();
    const started = Date.now();
    const url = new URL(request.url());
    const method = request.method();
    const pathname = url.pathname;
    let body = null;

    if (method !== "GET" && method !== "HEAD") {
      const raw = request.postData();
      if (raw) {
        try {
          body = JSON.parse(raw);
        } catch {
          body = raw;
        }
      }
    }

    const auth = this.authenticate(request);
    let result;

    try {
      result = this.route(method, pathname, body, auth, url.searchParams);
    } catch (error) {
      result = { status: 500, data: { detail: error.message } };
    }

    const { status, data, unhandled = false } = result;
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(data),
    });

    this.requests.push({
      index: this.requests.length,
      method,
      path: pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      status,
      durationMs: Date.now() - started,
      role: auth?.role || null,
      email: auth?.email || null,
      requestBody: this.redact(body),
      responseBody: data,
      unhandled,
    });
  }

  authenticate(request) {
    const header = request.headers()["authorization"] || "";
    const match = /^Bearer\s+(.+)$/i.exec(header);
    if (!match) return null;

    const claims = decodeToken(match[1]);
    if (!claims) return null;

    return { ...claims, email: claims.sub };
  }

  route(method, pathname, body, auth, searchParams) {
    const segments = pathname.split("/").filter(Boolean);
    const rest = segments.slice(2);

    if (method === "POST" && rest[0] === "auth" && rest[1] === "login") {
      return this.login(body);
    }

    if (rest[0] === "tenants") {
      if (method === "GET" && rest.length === 3 && rest[2] === "menu") {
        const tenant = this.tenants.find((item) => item.id === Number(rest[1]));
        if (!tenant) return this.notFound();
        return { status: 200, data: clone(MENU_BY_TENANT[tenant.id] || []) };
      }

      if (method === "GET" && rest.length === 1) {
        return { status: 200, data: clone(this.tenants) };
      }

      if (method === "POST" && rest.length === 1) {
        const denied = this.requireRole(auth, ["ADMIN"]);
        if (denied) return denied;

        const name = String(body?.name || "").trim();
        if (!name) {
          return { status: 400, data: { detail: "Nama tenant wajib diisi." } };
        }

        const tenant = {
          id: this.nextTenantId++,
          name,
          description: body?.description ? String(body.description).trim() || null : null,
          is_active: body?.is_active !== false,
          owner_email: auth.email,
        };
        this.tenants.push(tenant);
        return { status: 201, data: tenant };
      }

      if (method === "PATCH" && rest.length === 2) {
        const denied = this.requireRole(auth, ["ADMIN"]);
        if (denied) return denied;

        const tenant = this.tenants.find((item) => item.id === Number(rest[1]));
        if (!tenant) return this.notFound();

        if ([1, 2, 3].includes(tenant.id)) {
          return {
            status: 403,
            data: { detail: "Tenant protected tidak dapat diubah." },
          };
        }

        const updated = {
          ...tenant,
          name: body?.name !== undefined ? String(body.name).trim() : tenant.name,
          description:
            body?.description !== undefined
              ? body.description
                ? String(body.description).trim()
                : null
              : tenant.description,
          is_active:
            body?.is_active !== undefined
              ? Boolean(body.is_active)
              : tenant.is_active,
        };
        this.tenants = this.tenants.map((item) =>
          item.id === tenant.id ? updated : item
        );
        return { status: 200, data: updated };
      }
    }

    if (rest[0] === "categories") {
      if (method === "GET" && rest.length === 1) {
        return { status: 200, data: clone(this.categories) };
      }

      if (method === "POST" && rest.length === 1) {
        const denied = this.requireRole(auth, ["ADMIN"]);
        if (denied) return denied;

        const name = String(body?.name || "").trim();
        if (!name) {
          return { status: 400, data: { detail: "Nama kategori wajib diisi." } };
        }

        const category = { id: this.nextCategoryId++, name };
        this.categories.push(category);
        return { status: 201, data: category };
      }

      if (method === "PATCH" && rest.length === 2) {
        const denied = this.requireRole(auth, ["ADMIN"]);
        if (denied) return denied;

        const category = this.categories.find(
          (item) => item.id === Number(rest[1])
        );
        if (!category) return this.notFound();

        if ([1, 2, 3].includes(category.id)) {
          return {
            status: 403,
            data: { detail: "Kategori protected tidak dapat diubah." },
          };
        }

        const updated = {
          ...category,
          name: body?.name !== undefined ? String(body.name).trim() : category.name,
        };
        this.categories = this.categories.map((item) =>
          item.id === category.id ? updated : item
        );
        return { status: 200, data: updated };
      }

      if (method === "DELETE" && rest.length === 2) {
        const denied = this.requireRole(auth, ["ADMIN"]);
        if (denied) return denied;

        const category = this.categories.find(
          (item) => item.id === Number(rest[1])
        );
        if (!category) return this.notFound();

        if ([1, 2, 3].includes(category.id)) {
          return {
            status: 403,
            data: { detail: "Kategori protected tidak dapat dihapus." },
          };
        }

        this.categories = this.categories.filter(
          (item) => item.id !== category.id
        );
        return { status: 200, data: {} };
      }
    }

    if (rest[0] === "checkout") {
      if (method === "POST" && rest.length === 1) {
        return this.checkout(body, auth);
      }
      return this.notFound();
    }

    if (rest[0] === "orders") {
      if (method === "GET" && rest.length === 1) {
        const denied = this.requireRole(auth, [
          "STUDENT",
          "MERCHANT",
          "ADMIN",
        ]);
        if (denied) return denied;
        return { status: 200, data: this.ordersFor(auth, searchParams) };
      }

      if (method === "GET" && rest.length === 2) {
        const denied = this.requireRole(auth, [
          "STUDENT",
          "MERCHANT",
          "ADMIN",
        ]);
        if (denied) return denied;

        const order = this.findOrder(rest[1]);
        if (!order) return this.notFound();
        if (!this.canAccessOrder(auth, order)) return this.forbidden();
        return { status: 200, data: clone(order) };
      }

      if (method === "POST" && rest.length === 3 && rest[2] === "cancel") {
        const denied = this.requireRole(auth, [
          "STUDENT",
          "MERCHANT",
          "ADMIN",
        ]);
        if (denied) return denied;

        const order = this.findOrder(rest[1]);
        if (!order) return this.notFound();
        if (!this.canAccessOrder(auth, order)) return this.forbidden();

        return this.updateOrder(rest[1], (current) => {
          const confirm = body?.confirm === true;
          if (confirm) {
            if (!["PAID", "ACCEPTED", "PREPARING"].includes(current.status)) {
              return null;
            }
            return { ...current, status: "CANCELLED" };
          }
          if (current.status !== "PENDING_PAYMENT") return null;
          return {
            ...current,
            status: "CANCELLED",
            payment: { ...current.payment, status: "FAILED" },
          };
        });
      }

      if (
        method === "POST" &&
        rest.length === 5 &&
        rest[2] === "payments" &&
        rest[4] === "confirm"
      ) {
        const denied = this.requireRole(auth, [
          "STUDENT",
          "MERCHANT",
          "ADMIN",
        ]);
        if (denied) return denied;

        const order = this.findOrder(rest[1]);
        if (!order) return this.notFound();
        if (!this.canAccessOrder(auth, order)) return this.forbidden();

        if (rest[3] === "qris") {
          if (
            order.status !== "PENDING_PAYMENT" ||
            order.payment.method !== "QRIS"
          ) {
            return this.conflict("Order QRIS belum siap dikonfirmasi.");
          }
          return this.updateOrder(rest[1], () => ({
            ...order,
            status: "PAID",
            payment: { ...order.payment, status: "SUCCESS" },
          }));
        }

        if (rest[3] === "cash") {
          if (
            order.status !== "PENDING_PAYMENT" ||
            order.payment.method !== "CASH"
          ) {
            return this.conflict("Order tunai belum siap dikonfirmasi.");
          }
          return this.updateOrder(rest[1], () => ({
            ...order,
            status: "PAID",
            payment: { ...order.payment, status: "SUCCESS" },
          }));
        }
      }

      if (method === "POST" && rest.length === 3) {
        const denied = this.requireRole(auth, [
          "STUDENT",
          "MERCHANT",
          "ADMIN",
        ]);
        if (denied) return denied;

        const order = this.findOrder(rest[1]);
        if (!order) return this.notFound();
        if (!this.canAccessOrder(auth, order)) return this.forbidden();

        const actions = {
          accept: (current) =>
            current.status === "PAID"
              ? { ...current, status: "ACCEPTED" }
              : null,
          preparing: (current) =>
            current.status === "ACCEPTED"
              ? { ...current, status: "PREPARING" }
              : null,
          ready: (current) =>
            current.status === "PREPARING"
              ? { ...current, status: "READY" }
              : null,
          complete: (current) =>
            current.status === "READY"
              ? { ...current, status: "COMPLETED" }
              : null,
        };

        const mutate = actions[rest[2]];
        if (!mutate) return this.notFound();

        return this.updateOrder(rest[1], mutate);
      }
    }

    return this.notFound();
  }

  login(body) {
    const email = String(body?.email || "").trim().toLowerCase();
    const account = ACCOUNTS[email];
    if (!account || account.password !== body?.password) {
      return { status: 401, data: { detail: "Email atau password salah." } };
    }

    return {
      status: 200,
      data: {
        access_token: makeToken(account.role, email),
        token_type: "bearer",
        expires_in: 3600,
      },
    };
  }

  checkout(body, auth) {
    const denied = this.requireRole(auth, ["STUDENT"]);
    if (denied) return denied;

    const tenant = this.tenants.find(
      (item) => item.id === Number(body?.tenant_id)
    );
    if (!tenant) return this.notFound();
    if (!tenant.is_active) {
      return { status: 400, data: { detail: "Tenant tidak aktif." } };
    }

    const cartItems = Array.isArray(body?.cart_items) ? body.cart_items : [];
    if (cartItems.length === 0) {
      return { status: 400, data: { detail: "Keranjang masih kosong." } };
    }

    const menu = MENU_BY_TENANT[tenant.id] || [];
    const items = [];
    let total = 0;

    for (const entry of cartItems) {
      const menuItem = menu.find(
        (item) => item.id === Number(entry.menu_item_id)
      );
      if (!menuItem) {
        return {
          status: 400,
          data: { detail: `Menu ${entry.menu_item_id} tidak ditemukan.` },
        };
      }

      const quantity = Number(entry.quantity);
      if (!Number.isInteger(quantity) || quantity <= 0) {
        return { status: 400, data: { detail: "Jumlah tidak valid." } };
      }

      const lineTotal = Number(menuItem.price) * quantity;
      total += lineTotal;
      items.push({
        id: 90000 + this.nextOrderId * 10 + items.length,
        menu_item_id: menuItem.id,
        menu_item_name: menuItem.name,
        price: Number(menuItem.price).toFixed(2),
        quantity,
      });
    }

    const order = {
      id: this.nextOrderId++,
      order_number: `ORD-${this.nextOrderId - 1}`,
      tenant_id: tenant.id,
      tenant_name: tenant.name,
      customer_email: auth.email,
      order_type: body?.order_type || "INSTANT",
      status: "PENDING_PAYMENT",
      total_amount: total.toFixed(2),
      created_at: new Date().toISOString(),
      payment: {
        id: 80000 + this.nextOrderId,
        method: body?.payment_method || "QRIS",
        status: "PENDING",
        amount: total.toFixed(2),
      },
      items,
      scheduled_pickup_at:
        body?.order_type === "PRE_ORDER" ? body.scheduled_pickup_at : null,
    };

    this.orders.push(order);
    return { status: 201, data: order };
  }

  ordersFor(auth, searchParams) {
    let orders = this.orders.filter((order) => {
      if (auth.role === "STUDENT") {
        return order.customer_email === auth.email;
      }
      if (auth.role === "MERCHANT") {
        const tenant = this.tenants.find(
          (item) => item.id === order.tenant_id
        );
        return tenant?.owner_email === auth.email;
      }
      return true;
    });

    const status = searchParams.get("status");
    if (status) {
      orders = orders.filter((order) => order.status === status);
    }

    const tenantId = searchParams.get("tenant_id");
    if (tenantId) {
      orders = orders.filter(
        (order) => Number(order.tenant_id) === Number(tenantId)
      );
    }

    return orders.sort((a, b) => a.id - b.id);
  }

  findOrder(id) {
    return this.orders.find((order) => order.id === Number(id));
  }

  canAccessOrder(auth, order) {
    if (auth.role === "ADMIN") return true;
    if (auth.role === "STUDENT") {
      return order.customer_email === auth.email;
    }
    const tenant = this.tenants.find(
      (item) => item.id === order.tenant_id
    );
    return tenant?.owner_email === auth.email;
  }

  updateOrder(id, mutate) {
    const index = this.orders.findIndex((order) => order.id === Number(id));
    if (index === -1) return this.notFound();

    const next = mutate(clone(this.orders[index]));
    if (!next) return this.conflict("Status order tidak valid untuk aksi ini.");

    this.orders[index] = next;
    return { status: 200, data: next };
  }

  requireRole(auth, roles) {
    if (!auth) {
      return { status: 401, data: { detail: "Autentikasi diperlukan." } };
    }
    if (!roles.includes(auth.role)) {
      return { status: 403, data: { detail: "Akses ditolak." } };
    }
    return null;
  }

  notFound() {
    return { status: 404, data: { detail: "Not found" }, unhandled: true };
  }

  forbidden() {
    return { status: 403, data: { detail: "Akses ditolak." } };
  }

  conflict(message) {
    return { status: 409, data: { detail: message } };
  }

  redact(value) {
    if (Array.isArray(value)) return value.map((item) => this.redact(item));
    if (value && typeof value === "object") {
      const output = {};
      for (const [key, item] of Object.entries(value)) {
        output[key] = /password/i.test(key) ? "[REDACTED]" : this.redact(item);
      }
      return output;
    }
    return value;
  }

  async saveArtifacts(testInfo) {
    const directory = path.join(artifactsDir, "request-logs");
    await fs.mkdir(directory, { recursive: true });

    const byStatus = this.requests.reduce((acc, request) => {
      acc[request.status] = (acc[request.status] || 0) + 1;
      return acc;
    }, {});

    const payload = {
      testId: testInfo.testId,
      title: testInfo.title,
      project: testInfo.project.name,
      startedAt: this.startedAt,
      savedAt: new Date().toISOString(),
      summary: {
        total: this.requests.length,
        byStatus,
        unhandled: this.requests.filter((request) => request.unhandled).length,
        clientErrors: this.requests.filter((request) => request.status >= 400).length,
      },
      requests: this.requests,
    };

    const filename = `${safeName(`${testInfo.project.name}__${testInfo.testId}`)}.json`;
    await fs.writeFile(
      path.join(directory, filename),
      JSON.stringify(payload, null, 2)
    );
  }
}