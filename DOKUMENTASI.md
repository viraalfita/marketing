# Dokumentasi Lengkap — Elux Space (Marketing Performance Tracker)

> Aplikasi web untuk mengelola komisi sales, persetujuan deal, dan metrik pendapatan untuk tim marketing.

---

## Daftar Isi

1. [Ringkasan Proyek](#1-ringkasan-proyek)
2. [Tech Stack](#2-tech-stack)
3. [Struktur Folder](#3-struktur-folder)
4. [Routing & Halaman](#4-routing--halaman)
5. [Fitur-Fitur Aplikasi](#5-fitur-fitur-aplikasi)
6. [Skema Database](#6-skema-database)
7. [Autentikasi & Otorisasi](#7-autentikasi--otorisasi)
8. [Logika Bisnis Utama](#8-logika-bisnis-utama)
9. [State Management & Data Flow](#9-state-management--data-flow)
10. [Komponen UI](#10-komponen-ui)
11. [Referensi File Penting](#11-referensi-file-penting)

---

## 1. Ringkasan Proyek

**Elux Space** adalah aplikasi **Marketing Performance Tracker** berbasis web yang dirancang untuk:

- Mengelola komisi penjualan (sales commission) secara otomatis berdasarkan tier
- Mengatur alur persetujuan deal (deal approval workflow)
- Memantau metrik pendapatan marketer per bulan & per kuartal
- Melacak koreksi/clawback (pengurangan komisi)
- Memberikan peringatan jika pendapatan di bawah safety net

**Pengguna utama:**
- **Marketer** — menyubmit deal dan melihat performa komisi pribadi
- **Admin** — meninjau, menyetujui/menolak deal, mengelola user, dan melihat performa seluruh marketer

---

## 2. Tech Stack

### Frontend
| Kategori | Teknologi |
|----------|-----------|
| Framework | React 18.3.1 + TypeScript |
| Build Tool | Vite 5.4.19 |
| Routing | React Router DOM 6.30.1 |
| State Management | Zustand 5.0.10 |
| Data Fetching | TanStack React Query 5.83.0 |
| UI Library | shadcn/ui (Radix UI primitives) |
| Styling | Tailwind CSS 3.4.17 |
| Form | React Hook Form 7.61.1 + Zod 3.25.76 |
| Icons | Lucide React |
| Charts | Recharts 2.15.4 |
| Notifications | Sonner (toast) |
| Date Utils | date-fns 3.6.0 |

### Backend
- **Supabase** (PostgreSQL + Row Level Security + Auth)
- Tidak menggunakan Edge Functions (semua logika via RLS & RPC)

---

## 3. Struktur Folder

```
mrktelx/
├── src/
│   ├── components/         # Komponen React (UI & fitur)
│   │   ├── Dashboard.tsx
│   │   ├── DealForm.tsx
│   │   ├── DealsTable.tsx
│   │   ├── PendingApprovals.tsx
│   │   ├── CorrectionLog.tsx
│   │   ├── MonthlyCommissionSummary.tsx
│   │   ├── RevenueCharts.tsx
│   │   ├── QuarterlySummary.tsx
│   │   ├── SafetyNetAlert.tsx
│   │   ├── BulkDealImport.tsx
│   │   ├── UserManagement.tsx
│   │   ├── AuthForm.tsx
│   │   ├── FirstAdminSetup.tsx
│   │   ├── Header.tsx
│   │   ├── TierExplainer.tsx
│   │   ├── StatCard.tsx
│   │   └── ui/             # shadcn/ui components
│   │
│   ├── hooks/              # Custom React hooks
│   │   ├── useAuth.tsx
│   │   ├── useDeals.ts
│   │   └── useUserRole.ts
│   │
│   ├── pages/              # Halaman (route views)
│   │   ├── Index.tsx
│   │   └── NotFound.tsx
│   │
│   ├── integrations/supabase/
│   │   ├── client.ts       # Inisialisasi Supabase client
│   │   └── types.ts        # TypeScript types (auto-generated)
│   │
│   ├── lib/
│   │   ├── commission.ts   # Logika perhitungan komisi
│   │   └── utils.ts
│   │
│   ├── types/deal.ts       # Type definitions
│   ├── App.tsx             # Routing utama
│   └── main.tsx            # Entry point React
│
├── supabase/
│   ├── migrations/         # SQL migration files
│   └── config.toml
│
├── public/
│   └── sample-deals.csv    # Template CSV untuk bulk import
│
└── package.json
```

---

## 4. Routing & Halaman

Aplikasi ini adalah **SPA (Single Page Application)** dengan struktur route minimal:

| Route | Komponen | Tujuan |
|-------|----------|--------|
| `/` | [Index.tsx](src/pages/Index.tsx) | Entry point — menampilkan auth atau dashboard tergantung status login |
| `*` | [NotFound.tsx](src/pages/NotFound.tsx) | Halaman 404 |

### Alur Navigasi

1. **User belum login** → `AuthForm` (login/signup)
2. **User login pertama (belum ada admin)** → `FirstAdminSetup` modal muncul
3. **Marketer login** → `Dashboard` versi marketer (fitur terbatas)
4. **Admin login** → `Dashboard` versi admin (akses penuh)

---

## 5. Fitur-Fitur Aplikasi

### 5.1 Autentikasi & Manajemen User

**File:** [src/hooks/useAuth.tsx](src/hooks/useAuth.tsx), [src/components/AuthForm.tsx](src/components/AuthForm.tsx)

- **Sign-up & Sign-in** dengan email + password via Supabase Auth
- **Session persistence** — token disimpan di localStorage, auto-refresh
- **Role-based access control (RBAC)** dengan 2 role:
  - `admin` — akses penuh
  - `marketer` — akses terbatas (hanya data sendiri)

**Alur Sign-up:**
1. User mengisi email & password
2. Trigger `handle_new_user()` otomatis membuat profile + assign role `marketer`
3. Jika belum ada admin di sistem, modal `FirstAdminSetup` muncul
4. User pertama dapat mempromosikan diri menjadi admin via RPC `promote_to_first_admin()`

---

### 5.2 Manajemen Deal (Fitur Inti)

**File:** [src/components/DealForm.tsx](src/components/DealForm.tsx), [src/components/DealsTable.tsx](src/components/DealsTable.tsx), [src/hooks/useDeals.ts](src/hooks/useDeals.ts)

#### Submit Deal (Marketer)
1. Klik tombol **"Submit Deal"**
2. Isi form:
   - Nama klien/proyek
   - Tanggal deal (deal signed)
   - Tanggal pembayaran (payment received)
   - Tanggal estimasi selesai
   - Jumlah pembayaran kotor (gross amount)
   - Platform fee
   - Toggle retainer + pilih bulan retainer (jika applicable)
3. Submit → Deal dibuat dengan **status: `pending`** (menunggu persetujuan admin)

#### Tambah Deal (Admin)
- Admin bisa menambah deal langsung → otomatis berstatus **`approved`**
- Admin bisa menugaskan deal ke marketer manapun
- Admin bisa import banyak deal sekaligus via CSV

#### Status Deal
| Status | Deskripsi |
|--------|-----------|
| `pending` | Disubmit marketer, menunggu review admin |
| `approved` | Disetujui admin (dihitung dalam komisi) |
| `rejected` | Ditolak admin dengan alasan (tidak dihitung) |

#### Properti Deal
- `id`, `user_id` (marketer pemilik)
- `name` (nama proyek)
- `date_deal`, `date_payment`, `estimate_date_done`
- `amount_paid`, `platform_fee`
- `net_revenue` (auto-calculated: `amount_paid - platform_fee`)
- `is_retainer` (boolean), `retainer_month` (1, 2, 3, 4+)
- `status`, `admin_notes`, `reviewed_at`, `reviewed_by`

---

### 5.3 Workflow Persetujuan Deal

**File:** [src/components/PendingApprovals.tsx](src/components/PendingApprovals.tsx)

Tab **"Pending Approvals"** untuk admin menampilkan semua deal yang menunggu review.

**Tiga aksi per deal:**

1. **Approve** — Setujui langsung tanpa edit
2. **Revise & Approve** — Edit `amount_paid`, `platform_fee`, `is_retainer`, atau `retainer_month` sebelum approve, dengan opsi catatan admin
3. **Reject** — Tolak deal dengan alasan (wajib diisi)

**Fitur Revise** memungkinkan admin mengoreksi nominal yang salah sebelum approve, sangat berguna untuk submission yang kurang jelas.

---

### 5.4 Sistem Perhitungan Komisi

**File:** [src/lib/commission.ts](src/lib/commission.ts)

#### Struktur Tier (berdasarkan Net Revenue Bulanan)

| Tier | Range Net Revenue | Komisi |
|------|-------------------|--------|
| **Tier 1** | $0 – $1,500 | **0%** (safety net) |
| **Tier 2** | $1,501 – $3,000 | **8%** dari kelebihan di atas $1,500 |
| **Tier 3** | $3,001+ | **8%** untuk $1,500–$3,000 + **12%** untuk kelebihan di atas $3,000 |

**Contoh:**
- Net revenue $2,000 → Tier 2
- Tier 1: $1,500 × 0% = $0
- Tier 2: $500 × 8% = **$40 komisi**

#### Multiplier Retainer
| Bulan Retainer | Multiplier |
|----------------|-----------|
| Bulan 1 | 100% komisi |
| Bulan 2–3 | 50% komisi |
| Bulan 4+ | 0% komisi |

#### Fungsi Utama
- `calculateTieredCommission(netRevenue)` — return `{ commission, tier, breakdown }`
- `calculateRetainerMultiplier(month)` — return koefisien multiplier
- `checkSafetyNet(deals)` — cek jika 2 kuartal berturut-turut di bawah $1,500/bulan

---

### 5.5 Koreksi & Clawback

**File:** [src/components/CorrectionLog.tsx](src/components/CorrectionLog.tsx)

Fitur **admin-only** untuk mencatat penyesuaian komisi (contoh: refund proyek, isu kualitas).

**Properti Correction:**
- `user_id` (marketer terkait)
- `deal_id` (deal referensi)
- `amount` (jumlah clawback)
- `reason` (alasan koreksi)
- `date` (tanggal berlaku)

**Alur:**
1. Admin klik **"+ Add"** di Correction Log
2. Pilih deal yang akan dikoreksi
3. Isi amount, reason, date
4. Clawback otomatis dikurangkan dari total komisi marketer yang ditampilkan di dashboard

---

### 5.6 Bulk Import Deal (CSV)

**File:** [src/components/BulkDealImport.tsx](src/components/BulkDealImport.tsx)

Fitur admin untuk import banyak deal sekaligus dari file CSV.

**Format CSV yang didukung:**
```
name,date_deal,date_payment,estimate_date_done,amount_paid,platform_fee,is_retainer,retainer_month
```

**Fitur:**
- Support format Eropa: tanggal `DD/MM/YY` dan angka `1.234,56`
- Auto-detect delimiter (koma atau titik koma)
- **Preview table** sebelum import
- **Progress indicator** saat batch import
- Bisa assign semua deal ke marketer tertentu
- Sample CSV template tersedia di [public/sample-deals.csv](public/sample-deals.csv)

---

### 5.7 Laporan Bulanan & Kuartalan

#### Monthly Commission Summary
**File:** [src/components/MonthlyCommissionSummary.tsx](src/components/MonthlyCommissionSummary.tsx)

- **Marketer:** menampilkan net revenue bulanan, komisi, tier saat ini, progress ke tier berikutnya
- **Admin:** menampilkan breakdown komisi per marketer (sorted by revenue)

#### Quarterly Summary
**File:** [src/components/QuarterlySummary.tsx](src/components/QuarterlySummary.tsx)

Grid 4 card (Q1–Q4) menampilkan:
- Net revenue, komisi, jumlah deal
- Rata-rata revenue bulanan
- Indikator **"Below Safety Net"** jika rata-rata < $1,500/bulan

#### Revenue Charts
**File:** [src/components/RevenueCharts.tsx](src/components/RevenueCharts.tsx)

- **Bar chart** — revenue bulanan (gross, fees, net) untuk 6 bulan terakhir
- **Area chart** — trend revenue
- **Pie chart** — distribusi tier marketer untuk bulan terpilih

---

### 5.8 Safety Net Alert

**File:** [src/components/SafetyNetAlert.tsx](src/components/SafetyNetAlert.tsx)

Sistem peringatan berdasarkan net revenue bulanan:

| Level | Range | Warna | Pesan |
|-------|-------|-------|-------|
| **Safe Zone** | ≥ $3,000 | Hijau | "Keep up the great work" |
| **Warning** | $1,500 – $2,999 | Kuning | "Consider increasing marketing efforts" |
| **Critical** | < $1,500 | Merah | "Immediate action required" |

Alert ini muncul di bagian atas dashboard dan menampilkan status bulan saat ini.

---

### 5.9 User Management (Admin)

**File:** [src/components/UserManagement.tsx](src/components/UserManagement.tsx)

Fitur admin untuk:
- Melihat daftar semua user beserta role-nya
- Mengubah role user (Admin ↔ Marketer)
- Melihat tanggal join setiap user
- Update role secara real-time

---

## 6. Skema Database

### Tabel: `deals`
| Kolom | Tipe | Deskripsi |
|-------|------|-----------|
| `id` | UUID PK | Primary key |
| `user_id` | UUID FK | Marketer pemilik deal |
| `name` | TEXT | Nama proyek/klien |
| `date_deal` | DATE | Tanggal deal ditandatangani |
| `date_payment` | DATE | Tanggal pembayaran diterima |
| `estimate_date_done` | DATE | Estimasi tanggal selesai |
| `amount_paid` | NUMERIC | Jumlah kotor dibayar |
| `platform_fee` | NUMERIC | Fee platform yang dipotong |
| `net_revenue` | NUMERIC GENERATED | `amount_paid - platform_fee` |
| `is_retainer` | BOOLEAN | Apakah deal retainer? |
| `retainer_month` | INTEGER | Bulan ke- dalam retainer (1, 2, 3, 4+) |
| `status` | ENUM `deal_status` | `pending` / `approved` / `rejected` |
| `admin_notes` | TEXT | Catatan admin (nullable) |
| `reviewed_at` | TIMESTAMPTZ | Waktu review (nullable) |
| `reviewed_by` | UUID | Admin yang me-review (nullable) |
| `created_at` | TIMESTAMPTZ | |
| `updated_at` | TIMESTAMPTZ | Auto-update via trigger |

### Tabel: `corrections`
| Kolom | Tipe | Deskripsi |
|-------|------|-----------|
| `id` | UUID PK | |
| `user_id` | UUID FK | Marketer terkait |
| `deal_id` | UUID FK | Deal terkait (CASCADE delete) |
| `deal_name` | TEXT | Nama deal terkait |
| `amount` | NUMERIC | Jumlah clawback |
| `reason` | TEXT | Alasan koreksi |
| `date` | DATE | Tanggal berlaku |

### Tabel: `phantom_shares`
| Kolom | Tipe | Deskripsi |
|-------|------|-----------|
| `id` | UUID PK | |
| `user_id` | UUID UNIQUE | Marketer penerima |
| `start_date` | DATE | Tanggal vesting dimulai |

### Tabel: `user_roles`
| Kolom | Tipe | Deskripsi |
|-------|------|-----------|
| `id` | UUID PK | |
| `user_id` | UUID FK | |
| `role` | ENUM `app_role` | `admin` / `marketer` |

### Tabel: `profiles`
| Kolom | Tipe | Deskripsi |
|-------|------|-----------|
| `id` | UUID PK | |
| `user_id` | UUID UNIQUE FK | |
| `email` | TEXT | Sinkron dari auth.users |

### Enums
- `app_role` → `admin`, `marketer`
- `deal_status` → `pending`, `approved`, `rejected`

### Triggers & Functions
| Function | Tujuan |
|----------|--------|
| `update_updated_at_column()` | Auto-update timestamp `deals.updated_at` |
| `handle_new_user()` | Buat profile + role marketer saat signup |
| `has_role(_user_id, _role)` | Cek role user (security definer) |
| `get_user_role(_user_id)` | Dapatkan role user |
| `has_any_admin()` | Cek apakah ada admin di sistem |
| `promote_to_first_admin(_user_id)` | Promote ke admin (hanya jika belum ada admin) |

### Row Level Security (RLS)
- **Deals:** User hanya lihat deal sendiri; admin lihat semua
- **Corrections:** User lihat correction sendiri; admin lihat semua
- **Profiles:** User lihat profile sendiri; admin lihat semua
- **User Roles:** User lihat role sendiri; admin lihat semua

---

## 7. Autentikasi & Otorisasi

### Provider
**Supabase Auth** dengan email + password.

### Session Management
- Token disimpan di localStorage
- Auto-refresh saat token expired
- Persistent across page reloads

### Permission Matrix

| Aksi | Marketer | Admin |
|------|:--------:|:-----:|
| Lihat deal sendiri | ✅ | ✅ |
| Lihat semua deal | ❌ | ✅ |
| Submit deal (pending) | ✅ | ❌ |
| Tambah deal (auto-approved) | ❌ | ✅ |
| Approve/reject deal | ❌ | ✅ |
| Edit deal | ✅ (sendiri) | ✅ (semua) |
| Delete deal | ✅ (sendiri) | ✅ (semua) |
| Tambah correction | ❌ | ✅ |
| Lihat semua user | ❌ | ✅ |
| Ubah role user | ❌ | ✅ |
| Bulk import CSV | ❌ | ✅ |

### First Admin Promotion
1. Saat app start, panggil RPC `has_any_admin()`
2. Jika tidak ada admin, tampilkan modal `FirstAdminSetup`
3. User dapat mempromosikan diri via RPC `promote_to_first_admin()`

---

## 8. Logika Bisnis Utama

### 8.1 Alur Perhitungan Komisi
1. Admin approve deal (atau tambah langsung)
2. `net_revenue` auto-calculated: `amount_paid - platform_fee`
3. Filter semua deal approved untuk bulan berjalan
4. Sum monthly net revenue
5. Aplikasikan logika tier:
   - ≤ $1,500 → 0% (safety net)
   - $1,501 – $3,000 → 8% dari kelebihan
   - > $3,000 → 8% untuk $1,500–$3,000 + 12% untuk kelebihan
6. Aplikasikan multiplier retainer jika applicable
7. Kurangi dengan total corrections (clawback)
8. = **Net Commission**

### 8.2 Mekanisme Safety Net
- $1,500 pertama setiap bulan = 0% komisi (guaranteed earning floor)
- Pengecekan kuartalan: jika 2 kuartal berturut-turut rata-rata < $1,500/bulan → trigger alert

### 8.3 Penanganan Retainer Deal
- Klien recurring: komisi berkurang setiap bulan
- **Bulan 1:** Komisi penuh
- **Bulan 2–3:** 50% komisi
- **Bulan 4+:** Tidak ada komisi

---

## 9. State Management & Data Flow

### Pendekatan State Management

**TanStack React Query** menangani semua server state:
- `useQuery` untuk operasi read
- `useMutation` untuk operasi write
- Auto cache invalidation setelah mutation

### Custom Hooks

#### Auth Hooks ([useAuth.tsx](src/hooks/useAuth.tsx))
- `useAuth()` — Auth context (user, session, signIn, signUp, signOut)

#### Role Hooks ([useUserRole.ts](src/hooks/useUserRole.ts))
- `useUserRole()` — Fetch role user saat ini
- `useHasAnyAdmin()` — Cek keberadaan admin
- `usePromoteToFirstAdmin()` — Promote ke admin pertama
- `useAllUsersWithRoles()` — Fetch semua user (admin only)
- `useUpdateUserRole()` — Update role user (admin only)

#### Deal Hooks ([useDeals.ts](src/hooks/useDeals.ts))
- `useDeals()` — Fetch semua deal (auto-filtered by RLS)
- `useMarketers()` — Fetch profil semua marketer
- `useAddDeal()` — Create deal baru
- `useUpdateDeal()` — Update deal
- `useDeleteDeal()` — Delete deal
- `usePendingDeals()` — Fetch deal pending
- `useApproveDeal()` — Approve deal dengan opsi edit
- `useRejectDeal()` — Reject deal dengan reason
- `useCorrections()` — Fetch corrections
- `useAddCorrection()` — Tambah clawback
- `useDeleteCorrection()` — Hapus clawback

### Data Flow Diagram

```
User Action (klik button)
        ↓
React Component (e.g., DealForm)
        ↓
Custom Hook Mutation (useMutation)
        ↓
Supabase Client (.from('deals').insert(...))
        ↓
Supabase Database (RLS check + triggers)
        ↓
Response (success/error)
        ↓
onSuccess → queryClient.invalidateQueries()
        ↓
useQuery hooks re-fetch data
        ↓
Component re-render dengan data fresh
```

### Contoh: Submit Deal oleh Marketer
1. User isi form di `DealForm`
2. Klik **"Submit for Approval"**
3. `addDeal.mutateAsync()` dipanggil
4. Function set `status: 'pending'`
5. Insert ke tabel `deals` (RLS cek `user_id`)
6. Trigger DB update timestamp
7. `onSuccess` invalidate query `['deals']`
8. `useDeals()` re-fetch
9. Dashboard update dengan deal pending baru
10. Toast notifikasi sukses muncul

---

## 10. Komponen UI

### Library
**shadcn/ui** (Radix UI primitives + Tailwind CSS) — semua komponen ada di [src/components/ui/](src/components/ui/)

### Komponen Umum
- **Layout:** `Card`, `Tabs`, `Sheet`, `Drawer`, `Dialog`, `Popover`
- **Form:** `Button`, `Input`, `Label`, `Select`, `Switch`, `Textarea`, `Calendar`
- **Display:** `Table`, `Badge`, `Alert`, `Tooltip`, `Avatar`, `Progress`
- **Feedback:** `Toast`, `Sonner`

### Komponen Custom
| Komponen | Fungsi |
|----------|--------|
| `StatCard` | Card statistik dengan icon, value, trend |
| `TierExplainer` | Widget referensi tier komisi |
| `SafetyNetAlert` | Alert revenue threshold |
| `MonthlyCommissionSummary` | Breakdown komisi bulanan |
| `QuarterlySummary` | Grid view Q1–Q4 |
| `RevenueCharts` | Visualisasi Recharts |
| `CorrectionLog` | Manajemen clawback |
| `BulkDealImport` | Modal import CSV |
| `PendingApprovals` | Tabel approval deal |

### Design System
- **Tema:** Dark theme dengan accent primary
- **Animasi:** Fade-in, slide-up (Tailwind animations)
- **Layout:** Bento-style cards
- **Responsif:** Mobile-first dengan breakpoints sm/md/lg

---

## 11. Referensi File Penting

| File | Fungsi |
|------|--------|
| [src/App.tsx](src/App.tsx) | Setup routing utama (Browser Router, Query Client) |
| [src/pages/Index.tsx](src/pages/Index.tsx) | Auth wrapper, render auth/dashboard |
| [src/components/Dashboard.tsx](src/components/Dashboard.tsx) | Dashboard utama dengan tabs & modals |
| [src/hooks/useAuth.tsx](src/hooks/useAuth.tsx) | Auth context (sign in/up/out, session) |
| [src/hooks/useDeals.ts](src/hooks/useDeals.ts) | Deal CRUD hooks |
| [src/hooks/useUserRole.ts](src/hooks/useUserRole.ts) | Role & user management hooks |
| [src/lib/commission.ts](src/lib/commission.ts) | Logika komisi (tier, kalkulasi) |
| [src/integrations/supabase/client.ts](src/integrations/supabase/client.ts) | Inisialisasi Supabase client |
| [src/integrations/supabase/types.ts](src/integrations/supabase/types.ts) | TypeScript types DB (auto-gen) |
| [supabase/migrations/](supabase/migrations/) | 8 migration files (schema DB) |

---

## Statistik Proyek

- **Total LOC:** ~8,200 baris (src + config)
- **Komponen:** 17 custom + 30+ shadcn/ui
- **Custom Hooks:** 16 hooks dalam 3 file
- **Database Tables:** 5 (deals, corrections, phantom_shares, user_roles, profiles)
- **DB Functions:** 6 (triggers, RPC, helpers)
- **Pages:** 2 (Index, NotFound)
- **NPM Dependencies:** 44 packages

---

## Catatan Pengembangan

### Yang Belum Diimplementasi
- **Supabase Edge Functions** — saat ini tidak ada edge function. Semua logika via RLS & RPC database
- **Email notifications** — belum ada notifikasi email untuk approval/rejection
- **Scheduled reports** — belum ada laporan otomatis bulanan/kuartalan via email
- **Audit logs** — belum ada log perubahan komprehensif

### Ide Pengembangan Selanjutnya
- Email notifikasi saat deal di-approve/reject
- Export laporan bulanan/kuartalan ke PDF
- Dashboard analytics yang lebih kaya (YoY comparison, forecasting)
- Mobile app version
- Multi-currency support
- Integrasi dengan accounting software

---

*Dokumentasi ini dibuat berdasarkan eksplorasi menyeluruh terhadap codebase per tanggal 13 April 2026.*
