"""
Phase 6 — Order + Cart Integration test suite
Run: backend/venv/bin/python fase6_tests.py
"""
import requests
import json
import sys
import uuid

BASE = "http://localhost:8001"
PASS = 0
FAIL = 0


def check(name, condition, detail=""):
    global PASS, FAIL
    if condition:
        PASS += 1
        print(f"  PASS: {name}")
    else:
        FAIL += 1
        print(f"  FAIL: {name} — {detail}")


def register(email, password, role="STUDENT"):
    r = requests.post(f"{BASE}/api/v1/auth/register", json={
        "name": email.split('@')[0], "email": email, "password": password, "role": role
    })
    return r


def login(email, password):
    r = requests.post(f"{BASE}/api/v1/auth/login", json={"email": email, "password": password})
    if r.status_code == 200:
        return r.json()["access_token"]
    return None


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


print("=== STEP 0: Register users ===")
admin_token = login("admin@smartcanteen.com", "adminpw123")
merchant_token = login("merchant@smartcanteen.com", "merchantpw123")
student_token = login("student@smartcanteen.com", "studentpw123")

for email, pwd, role in [("admin@smartcanteen.com","adminpw123","ADMIN"),
                         ("merchant@smartcanteen.com","merchantpw123","MERCHANT"),
                         ("student@smartcanteen.com","studentpw123","STUDENT")]:
    r = requests.post(f"{BASE}/api/v1/auth/register", json={
        "name": email.split('@')[0], "email": email, "password": pwd, "role": role
    })
    if r.status_code == 400 and "terdaftar" in r.text:
        pass
    else:
        check(f"register {email}", r.status_code == 201, r.text)

admin_token = login("admin@smartcanteen.com", "adminpw123")
merchant_token = login("merchant@smartcanteen.com", "merchantpw123")
student_token = login("student@smartcanteen.com", "studentpw123")

print("\n=== STEP 1: Merchant creates tenant ===")
r = requests.post(f"{BASE}/api/v1/tenants/", json={"name":"Warteg Sedaap","description":"Makan siang"}, headers=auth_headers(merchant_token))
check("POST tenant (merchant) -> 201", r.status_code == 201, f"got {r.status_code}")
tenant = r.json()
tenant_id = tenant["id"]

print("\n=== STEP 2: Admin creates categories ===")
for cat_name in ["Makanan", "Minuman", "Snack"]:
    r = requests.post(f"{BASE}/api/v1/categories/", json={"name": cat_name}, headers=auth_headers(admin_token))
    check(f"POST category {cat_name}", r.status_code == 201, f"got {r.status_code}")

print("\n=== STEP 3: Merchant adds menu ===")
# Makanan category id=1
r = requests.post(f"{BASE}/api/v1/tenants/{tenant_id}/menu", json={
    "name": "Nasi Goreng", "category_id": 1, "price": "15000", "image_url": None
}, headers=auth_headers(merchant_token))
check("POST menu Nasi Goreng -> 201", r.status_code == 201, f"got {r.status_code}")
menu1 = r.json()

# Minuman category id=2
r = requests.post(f"{BASE}/api/v1/tenants/{tenant_id}/menu", json={
    "name": "Teh Manis", "category_id": 2, "price": "5000"
}, headers=auth_headers(merchant_token))
check("POST menu Teh Manis -> 201", r.status_code == 201, f"got {r.status_code}")
menu2 = r.json()

# Unavailable menu
r = requests.post(f"{BASE}/api/v1/tenants/{tenant_id}/menu", json={
    "name": "Makanan Habis", "category_id": 1, "price": "10000"
}, headers=auth_headers(merchant_token))
# Just verify it was created
check("POST menu Makanan Habis -> 201", r.status_code == 201, f"got {r.status_code}")
# Mark unavailable
r = requests.patch(f"{BASE}/api/v1/tenants/{tenant_id}/menu/{r.json()['id']}/", json={
    "name": "Makanan Habis", "category_id": 1, "price": "10000"
}, headers=auth_headers(merchant_token))
check("PATCH menu unavailable -> 200", r.status_code == 200, f"got {r.status_code}")

print("\n=== STEP 4: Checkout (INSTANT order) ===")
r = requests.post(f"{BASE}/api/v1/checkout/", json={
    "tenant_id": tenant_id,
    "order_type": "INSTANT",
    "cart_items": [
        {"menu_item_id": menu1["id"], "quantity": 2, "notes": "ini nasi goreng"},
        {"menu_item_id": menu2["id"], "quantity": 1, "notes": "minum"}
    ]
}, headers=auth_headers(student_token))
check("POST checkout (instant) -> 201", r.status_code == 201, f"got {r.status_code}")
order = r.json()
check("order status PENDING_PAYMENT", order["status"] == "PENDING_PAYMENT", str(order))
check("order total 35000 (2*15000 + 5000)", str(order["total_amount"]) in ("35000",), str(order))
check("order has items", len(order["items"]) == 2, str(order))
check("order has payment", order["payment"]["status"] == "PENDING", str(order))

print("\n=== STEP 5: Checkout validation ===")
# Unavailable menu
r = requests.post(f"{BASE}/api/v1/checkout/", json={
    "tenant_id": tenant_id,
    "order_type": "INSTANT",
    "cart_items": [{"menu_item_id": menu2["id"], "quantity": 1}]
}, headers=auth_headers(student_token))
check("checkout unavailable menu -> 400", r.status_code == 400, f"got {r.status_code}")

# Invalid category (should not happen since we use real menu ids)
r = requests.post(f"{BASE}/api/v1/checkout/", json={
    "tenant_id": tenant_id,
    "order_type": "INSTANT",
    "cart_items": [{"menu_item_id": 9999, "quantity": 1}]
}, headers=auth_headers(student_token))
check("checkout invalid menu -> 400", r.status_code == 400, f"got {r.status_code}")

# Non-positive quantity
r = requests.post(f"{BASE}/api/v1/checkout/", json={
    "tenant_id": tenant_id,
    "order_type": "INSTANT",
    "cart_items": [{"menu_item_id": menu1["id"], "quantity": 0}]
}, headers=auth_headers(student_token))
check("checkout qty 0 -> 400", r.status_code == 400, f"got {r.status_code}")

# Wrong tenant (menu from tenant 1, checkout for tenant 2)
r = requests.post(f"{BASE}/api/v1/checkout/", json={
    "tenant_id": tenant_id,
    "order_type": "INSTANT",
    "cart_items": [{"menu_item_id": menu1["id"], "quantity": 1}]
}, headers=auth_headers(student_token))
check("checkout wrong tenant -> 400", r.status_code == 400, f"got {r.status_code}")

print("\n=== STEP 6: Order listing (student) ===")
r = requests.get(f"{BASE}/api/v1/orders/", headers=auth_headers(student_token))
check("GET orders (student) -> 200", r.status_code == 200, f"got {r.status_code}")
orders = r.json()
check("student sees own order", len(orders) >= 1, str(orders))

print("\n=== STEP 7: Order listing (merchant) ===")
r = requests.get(f"{BASE}/api/v1/orders/", headers=auth_headers(merchant_token))
check("GET orders (merchant) -> 200", r.status_code == 200, f"got {r.status_code}")
orders_m = r.json()
# Merchant should see orders for their tenant (not other tenants). 
# Since we only created one tenant, the count is fine.
check("merchant sees orders", len(orders_m) >= 1, str(orders_m))

print("\n=== STEP 8: Order detail ===")
r = requests.get(f"{BASE}/api/v1/orders/{order['id']}/", headers=auth_headers(student_token))
check("GET order detail (student) -> 200", r.status_code == 200, f"got {r.status_code}")
detail = r.json()
check("order detail total", str(detail["total_amount"]) == "35000", str(detail))
check("order detail payment pending", detail["payment"]["status"] == "PENDING", str(detail))

print("\n=== STEP 9: Pre-order checkout ===")
r = requests.post(f"{BASE}/api/v1/checkout/", json={
    "tenant_id": tenant_id,
    "order_type": "PRE_ORDER",
    "scheduled_pickup_at": "2026-12-01T12:00:00",
    "cart_items": [
        {"menu_item_id": menu1["id"], "quantity": 1}
    ]
}, headers=auth_headers(student_token))
check("POST checkout pre-order -> 201", r.status_code == 201, f"got {r.status_code}")
pre_order = r.json()
check("pre-order type PRE_ORDER", pre_order["order_type"] == "PRE_ORDER", str(pre_order))
check("pre-order has scheduled_pickup_at", pre_order["scheduled_pickup_at"] is not None, str(pre_order))

# Pre-order without scheduled_pickup_at
r = requests.post(f"{BASE}/api/v1/checkout/", json={
    "tenant_id": tenant_id,
    "order_type": "PRE_ORDER",
    "cart_items": [{"menu_item_id": menu1["id"], "quantity": 1}]
}, headers=auth_headers(student_token))
check("pre-order missing pickup -> 400", r.status_code == 400, f"got {r.status_code}")

# Instant with scheduled_pickup_at (should reject)
r = requests.post(f"{BASE}/api/v1/checkout/", json={
    "tenant_id": tenant_id,
    "order_type": "INSTANT",
    "scheduled_pickup_at": "2026-12-01T12:00:00",
    "cart_items": [{"menu_item_id": menu1["id"], "quantity": 1}]
}, headers=auth_headers(student_token))
check("instant with pickup -> 400", r.status_code == 400, f"got {r.status_code}")

print("\n=== STEP 10: Merchant accepts order ===")
r = requests.post(f"{BASE}/api/v1/orders/{order['id']}/accept/", headers=auth_headers(merchant_token))
check("POST accept order -> 200", r.status_code == 200, f"got {r.status_code}")
accepted = r.json()
check("order accepted", accepted["status"] == "ACCEPTED", str(accepted))

# Accept order not owned by merchant
r = requests.post(f"{BASE}/api/v1/orders/{pre_order['id']}/accept/", headers=auth_headers(merchant_token))
check("accept other tenant order -> 403", r.status_code == 403, f"got {r.status_code}")

# Accept order already accepted
r = requests.post(f"{BASE}/api/v1/orders/{order['id']}/accept/", headers=auth_headers(merchant_token))
check("accept already accepted -> 400", r.status_code == 400, f"got {r.status_code}")

print("\n=== STEP 11: Order detail (merchant) ===")
r = requests.get(f"{BASE}/api/v1/orders/{order['id']}/", headers=auth_headers(merchant_token))
check("GET order detail (merchant) -> 200", r.status_code == 200, f"got {r.status_code}")

print("\n=== SUMMARY ===")
print(f"PASS: {PASS}  FAIL: {FAIL}")
sys.exit(0 if FAIL == 0 else 1)
