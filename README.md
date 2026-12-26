<div align="center">

# ASCIT
**Asset Care Information Technology System**

Manajemen aset IT dan pemeliharaan preventif untuk rumah sakit dan perusahaan, dengan rekomendasi AI lokal.

[Lisensi komersial](#lisensi-komersial) · [Panduan Docker](./INSTALL-DOCKER-UBUNTU.md) · [Rilis](https://github.com/mhmdhabibrafi/ASCIT/releases) · [Bantuan teknis](https://github.com/mhmdhabibrafi/ASCIT/issues)

</div>

---

## Ringkasan

**ASCIT** mencatat inventaris, lokasi, mutasi, pemeliharaan, dan alokasi alamat IP aset IT. Administrator dapat mengisi nama organisasi, lokasi, divisi, dan kontak dukungan melalui **Pengaturan**.

ASCIT dikembangkan oleh **Muhammad Habib Rafi**. Aplikasi dapat dijalankan di infrastruktur organisasi dengan PostgreSQL dan Ollama.

## Lisensi komersial

Penggunaan ASCIT oleh rumah sakit dan perusahaan ditawarkan melalui lisensi komersial berbayar. Untuk membahas biaya, kebutuhan instalasi, dan ketentuan penggunaan, hubungi [Muhammad Habib Rafi](https://github.com/mhmdhabibrafi). Ketentuan hak cipta tersedia di [LICENSE](./LICENSE).

---

## 🏗️ Arsitektur Sistem

```mermaid
flowchart TD
    subgraph ClientLayer ["Client & Interface Layer"]
        Browser["Modern Web Browser / Mobile"]
        QRScanner["Integrated Camera QR Scanner"]
    end

    subgraph AppLayer ["Application & API (Next.js 15 App Router)"]
        NextAuth["NextAuth.js (Session & RBAC)"]
        APIRoutes["REST API Endpoints & Reports"]
        UIPages["Tailwind & React 19 Components"]
    end

    subgraph CoreServices ["Core Services & Background Engines"]
        PrismaClient["Prisma ORM (Schema & Query Engine)"]
        AIWorker["AI Decision Support Engine (Ollama Qwen3)"]
        IPMonitor["IP Allocation & Conflict Monitor"]
    end

    subgraph DataLayer ["Data & Storage Layer"]
        PostgreSQL[("PostgreSQL 17 Database")]
        FileStorage[("Asset Documents & QR Labels")]
    end

    Browser --> UIPages
    QRScanner --> UIPages
    UIPages --> NextAuth
    UIPages --> APIRoutes
    APIRoutes --> PrismaClient
    APIRoutes --> IPMonitor
    AIWorker --> PrismaClient
    PrismaClient --> PostgreSQL
    AIWorker --> PostgreSQL
```

---

## 🌟 Fitur Utama

| Modul | Deskripsi & Keunggulan |
| :--- | :--- |
| 📊 **Executive Dashboard** | Statistik real-time total aset, klasifikasi status kondisi (Baik, Rusak Ringan, Rusak Berat, Layak Ganti), metrik pengeluaran servis, dan grafik distribusi per unit. |
| 🖥️ **Manajemen Aset IT & Vendor** | Inventaris perangkat seperti PC, laptop, server, printer, dan perangkat jaringan. Aset internal organisasi dan aset vendor dicatat terpisah. |
| 🏷️ **QR Code Auto-Generator** | Setiap aset otomatis memiliki kode QR untuk pencetakan label fisik. Halaman tanpa login hanya menampilkan identitas dasar aset; detail internal memerlukan login. |
| 🔄 **Pelacakan Mutasi Terpusat** | Rekam jejak mutasi antar-unit, antar-ruangan, dan serah terima penanggung jawab aset dengan histori kronologis yang transparan. |
| 🛠️ **Service Records & Maintenance** | Pilih aset berdasarkan ruangan atau kode, lihat riwayat preventive dari daftar aset, dan ekspor laporan cakupan Komputer PC, Printer, dan Laptop per periode. |
| 🤖 **AI Decision Support** | Analisis beban kerja dan siklus pakai perangkat IT untuk memberikan rekomendasi otomatis: *Upgrade RAM/SSD*, *Maintenance Berkala*, atau *Prioritas Penggantian*. |
| 🌐 **Monitoring IP & Jaringan** | Pemetaan alokasi alamat IP per segmen dan deteksi duplikasi alamat IP pada aset terdaftar. |
| 🛡️ **Hak akses dan log audit** | Hak akses per peran serta log aktivitas administratif dan operasional. |

---

## 💻 Tech Stack & Ketergantungan

* **Frontend Framework**: [Next.js 15.5](https://nextjs.org/) (React 19, Turbopack)
* **Bahasa**: [TypeScript 5](https://www.typescriptlang.org/)
* **Gaya Antarmuka**: [Tailwind CSS](https://tailwindcss.com/) & Vanilla CSS Design Tokens
* **Basis Data**: [PostgreSQL 17](https://www.postgresql.org/)
* **ORM**: [Prisma Client v6](https://www.prisma.io/)
* **Autentikasi**: [NextAuth.js v4](https://next-auth.js.org/)
* **Ekspor & Utilitas**: ExcelJS (Laporan Spreadsheet), QRCode, ZXing Barcode Scanner
* **AI Model Runner**: [Ollama](https://ollama.ai/) (Qwen3 LLM)
* **Containerization**: [Docker](https://www.docker.com/) & Docker Compose

---

## 📁 Struktur Direktori

```text
ascit/
├── prisma/
│   ├── schema.prisma           # Skema database relasional Prisma
│   ├── seed.ts                 # Script seeding data dummy simulasi
│   └── migrations/             # Riwayat migrasi skema database
├── public/                     # Aset visual statis publik & logo
├── scripts/
│   ├── local.mjs               # Otomasi runner database & aplikasi lokal
│   ├── local-config.mjs        # Konfigurasi koneksi PostgreSQL lokal
│   ├── ai-worker.ts            # Background worker analisis AI
│   └── db-health.mjs           # Script validasi kesehatan database
├── src/
│   ├── app/                    # Next.js App Router (Rute halaman & REST API)
│   │   ├── dashboard/          # Dashboard operasional eksekutif
│   │   ├── assets/             # Inventaris aset IT
│   │   ├── vendor-assets/      # Inventaris aset vendor
│   │   ├── mutations/          # Modul mutasi aset
│   │   ├── service-records/    # Riwayat servis & pemeliharaan
│   │   ├── monitoring/         # Pemantauan IP Address & Jaringan
│   │   ├── recommendations/    # AI Decision Support
│   │   ├── master-data/        # Referensi master data institusi
│   │   ├── users/              # Manajemen pengguna & permissions
│   │   ├── audit-log/          # Audit trail aktivitas pengguna
│   │   └── settings/           # Pengaturan konfigurasi & backup
│   ├── components/             # Reusable UI & Layout Components
│   └── lib/                    # Helper logic, prisma client, auth, rbac
├── docker-compose.yml          # Konfigurasi container Docker produksi
├── Dockerfile                  # Multi-stage production container build
├── INSTALL-DOCKER-UBUNTU.md     # SOP instalasi Docker di Ubuntu Server
├── LICENSE                     # Lisensi kepemilikan eksklusif
└── README.md                   # Dokumentasi utama proyek
```

---

## 🚀 Panduan Menjalankan Sistem

### 1. Menjalankan di Komputer Lokal (Tanpa Docker)

ASCIT dilengkapi dengan script otomasi `local.mjs` yang dapat mengelola database PostgreSQL lokal bawaan secara mandiri:

1. **Clone Repositori**:
   ```bash
   git clone https://github.com/mhmdhabibrafi/ASCIT.git
   cd ASCIT
   ```

2. **Install Dependensi**:
   ```bash
   npm ci
   ```

3. **Siapkan File Lingkungan (`.env`)**:
   ```bash
   cp .env.example .env
   ```

4. **Inisialisasi Database & Seeding**:
   ```bash
   npm run db:setup -- --demo
   ```

5. **Mulai Dev Server**:
   ```bash
   npm run dev
   ```
   Buka browser di: **`http://localhost:3000`**

---

### 2. Menjalankan di Server Produksi (Docker & Ubuntu)

Untuk deployment menggunakan container Docker pada Ubuntu Server:

1. Baca panduan langkah demi langkah pada **[INSTALL-DOCKER-UBUNTU.md](./INSTALL-DOCKER-UBUNTU.md)**.
2. Untuk database Docker baru, siapkan skema sebelum menjalankan aplikasi:
   ```bash
   docker compose up -d ascit-db
   docker compose build ascit-app
   docker compose run --rm --no-deps ascit-app npx prisma migrate deploy
   ```
3. Jalankan container:
   ```bash
   docker compose up -d --build
   ```
4. Cek status:
   ```bash
   docker compose ps
   ```

**Database lama.** Backup SQL dan latih upgrade pada salinan. Jika tabel lama sudah cocok dengan skema awal tetapi migrasi `20261216000000_init` belum tercatat, ikuti [baseline Prisma](https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining) untuk menandai migrasi awal sebagai sudah diterapkan. Jika status mutasi `SELESAI` sudah ada dan skema akhir cocok, tandai juga `20261216010000_mutation_complete_status` bila belum tercatat. Setelah riwayat cocok, jalankan `npx prisma migrate deploy`. Pertahankan data lama dengan migrasi dan gunakan seed hanya untuk database baru.

---

## 🔑 Akun Demo Pengujian (Data Sintetis / Dummy)

Saat database baru di-*seed* dengan `npm run db:setup -- --demo`, sistem menyiapkan akun dummy berikut untuk keperluan evaluasi lokal. Menjalankan setup atau server lagi tidak mengulang seed dan tidak menghapus data yang sudah ada. Tanpa `--demo`, isi seluruh `SEED_*_PASSWORD` dengan password kuat sebelum setup pertama.

| Role | Username / Email | Password Default | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Admin IT** | `admin` / `admin@ascit.local` | `DemoPassword123` | Akses penuh operasional IT & Master Data |
| **Staff IT** | `staf` / `staf@ascit.local` | `DemoPassword123` | Input servis, scan QR & pengajuan mutasi |
| **Kepala IT** | `kepala` / `kepala@ascit.local` | `DemoPassword123` | Approval mutasi & evaluasi rekomendasi AI |
| **Manajemen**| `manajemen` / `manajemen@ascit.local` | `DemoPassword123` | Laporan eksekutif & monitoring aset |

> **PERHATIAN KEAMANAN**: 
> Seluruh data awal repository (perangkat dummy, nomor seri dummy, alamat IP `10.99.x.x`, dan akun di atas) adalah **100% data tiruan sintetis** untuk tujuan pengujian. Untuk server produksi, definisikan kredensial yang aman melalui file `.env`.

---

## 👤 Pengembang & Hak Cipta

* **Pencipta & Pengembang Mandiri**: **Muhammad Habib Rafi** ([@mhmdhabibrafi](https://github.com/mhmdhabibrafi))
* **Repositori Resmi**: [https://github.com/mhmdhabibrafi/ASCIT](https://github.com/mhmdhabibrafi/ASCIT)

---

## 📞 Bantuan & Pelaporan Bug

Jika Anda menemukan kendala teknis atau permohonan pengembangan fitur:
* Silakan buat tiket kendala melalui **[GitHub Issues](https://github.com/mhmdhabibrafi/ASCIT/issues)**.

---

## 📜 Lisensi

Sistem ini dilindungi oleh **Proprietary & All Rights Reserved License**. Dilarang memperbanyak, mendistribusikan ulang, menjual kembali, atau menghapus atribusi pencipta tanpa izin tertulis resmi dari pembuat hak cipta. Lihat detail lengkap pada file **[LICENSE](./LICENSE)**.

<div align="center">
  <sub>Copyright © 2026 <b>Muhammad Habib Rafi</b>. All rights reserved.</sub>
</div>
