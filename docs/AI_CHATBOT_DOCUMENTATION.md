# Dokumentasi Sistem AI Chatbot & RAG — Yayasan Rumah Manusia Damai

Dokumen ini menjelaskan arsitektur, teknologi, struktur database, daftar endpoint API, keamanan, konfigurasi API Key, cara pengelolaan Knowledge Base, serta panduan deployment sistem AI Chatbot yang terintegrasi penuh ke dalam website **Yayasan Rumah Manusia Damai**.

---

## 1. Arsitektur Sistem

Sistem dibangun dengan arsitektur **Modular Full-Stack RAG (Retrieval-Augmented Generation)** langsung di dalam aplikasi Next.js App Router:

1. **Frontend Public Widget** (`components/chatbot/chat-widget.tsx`, `components/chatbot/message-renderer.tsx`):
   - Floating chat button di sudut kanan/kiri bawah seluruh halaman publik website (otomatis tersembunyi di rute `/admin*`).
   - Streaming SSE real-time kata demi kata, tombol Stop, copy jawaban, feedback 👍/👎, kutipan sumber (citations), deteksi bahasa otomatis (`ID`/`EN`), drawer riwayat percakapan, hapus chat, dan tombol **Hubungi Admin** (Human Handover).
2. **Backend API & Streaming Engine** (`app/api/chatbot/*`, `lib/chatbot/*`):
   - **Security & Rate Limiter** (`lib/chatbot/security.ts`): Signed HTTP-only cookie (`rmd_chat_sid`), sliding-window rate limiter, sanitasi input, proteksi prompt injection, deteksi bahasa ID/EN, dan proteksi SSRF untuk URL crawling.
   - **Chunking & Embeddings** (`lib/chatbot/embeddings.ts`): Pemecahan konten (700 karakter, overlap 120), deduplikasi SHA-256, mendukung **Google Gemini (`text-embedding-004`)**, **OpenAI (`text-embedding-3-small`)**, dan fallback vector lokal 384-dimensi (`local-hybrid-384`).
   - **Knowledge Crawler & Sync** (`lib/chatbot/crawler.ts`): Pengindexan otomatis seluruh konten website (Profil Yayasan, Pengurus, Rekening BSI, Kontak, 4 Pilar Program + Dokumentasi, Campaign Aktif, Transparansi, Artikel, dan FAQ) serta crawling URL internal yang aman.
   - **Hybrid RAG Retrieval** (`lib/chatbot/retrieval.ts`): Pencarian semantik gabungan (`0.58 * cosineSimilarity + 0.42 * lexicalScore`) atas chunk aktif di MySQL.
   - **AI Streaming Generator** (`lib/chatbot/ai.ts`): Mendukung **Google Gemini** (`gemini-2.5-flash` via SSE) dan **OpenAI** (`gpt-4o-mini` via SSE), dengan fallback RAG terstruktur yang jujur apabila API Key eksternal belum diisi.
3. **Admin Dashboard Chatbot** (`app/admin/chatbot/page.tsx`, `components/admin/chatbot/*`, `app/api/admin/chatbot/*`):
   - Overview & Analytics berbasis data aktual + grafik tren harian.
   - Manajemen Percakapan & Live Handover (balas langsung, ambil alih, kembalikan ke AI, tutup).
   - Manajemen Knowledge Base (CRUD FAQ/Artikel/Dokumen, Crawl URL, Sinkronisasi & Index Ulang).
   - Pengaturan Chatbot & Batas Keamanan.

---

## 2. Teknologi yang Digunakan

* **Frontend & Backend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
* **Database & ORM**: MySQL (XAMPP / Cloud MySQL) + Prisma ORM 6
* **AI Provider Utama (Direkomendasikan)**: Google Gemini (`gemini-2.5-flash` + `text-embedding-004`)
* **AI Provider Alternatif**: OpenAI (`gpt-4o-mini` + `text-embedding-3-small`)
* **Streaming Protocol**: Server-Sent Events (`text/event-stream`)
* **Keamanan & Validasi**: Auth.js v5 (RBAC), HMAC-SHA256 Signed Cookie, Zod Schema Validation

---

## 3. Struktur Database (MySQL via Prisma)

Seluruh tabel chatbot berada di `prisma/schema.prisma`:

1. `chatbot_conversations` — Menyimpan sesi percakapan (`userId`, `visitorSessionId`, `title`, `language`, `status`, `assignedAdminId`, `lastMessageAt`).
2. `chatbot_messages` — Menyimpan seluruh pesan (`USER`, `AI`, `ADMIN`, `SYSTEM`), kutipan sumber (`citationsJson`), `confidenceScore`, `responseTimeMs`, dan flag `isUnanswered`.
3. `chatbot_feedback` — Menyimpan rating feedback (`POSITIVE` / `NEGATIVE`) per pesan AI.
4. `chatbot_knowledge_sources` — Sumber pengetahuan (`WEBSITE_PAGE`, `ARTICLE`, `FAQ`, `PROGRAM_SERVICE`, `DOCUMENT`, `CUSTOM`), URL asal, `contentHash`, status indexing, dan waktu `lastIndexedAt`.
5. `chatbot_knowledge_chunks` — Potongan teks + vector embedding (`embeddingJson`) dan metadata sumber dengan relasi `onDelete: Cascade`.
6. `chatbot_settings` — Pengaturan tampilan widget, pesan sambutan ID/EN, AI provider/model, temperature, rate limit, dan pengaturan handover.
7. `chatbot_admin_assignments` — Riwayat penugasan/takeover percakapan oleh admin.
8. `chatbot_analytics_events` — Event analitik aktual percakapan, handover, feedback, dan kueri pengguna.

---

## 4. Daftar API Endpoints

### Public Endpoints (Pengunjung & Donatur)
* `GET /api/chatbot/config` — Mengambil konfigurasi widget publik & status online + menerbitkan cookie sesi `rmd_chat_sid`.
* `GET /api/chatbot/conversations` & `POST /api/chatbot/conversations` — Daftar & pembuatan percakapan milik sesi/user tersebut.
* `GET /api/chatbot/conversations/[id]` & `DELETE /api/chatbot/conversations/[id]` — Detail pesan percakapan (untuk melihat balasan AI & Admin) dan penghapusan riwayat oleh pengguna.
* `POST /api/chatbot/chat` — Mengirim pertanyaan dan menerima respons streaming SSE (`meta`, `token`, `done`, `error`) berbasis RAG.
* `POST /api/chatbot/handover` — Mengalihkan percakapan ke status `WAITING_FOR_ADMIN`.
* `POST /api/chatbot/feedback` — Menyimpan feedback 👍/👎 pada pesan AI.

### Admin Endpoints (Wajib Login Role Admin + AuditLog)
* `GET /api/admin/chatbot/conversations` — Daftar seluruh percakapan dengan filter status, tanggal, pencarian, dan pagination.
* `GET /api/admin/chatbot/conversations/[id]` & `POST /api/admin/chatbot/conversations/[id]` — Detail percakapan & aksi Admin (`reply`, `takeover`, `return_to_ai`, `resolve`, `close`).
* `GET /api/admin/chatbot/knowledge` & `POST /api/admin/chatbot/knowledge` — Melihat, menambah manual (FAQ/Artikel/Dokumen), atau melakukan crawl URL internal.
* `PATCH /api/admin/chatbot/knowledge/[id]` & `DELETE /api/admin/chatbot/knowledge/[id]` — Edit & index ulang, atau hapus permanen sumber beserta chunk-nya.
* `POST /api/admin/chatbot/knowledge/reindex` — Index ulang satu sumber atau sinkronisasi penuh seluruh halaman website.
* `GET /api/admin/chatbot/settings` & `PATCH /api/admin/chatbot/settings` — Mengelola tampilan, model AI, batas rate limit, dan handover.
* `GET /api/admin/chatbot/analytics?days=30` — Mengambil metrik aktual, tren harian, pertanyaan terpopuler, dan pertanyaan belum terjawab.

---

## 5. Cara Konfigurasi API Key (`.env`)

Tambahkan salah satu API Key AI berikut ke file `.env` di server (jangan pernah menaruhnya di kode frontend):

```env
# Direkomendasikan (Google Gemini — cepat, mendukung Bahasa Indonesia/Inggris sangat baik, biaya hemat/tersedia free tier)
GEMINI_API_KEY="AIzaSy..."

# Opsional Alternatif (OpenAI)
OPENAI_API_KEY="sk-..."
```

> **Catatan**: Jika API Key belum diisi, chatbot tetap berfungsi penuh menggunakan **Mode RAG Lokal (`rag-local-grounded`)** yang mengambil dan menyajikan informasi aktual langsung dari database Knowledge Base website. Begitu `GEMINI_API_KEY` (atau `OPENAI_API_KEY`) diisi dan server di-restart, AI generatif streaming otomatis aktif.

---

## 6. Cara Menjalankan Project

1. Pastikan MySQL (XAMPP) aktif dan `DATABASE_URL` di `.env` sudah benar.
2. Jalankan migrasi & seed database:
   ```bash
   npx prisma generate
   npx prisma migrate dev
   npm run db:seed
   ```
3. Jalankan mode produksi (disarankan agar navigasi cepat tanpa delay):
   ```bash
   npm run build
   npm run start
   ```
4. Buka `http://localhost:3000`.

---

## 7. Cara Mengelola Knowledge Base & Menggunakan Dashboard Admin

1. Login sebagai Admin (misal Super Admin `admin@rumahmanusiadamai.id`) di `/login`.
2. Buka **Panel Admin** (`/admin`) lalu klik **Kelola AI Chatbot & Live Chat** (`/admin/chatbot`).
3. **Tab Knowledge Base (RAG)**:
   - Klik **"Sinkron & Index Ulang Website"** setiap kali Anda menambah campaign atau memperbarui halaman utama.
   - Tambah FAQ, Artikel, atau Dokumen baru melalui form **Input Manual**, atau tarik halaman baru melalui mode **Crawl URL Website**.
   - Konten yang dihapus langsung terhapus dari tabel chunk sehingga tidak akan pernah dijadikan referensi oleh AI.
4. **Tab Kelola Percakapan**:
   - Filter status **`WAITING_FOR_ADMIN`** untuk melihat pengguna yang meminta bantuan admin.
   - Klik percakapan, tulis balasan langsung di kolom input Admin, atau klik **Ambil Alih** / **Kembalikan ke AI** / **Tandai Selesai**.
5. **Tab Overview & Analytics** dan **Pengaturan Chatbot**:
   - Pantau tren harian, pertanyaan paling sering diajukan, pertanyaan yang gagal dijawab AI, serta atur warna, nama bot, pesan sambutan, dan batas rate limit.

---

## 8. Panduan Deployment (Vercel + Cloud MySQL)

1. Gunakan MySQL Cloud (misalnya TiDB Serverless atau Aiven MySQL) dan salin URL koneksinya.
2. Di dashboard **Vercel**, hubungkan repository GitHub `addinsalim/rumahmanusiadamai`.
3. Isi Environment Variables di Vercel: `DATABASE_URL`, `AUTH_SECRET`, `GEMINI_API_KEY` (dan `SMTP_*` / `AUTH_GOOGLE_*` bila sudah siap).
4. Jalankan `npx prisma migrate deploy` dan `npm run db:seed` terhadap database cloud tersebut.
5. Setelah live, klik **"Sinkron & Index Ulang Website"** di `/admin/chatbot`.
