# mrktelx REST API Documentation

Dokumentasi lengkap REST API untuk mrktelx — marketing commission & deals tracker.

---

## Base URL

```
http://localhost:8080           # lokal (dev)
https://<production-domain>     # production (belum di-deploy)
```

Semua endpoint berada di bawah `/api/`.

---

## Authentication

Autentikasi menggunakan **cookie-based session**. Login via `POST /api/auth/login`, server akan set httpOnly cookie `sb-access-token` yang otomatis dikirim di setiap request berikutnya.

Tidak ada API key — semua akses lewat session cookie.

### Auth Flow

```
1. POST /api/auth/login  { email, password }
   <- Set-Cookie: sb-access-token=<jwt>; HttpOnly
   <- Set-Cookie: sb-refresh-token=<token>; HttpOnly
   <- Set-Cookie: mrktelx-role=<role>

2. GET /api/deals
   -> Cookie: sb-access-token=<jwt>  (otomatis oleh browser)
   <- 200 { success: true, deals: [...] }

3. POST /api/auth/logout
   <- Cookies dihapus
```

### Roles

| Role | Deskripsi |
|---|---|
| `admin` | Full CRUD semua data, approve/reject deals, manage user roles |
| `marketer` | CRUD deals/corrections milik sendiri, tidak bisa approve/reject |

Role disimpan di `public.project_members` dengan `project = 'marketing'`.

### Error Auth

| HTTP | Body | Penyebab |
|---|---|---|
| 401 | `{"error":"Unauthorized"}` | Belum login / cookie expired |
| 403 | `{"error":"Forbidden"}` | Role tidak cukup (marketer akses endpoint admin) |

---

## Response Format

Semua response menggunakan format konsisten:

**Success:**
```json
{ "success": true, "deals": [...] }
```

**Error:**
```json
{ "error": "Pesan error" }
```

**Validation Error (Zod):**
```json
{
  "error": "Invalid request body",
  "issues": [
    { "code": "too_small", "path": ["name"], "message": "String must contain at least 1 character(s)" }
  ]
}
```

---

## Endpoint List

### 1. POST /api/auth/signup — Register User Baru

```
POST /api/auth/signup
Content-Type: application/json
```

**Request Body:**

```json
{
  "email": "user@example.com",
  "password": "min6chars"
}
```

| Field | Type | Required | Validasi |
|---|---|---|---|
| `email` | string | Ya | Format email valid |
| `password` | string | Ya | Min 6 karakter |

**Response 200:**

```json
{
  "success": true,
  "user": { "id": "uuid", "email": "user@example.com" },
  "needsEmailConfirm": false
}
```

| Field | Keterangan |
|---|---|
| `user` | `null` jika signup gagal tapi tidak error |
| `needsEmailConfirm` | `true` jika server memerlukan konfirmasi email sebelum login |

---

### 2. POST /api/auth/login — Login

```
POST /api/auth/login
Content-Type: application/json
```

**Request Body:**

```json
{
  "email": "admin@elux.space",
  "password": "password123"
}
```

| Field | Type | Required | Validasi |
|---|---|---|---|
| `email` | string | Ya | Format email valid |
| `password` | string | Ya | Min 1 karakter |

**Response 200:**

```json
{
  "success": true,
  "user": { "id": "a607a7e3-aa3c-4cfd-93ed-1d428caaff84", "email": "admin@elux.space" },
  "role": "admin"
}
```

**Side effects:**
- Set 3 cookie: `sb-access-token` (httpOnly), `sb-refresh-token` (httpOnly), `mrktelx-role`
- Auto-insert ke `public.project_members` dengan `project='marketing'`, `role='marketer'` jika user belum ada (first login). User yang sudah punya role tetap dipertahankan.

**Error 401:**

```json
{ "error": "Invalid login credentials" }
```

---

### 3. POST /api/auth/logout — Logout

```
POST /api/auth/logout
```

Tidak perlu request body.

**Response 200:**

```json
{ "success": true }
```

**Side effects:** Semua auth cookie dihapus.

---

### 4. GET /api/auth/me — Current Session

```
GET /api/auth/me
```

**Response 200 (logged in):**

```json
{
  "success": true,
  "user": { "id": "uuid", "email": "admin@elux.space" },
  "role": "admin"
}
```

**Response 200 (not logged in):**

```json
{
  "success": true,
  "user": null,
  "role": null
}
```

Endpoint ini **tidak pernah return error** — selalu 200. Digunakan oleh frontend untuk cek status session.

---

### 5. GET /api/deals — List Deals

```
GET /api/deals
Cookie: sb-access-token=<jwt>
```

**Auth:** Session required

**Response 200:**

```json
{
  "success": true,
  "deals": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "name": "Vintage - Ben",
      "date_deal": "2025-12-01",
      "date_payment": "2025-12-01",
      "estimate_date_done": "2026-01-30",
      "amount_paid": 140,
      "platform_fee": 0,
      "net_revenue": 140,
      "retainer_month": 1,
      "is_retainer": false,
      "status": "approved",
      "admin_notes": null,
      "reviewed_at": null,
      "reviewed_by": null,
      "created_at": "2026-01-19T13:58:26.842628+00:00",
      "updated_at": "2026-02-11T01:54:36.491458+00:00",
      "marketer_email": "dewi@elux.space"
    }
  ]
}
```

| Role | Behavior |
|---|---|
| `admin` | Melihat semua deals dari semua marketer |
| `marketer` | Hanya melihat deals milik sendiri |

Diurutkan berdasarkan `date_payment` descending.

---

### 6. POST /api/deals — Buat Deal Baru

```
POST /api/deals
Cookie: sb-access-token=<jwt>
Content-Type: application/json
```

**Auth:** Session required

**Request Body:**

```json
{
  "name": "Project Name",
  "date_deal": "2026-04-01",
  "date_payment": "2026-04-15",
  "estimate_date_done": "2026-05-15",
  "amount_paid": 500,
  "platform_fee": 50,
  "retainer_month": 1,
  "is_retainer": false,
  "user_id": "uuid-optional"
}
```

| Field | Type | Required | Default | Validasi |
|---|---|---|---|---|
| `name` | string | Ya | - | Min 1 karakter |
| `date_deal` | string | Ya | - | Format date |
| `date_payment` | string | Ya | - | Format date |
| `estimate_date_done` | string | Ya | - | Format date |
| `amount_paid` | number | Tidak | `0` | >= 0 |
| `platform_fee` | number | Tidak | `0` | >= 0 |
| `retainer_month` | number | Tidak | `1` | 1-4 |
| `is_retainer` | boolean | Tidak | `false` | - |
| `user_id` | uuid | Tidak | session user | Admin only: assign ke marketer lain |

**Response 200:**

```json
{
  "success": true,
  "deal": { ...deal object... }
}
```

**Behavior by role:**

| Role | `user_id` param | `status` otomatis |
|---|---|---|
| `admin` | Boleh set ke marketer manapun | `approved` |
| `marketer` | Harus milik sendiri atau kosong | `pending` (perlu approval admin) |

**Error 403:**

```json
{ "error": "You can only create deals for yourself." }
```

---

### 7. PATCH /api/deals/:id — Update Deal

```
PATCH /api/deals/550e8400-e29b-41d4-a716-446655440000
Cookie: sb-access-token=<jwt>
Content-Type: application/json
```

**Auth:** Session required

**Request Body** (semua field optional):

```json
{
  "name": "Updated Name",
  "amount_paid": 600,
  "platform_fee": 60,
  "status": "approved",
  "admin_notes": "Catatan admin"
}
```

| Field | Validasi | Catatan |
|---|---|---|
| `name` | Min 1 karakter | - |
| `amount_paid` | >= 0 | - |
| `platform_fee` | >= 0 | - |
| `retainer_month` | 1-4 | - |
| `is_retainer` | boolean | - |
| `status` | `pending`, `approved`, `rejected` | Admin only |
| `admin_notes` | string atau null | - |

**Response 200:**

```json
{ "success": true, "deal": { ...updated deal... } }
```

| Role | Behavior |
|---|---|
| `admin` | Bisa update deal siapa pun, termasuk ubah status |
| `marketer` | Hanya bisa update deal sendiri, **tidak bisa ubah status** |

**Error 403:**

```json
{ "error": "Only admins can change status." }
```

---

### 8. DELETE /api/deals/:id — Hapus Deal

```
DELETE /api/deals/550e8400-e29b-41d4-a716-446655440000
Cookie: sb-access-token=<jwt>
```

**Auth:** Session required

**Response 200:**

```json
{ "success": true }
```

| Role | Behavior |
|---|---|
| `admin` | Bisa hapus deal siapa pun |
| `marketer` | Hanya bisa hapus deal sendiri |

---

### 9. GET /api/deals/pending — List Pending Deals

```
GET /api/deals/pending
Cookie: sb-access-token=<jwt>
```

**Auth:** Session required

**Response 200:**

```json
{
  "success": true,
  "deals": [ ...deals dengan status "pending"... ]
}
```

Sama seperti `GET /api/deals`, tapi hanya mengembalikan deals dengan `status = "pending"`. Diurutkan berdasarkan `created_at` descending.

---

### 10. POST /api/deals/:id/approve — Approve Deal

```
POST /api/deals/550e8400-e29b-41d4-a716-446655440000/approve
Cookie: sb-access-token=<jwt>
Content-Type: application/json
```

**Auth:** Admin only

**Request Body** (optional):

```json
{
  "admin_notes": "Approved with minor adjustment",
  "updates": {
    "amount_paid": 550,
    "platform_fee": 50
  }
}
```

| Field | Type | Required | Keterangan |
|---|---|---|---|
| `admin_notes` | string/null | Tidak | Catatan admin |
| `updates` | object | Tidak | Perubahan field deal sebelum approve |
| `updates.amount_paid` | number | Tidak | Koreksi jumlah |
| `updates.platform_fee` | number | Tidak | Koreksi fee |
| `updates.name` | string | Tidak | Koreksi nama |

**Response 200:**

```json
{
  "success": true,
  "deal": {
    "status": "approved",
    "reviewed_at": "2026-04-14T10:00:00Z",
    "reviewed_by": "admin-uuid",
    ...
  }
}
```

---

### 11. POST /api/deals/:id/reject — Reject Deal

```
POST /api/deals/550e8400-e29b-41d4-a716-446655440000/reject
Cookie: sb-access-token=<jwt>
Content-Type: application/json
```

**Auth:** Admin only

**Request Body:**

```json
{
  "admin_notes": "Budget tidak sesuai. Revisi dan submit ulang."
}
```

| Field | Type | Required |
|---|---|---|
| `admin_notes` | string | **Ya** (min 1 karakter) |

**Response 200:**

```json
{
  "success": true,
  "deal": {
    "status": "rejected",
    "admin_notes": "Budget tidak sesuai...",
    "reviewed_at": "2026-04-14T10:00:00Z",
    "reviewed_by": "admin-uuid",
    ...
  }
}
```

---

### 12. GET /api/corrections — List Corrections

```
GET /api/corrections
Cookie: sb-access-token=<jwt>
```

**Auth:** Session required

**Response 200:**

```json
{
  "success": true,
  "corrections": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "deal_id": "uuid-or-null",
      "deal_name": "Project Name",
      "amount": 100,
      "reason": "Clawback karena client cancel",
      "date": "2026-04-01",
      "created_at": "2026-04-01T10:00:00Z"
    }
  ]
}
```

| Role | Behavior |
|---|---|
| `admin` | Melihat semua corrections |
| `marketer` | Hanya melihat corrections sendiri |

---

### 13. POST /api/corrections — Buat Correction

```
POST /api/corrections
Cookie: sb-access-token=<jwt>
Content-Type: application/json
```

**Auth:** Session required

**Request Body:**

```json
{
  "deal_id": "uuid-optional",
  "deal_name": "Project Name",
  "amount": 100,
  "reason": "Clawback karena client cancel",
  "date": "2026-04-01"
}
```

| Field | Type | Required | Keterangan |
|---|---|---|---|
| `deal_id` | uuid/null | Tidak | FK ke deals, optional |
| `deal_name` | string | Ya | Min 1 karakter |
| `amount` | number | Ya | >= 0 |
| `reason` | string | Ya | Min 1 karakter |
| `date` | string | Tidak | Default: tanggal hari ini |

**Response 200:**

```json
{ "success": true, "correction": { ...correction object... } }
```

`user_id` otomatis diisi dari session.

---

### 14. DELETE /api/corrections/:id — Hapus Correction

```
DELETE /api/corrections/correction-uuid
Cookie: sb-access-token=<jwt>
```

**Auth:** Session required

**Response 200:**

```json
{ "success": true }
```

| Role | Behavior |
|---|---|
| `admin` | Bisa hapus correction siapa pun |
| `marketer` | Hanya bisa hapus correction sendiri |

---

### 15. GET /api/profiles — List Marketers

```
GET /api/profiles
Cookie: sb-access-token=<jwt>
```

**Auth:** Session required

**Response 200:**

```json
{
  "success": true,
  "profiles": [
    { "user_id": "uuid", "email": "dewi@elux.space" },
    { "user_id": "uuid", "email": "admin@elux.space" }
  ]
}
```

Mengembalikan semua user yang terdaftar di project `marketing` (dari `public.project_members` + `public.users_profile`). Diurutkan berdasarkan email ascending.

---

### 16. GET /api/user-roles — List User Roles (Admin)

```
GET /api/user-roles
Cookie: sb-access-token=<jwt>
```

**Auth:** Admin only

**Response 200:**

```json
{
  "success": true,
  "users": [
    {
      "id": "1",
      "user_id": "a607a7e3-aa3c-4cfd-93ed-1d428caaff84",
      "role": "admin",
      "created_at": "2026-01-17T06:53:45.154358+00:00",
      "email": "admin@elux.space"
    },
    {
      "id": "2",
      "user_id": "49f68953-3276-4037-a083-6c1241ea3aa9",
      "role": "marketer",
      "created_at": "2026-01-19T13:57:13.796701+00:00",
      "email": "dewi@elux.space"
    }
  ]
}
```

---

### 17. PATCH /api/user-roles/:userId — Update Role (Admin)

```
PATCH /api/user-roles/49f68953-3276-4037-a083-6c1241ea3aa9
Cookie: sb-access-token=<jwt>
Content-Type: application/json
```

**Auth:** Admin only

**Request Body:**

```json
{ "role": "admin" }
```

| Field | Type | Required | Valid Values |
|---|---|---|---|
| `role` | string | Ya | `admin`, `marketer` |

**Response 200:**

```json
{
  "success": true,
  "role": {
    "id": "2",
    "user_id": "49f68953-3276-4037-a083-6c1241ea3aa9",
    "role": "admin",
    "created_at": "2026-01-19T13:57:13.796701+00:00"
  }
}
```

---

### 18. GET /api/admin-status — Cek Admin Exists

```
GET /api/admin-status
```

**Auth:** Tidak perlu (public)

**Response 200:**

```json
{ "success": true, "hasAnyAdmin": true }
```

Digunakan oleh frontend untuk menentukan apakah perlu tampilkan "Become Admin" setup. Kalau `hasAnyAdmin = false`, user pertama yang login bisa promote diri sendiri jadi admin.

---

### 19. POST /api/admin-status/promote — Promote First Admin

```
POST /api/admin-status/promote
Cookie: sb-access-token=<jwt>
Content-Type: application/json
```

**Auth:** Session required (tapi bukan admin — ini untuk user pertama)

**Request Body:**

```json
{ "userId": "uuid-harus-sama-dengan-session" }
```

| Field | Type | Required | Validasi |
|---|---|---|---|
| `userId` | uuid | Ya | Harus match session user (tidak bisa promote orang lain) |

**Response 200 (berhasil):**

```json
{ "success": true, "promoted": true }
```

**Response 200 (admin sudah ada):**

```json
{ "success": true, "promoted": false }
```

**Error 403:**

```json
{ "error": "You can only promote yourself as the first admin." }
```

---

## Error Cases

| HTTP | Kondisi |
|---|---|
| 400 | Request body tidak valid / field wajib kosong |
| 401 | Session cookie tidak ada / expired |
| 403 | Role tidak cukup (marketer akses admin endpoint, atau promote orang lain) |
| 404 | Resource tidak ditemukan |
| 500 | Error internal server / database |

---

## Data Types

### Deal Object

```json
{
  "id": "uuid",
  "user_id": "uuid",
  "name": "string",
  "date_deal": "YYYY-MM-DD",
  "date_payment": "YYYY-MM-DD",
  "estimate_date_done": "YYYY-MM-DD",
  "amount_paid": 0.00,
  "platform_fee": 0.00,
  "net_revenue": 0.00,
  "retainer_month": 1,
  "is_retainer": false,
  "status": "pending | approved | rejected",
  "admin_notes": "string | null",
  "reviewed_at": "ISO-8601 | null",
  "reviewed_by": "uuid | null",
  "created_at": "ISO-8601",
  "updated_at": "ISO-8601",
  "marketer_email": "string (enriched, not in DB)"
}
```

| Field | Keterangan |
|---|---|
| `net_revenue` | Generated column: `amount_paid - platform_fee` |
| `retainer_month` | Range 1-4 |
| `status` | `pending` (marketer submit), `approved` (admin approve), `rejected` (admin reject) |
| `marketer_email` | Ditambahkan oleh server dari `public.users_profile`, bukan kolom database |

### Correction Object

```json
{
  "id": "uuid",
  "user_id": "uuid",
  "deal_id": "uuid | null",
  "deal_name": "string",
  "amount": 0.00,
  "reason": "string",
  "date": "YYYY-MM-DD",
  "created_at": "ISO-8601"
}
```

---

## Contoh Flow Lengkap (Happy Path)

```bash
BASE=http://127.0.0.1:8080

# 1. Login
curl -s -c cookies.txt -X POST "$BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@elux.space","password":"your-password"}' | jq .

# 2. Cek session
curl -s -b cookies.txt "$BASE/api/auth/me" | jq .

# 3. List semua deals
curl -s -b cookies.txt "$BASE/api/deals" | jq .

# 4. Buat deal baru (admin — otomatis approved)
DEAL_ID=$(curl -s -b cookies.txt -X POST "$BASE/api/deals" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "New Project",
    "date_deal": "2026-04-14",
    "date_payment": "2026-04-20",
    "estimate_date_done": "2026-05-20",
    "amount_paid": 1000,
    "platform_fee": 100
  }' | jq -r '.deal.id')
echo "Deal ID: $DEAL_ID"

# 5. Update deal
curl -s -b cookies.txt -X PATCH "$BASE/api/deals/$DEAL_ID" \
  -H "Content-Type: application/json" \
  -d '{"amount_paid": 1200}' | jq .

# 6. Buat correction
curl -s -b cookies.txt -X POST "$BASE/api/corrections" \
  -H "Content-Type: application/json" \
  -d '{
    "deal_name": "New Project",
    "amount": 50,
    "reason": "Client cancel sebagian scope"
  }' | jq .

# 7. List user roles (admin only)
curl -s -b cookies.txt "$BASE/api/user-roles" | jq .

# 8. Logout
curl -s -b cookies.txt -X POST "$BASE/api/auth/logout" | jq .
rm cookies.txt
```

---

## Tech Stack

| Layer | Teknologi |
|---|---|
| **Framework** | Next.js 16 (App Router) |
| **Database** | PostgreSQL via Supabase Self-Hosted |
| **Schema** | `marketing` (multi-schema, shared instance) |
| **Auth** | Supabase Auth + httpOnly cookie session |
| **Role Management** | `public.project_members` (shared table, `project = 'marketing'`) |
| **Validation** | Zod |
| **Client** | React + TanStack React Query |

---

*Dokumentasi ini menggambarkan state API per 14 April 2026.*
