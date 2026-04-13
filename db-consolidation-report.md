# Database Consolidation Report
### Internal Projects: SPK Generator, Project Tracker, Dribble Shots

**Tanggal:** 25 Maret 2026  
**Status:** Proposal Teknis

---

## 1. Latar Belakang

Saat ini terdapat tiga project internal yang masing-masing menggunakan database terpisah dengan platform yang berbeda-beda:

| Project | Platform DB Saat Ini | Engine |
|---|---|---|
| Dribble Shots | Neon Serverless (AWS ap-southeast-1) | PostgreSQL |
| SPK Generator | Shared Hosting | MySQL (utf8mb4, InnoDB) |
| Project Tracker | PocketBase (`43.156.27.136:8090`) | SQLite |

Kondisi ini menyebabkan kesulitan dalam hal maintenance, backup, dan manajemen akses. Atas dasar itu, dilakukan evaluasi untuk mengkonsolidasikan seluruh database ke dalam satu sistem terpusat.

---

## 2. Tujuan

- Menyederhanakan maintenance database dari multiple platform menjadi satu
- Menyatukan manajemen user dan hak akses
- Menekan biaya operasional jangka panjang
- Memudahkan backup dan monitoring

---

## 3. Keputusan Arsitektur

### 3.1 Database Engine: PostgreSQL

PostgreSQL dipilih sebagai database engine utama karena:

- Native support untuk **multi-schema** — memungkinkan pemisahan data per project dalam satu database
- Support **Row Level Security (RLS)** — kontrol akses granular per tabel dan per role
- Dua dari tiga project sudah berbasis PostgreSQL, sehingga migrasi lebih ringan
- Production-grade, cocok untuk concurrent write dari multiple project

### 3.2 Platform: Supabase (Dua Fase)

Supabase dipilih sebagai platform karena menyediakan layanan lengkap yang dibutuhkan seluruh project:

- **Auth** — manajemen user dan session built-in
- **Storage** — file storage untuk kebutuhan upload
- **Dashboard UI** — monitoring dan manajemen database secara visual
- **PostgREST** — REST API otomatis dari schema PostgreSQL
- **RLS** — integrasi langsung dengan Auth untuk kontrol akses

Implementasi dilakukan dalam dua fase:

| Fase | Platform | Kapan |
|---|---|---|
| **Fase 1** | **Supabase Cloud** | Saat ini — untuk memulai konsolidasi tanpa perlu setup server |
| **Fase 2** | **Supabase Self-Hosted** | Setelah infrastruktur VPS siap (upgrade RAM) — untuk efisiensi biaya jangka panjang |

Keuntungan pendekatan ini adalah proses migrasi antar project dapat dimulai lebih cepat tanpa menunggu setup server selesai. Karena Supabase Cloud dan self-hosted berbasis engine yang sama (PostgreSQL), perpindahan dari Cloud ke self-hosted di kemudian hari cukup dilakukan dengan export/import dump tanpa perubahan kode apapun.

### 3.3 Arsitektur DB: 1 Database, Multi-Schema

Dari tiga opsi yang dievaluasi:

| Opsi | Deskripsi | Keputusan |
|---|---|---|
| 1 | Per app, 1 database terpisah | ❌ Situasi saat ini, sulit di-maintain |
| 2 | 1 database per app (shared instance) | ❌ Tidak berbeda signifikan dari opsi 1 |
| **3** | **1 database, schema terpisah per app** | **✅ Dipilih** |

Struktur schema yang diusulkan:

```
PostgreSQL (1 Database)
├── dribble_shots.*
│   ├── users
│   ├── theme_library
│   ├── shot_plans
│   ├── ai_evaluations
│   ├── admin_reviews
│   └── notifications
├── spk_generator.*
│   ├── users
│   ├── spk
│   ├── payment
│   └── vendor
└── project_tracker.*
    ├── users_profile
    ├── epics
    ├── tasks
    ├── subtasks
    ├── comments
    ├── epic_docs
    ├── goals
    └── goal_kpis
```

---

## 4. Tech Stack

| Layer | Teknologi |
|---|---|
| **Frontend & Backend** | Next.js (App Router) |
| **Database** | PostgreSQL (via Supabase self-hosted) |
| **ORM** | Drizzle ORM (sudah dipakai di Dribble Shots, support multi-schema PostgreSQL) |
| **Auth** | Supabase Auth |
| **Storage** | Supabase Storage |
| **Role & Access Control** | Next.js Middleware + PostgreSQL RLS |

---

## 5. Manajemen Hak Akses

### 5.1 Struktur Role DB User

| Role | Deskripsi |
|---|---|
| **admin** | Full CRUD semua schema dan semua project |
| **manager** | CRUD pada project yang menjadi tanggung jawabnya |
| **member** | Intern, Freelance, Vendor — Read + Insert terbatas, tidak bisa delete |
| **guest** | Read-only pada tabel/schema tertentu saja |

### 5.2 Metode Implementasi

Hak akses diimplementasikan melalui dua lapisan:

1. **PostgreSQL RLS Policies** — pembatasan di level database, berlaku untuk semua akses termasuk direct query
2. **Next.js Middleware** — pembatasan di level aplikasi berdasarkan session Supabase Auth

---

## 6. Infrastruktur & Biaya

### 6.1 VPS yang Tersedia

| Spesifikasi | Detail |
|---|---|
| Provider | Tencent Cloud Lighthouse |
| Region | Singapore Zone 2 |
| CPU | 2 vCPU |
| RAM | 2 GB |
| Storage | 40 GB SSD |

### 6.2 Evaluasi Spesifikasi

RAM 2 GB **tidak mencukupi** untuk Supabase self-hosted. Estimasi kebutuhan resource Supabase:

| Service | Est. RAM |
|---|---|
| PostgreSQL | ~400 MB |
| PostgREST | ~50 MB |
| GoTrue (Auth) | ~50 MB |
| Kong (API Gateway) | ~150 MB |
| Realtime | ~100 MB |
| Storage API | ~50 MB |
| Studio (Dashboard) | ~250 MB |
| pgBouncer | ~30 MB |
| **Total** | **~1.1 – 1.3 GB** |

Sisa RAM untuk OS dan aplikasi Next.js sangat tipis dan berisiko OOM crash.

### 6.3 Rekomendasi: Upgrade RAM (untuk Fase 2)

Upgrade VPS dari 2 GB → 4 GB RAM di Tencent Cloud Lighthouse, estimasi biaya tambahan **~$5–8/bulan**, dan dapat dilakukan tanpa reinstall OS. Upgrade ini tidak perlu dilakukan sekarang — cukup dipersiapkan sebelum pindah ke Fase 2.

### 6.4 Perbandingan Biaya per Fase

| Fase | Opsi | Estimasi Biaya/Bulan |
|---|---|---|
| **Fase 1** | Supabase Cloud (3 project, 1 org) | ~$45 ($25 + $10 + $10) |
| **Fase 2** | Upgrade VPS + Supabase Self-Host | ~$5–8 (biaya tambahan RAM saja) |
| | **Selisih penghematan di Fase 2** | **~$37–40/bulan** |

---

## 7. Rencana Perubahan Schema

### 7.1 Dribble Shots — Neon PostgreSQL → Supabase (schema: `dribble_shots`)

Platform asal sudah PostgreSQL, sehingga migrasi paling ringan. Perubahan yang diperlukan:

| Aspek | Kondisi Saat Ini | Target |
|---|---|---|
| Platform | Neon Serverless | Supabase self-hosted |
| Schema | `public` | `dribble_shots` |
| ORM | Drizzle ORM | Drizzle ORM (tetap) |
| Auth | Custom `users` table + `password_hash` | Migrasi ke Supabase Auth (`auth.users`), tambah kolom `auth_id uuid` |
| Enum types | Native PostgreSQL ENUM | Tetap (kompatibel) |

**Langkah migrasi:**
1. Export dump dari Neon: `pg_dump neondb > dribble_shots.sql`
2. Import ke Supabase dengan prefix schema `dribble_shots`
3. Update `schema.ts` Drizzle: tambahkan `schema: 'dribble_shots'` di setiap tabel
4. Hubungkan `users.id` ke `auth.users` Supabase (opsional, bisa bertahap)
5. Update environment variable `DATABASE_URL` di project Next.js

**Tabel yang dimigrasikan (6 tabel):**
`users` · `theme_library` · `shot_plans` · `ai_evaluations` · `admin_reviews` · `notifications`

---

### 7.2 SPK Generator — MySQL → Supabase (schema: `spk_generator`)

Migrasi yang paling kompleks karena beda engine (MySQL → PostgreSQL).

| Aspek | Kondisi Saat Ini | Target |
|---|---|---|
| Platform | Shared Hosting MySQL | Supabase self-hosted |
| Engine | MySQL (InnoDB, utf8mb4) | PostgreSQL |
| Schema | `spk_dashboard` | `spk_generator` |
| Primary Key | `CHAR(36)` UUID string | `uuid` native PostgreSQL |
| Auth/Session | Custom `sessions` table | Supabase Auth (hapus tabel `sessions`) |
| ENUM | MySQL `ENUM(...)` | PostgreSQL native `ENUM` atau `text` + constraint |

**Perbedaan tipe data yang perlu disesuaikan:**

```sql
-- MySQL                          -- PostgreSQL
CHAR(36)                    →     uuid
TINYINT(1)                  →     boolean
DECIMAL(15,2)               →     numeric(15,2)
TIMESTAMP NULL              →     timestamptz
ENUM('a','b')               →     CREATE TYPE ... AS ENUM atau TEXT CHECK(...)
AUTO_INCREMENT              →     serial / gen_random_uuid()
```

**Langkah migrasi:**
1. Export MySQL: `mysqldump spk_dashboard > spk_dashboard.sql`
2. Konversi ke PostgreSQL menggunakan tool `pgloader`:
   ```
   pgloader mysql://user:pass@host/spk_dashboard postgresql://supabase-url/spk_generator
   ```
3. Review dan fix tipe data hasil konversi (terutama ENUM dan CHAR(36))
4. Hapus tabel `sessions` — digantikan Supabase Auth
5. Update ORM/query di aplikasi Next.js (dari MySQL client ke Drizzle + PostgreSQL)
6. Setup RLS untuk role `admin`, `project_manager`, `guest`

**Tabel yang dimigrasikan (5 tabel → 4 tabel):**
`users` · `spk` · `payment` · `vendor` · ~~`sessions`~~ (dihapus, diganti Supabase Auth)

---

### 7.3 Project Tracker — PocketBase SQLite → Supabase (schema: `project_tracker`)

Migrasi dari PocketBase paling memerlukan pekerjaan manual karena PocketBase menggunakan sistem collection berbasis SQLite dengan ID auto-generated string, bukan relational schema konvensional.

| Aspek | Kondisi Saat Ini | Target |
|---|---|---|
| Platform | PocketBase (SQLite) | Supabase self-hosted |
| Engine | SQLite | PostgreSQL |
| Schema | Flat (collection-based) | `project_tracker` |
| Primary Key | `text` (15-char PocketBase ID) | `uuid` atau `serial` |
| Auth | PocketBase Auth built-in | Supabase Auth |
| File/Avatar | PocketBase file storage | Supabase Storage |
| Enum | PocketBase select field | PostgreSQL native ENUM |

**Mapping collection → tabel PostgreSQL:**

| PocketBase Collection | Tabel Target | Catatan |
|---|---|---|
| `users` (auth) | `users_profile` + `auth.users` | Merge ke Supabase Auth, data profil di tabel terpisah |
| `epics` | `epics` | `owner` → FK uuid, `watchers` → junction table `epic_watchers` |
| `tasks` | `tasks` | `assignee` multi → junction `task_assignees` |
| `subtasks` | `subtasks` | Relatif straightforward |
| `comments` | `comments` | `mentions` multi → junction `comment_mentions` |
| `epic_docs` | `epic_docs` | Straightforward |
| `goals` | `goals` | `linked_epics` multi → junction `goal_epics` |
| `goal_kpis` | `goal_kpis` | Straightforward |

**Perhatian khusus — relasi multi (array) di PocketBase:**

PocketBase menyimpan relasi multi sebagai JSON array. Di PostgreSQL perlu diubah ke **junction table**:

```
PocketBase: epics.watchers = ["userId1", "userId2"]
PostgreSQL: epic_watchers(epic_id, user_id) — tabel baru
```

Junction table yang perlu dibuat:
- `epic_watchers` (epic_id, user_id)
- `task_assignees` (task_id, user_id)
- `comment_mentions` (comment_id, user_id)
- `goal_epics` (goal_id, epic_id)

**Langkah migrasi:**
1. Export data PocketBase via REST API atau akses langsung file `pb_data/data.db` (SQLite)
2. Convert SQLite dump ke PostgreSQL format
3. Buat schema baru `project_tracker` di Supabase
4. Transform data: pecah relasi multi-value ke junction tables
5. Migrate file avatar ke Supabase Storage
6. Update seluruh API call di Next.js dari PocketBase SDK ke Drizzle + Supabase

**Tabel yang dibuat (8 tabel + 4 junction table):**
`users_profile` · `epics` · `tasks` · `subtasks` · `comments` · `epic_docs` · `goals` · `goal_kpis` · `epic_watchers` · `task_assignees` · `comment_mentions` · `goal_epics`

---

## 8. Pertimbangan Migrasi Umum

| Aspek | Catatan |
|---|---|
| **Urutan migrasi** | Dribble Shots dulu (paling mudah) → SPK Generator → Project Tracker |
| **Downtime** | Lakukan migrasi per project, project lain tetap jalan selama proses |
| **Backup** | Selalu backup DB lama sebelum migrasi, jangan hapus sampai 1 bulan setelah live |
| **Auth migration** | Semua project akan pakai Supabase Auth — user perlu reset password saat go-live |
| **File storage** | Avatar & file PocketBase perlu dipindah ke Supabase Storage |
| **Environment** | Update `.env` setiap project setelah migrasi selesai |

---

## 9. Kesimpulan & Rekomendasi

| Aspek | Keputusan |
|---|---|
| **Database** | PostgreSQL via Supabase |
| **Arsitektur** | 1 DB, multi-schema per project |
| **Fase 1 (sekarang)** | Supabase Cloud — ~$45/bulan |
| **Fase 2 (jangka panjang)** | Supabase Self-Hosted di VPS — ~$13–18/bulan |
| **Auth & Storage** | Supabase Auth + Supabase Storage |
| **ORM** | Drizzle ORM (multi-schema) |
| **Access Control** | RLS + Next.js Middleware |
| **Urutan migrasi** | Dribble Shots → SPK Generator → Project Tracker |

Konsolidasi database dilakukan secara bertahap: dimulai dengan Supabase Cloud untuk mempercepat proses migrasi, kemudian dipindahkan ke Supabase self-hosted di VPS setelah seluruh project stabil. Pendekatan ini menyeimbangkan kecepatan eksekusi dengan efisiensi biaya jangka panjang.

---

*Dokumen ini merupakan hasil diskusi teknis internal dan dapat digunakan sebagai acuan pengambilan keputusan infrastruktur.*
