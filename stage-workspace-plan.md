# Plan Pemisahan Panggung (*Stage*) vs Ruang Kerja (*Workspace*)

> **Diperbarui:** 25 Desember 2026  
> **Tujuan:** Membuat seluruh aplikasi terasa seperti game motorsport (*F1 Manager / Gran Turismo / siaran F1 TV*) tanpa membuat layar manajemen menjadi melelahkan.  
> **Di luar cakupan:** **Area Pembalap** (`DriversContractTab.jsx` & `TeamAcademyTab.jsx`) dipegang kolaborator.

---

## 1. Peta Pembagian Zona (Team Principal)

| Zona | Halaman / Momen | Karakter Utama |
|---|---|---|
| **Panggung (*Stage*)** | • **Main Menu** (`MainMenuPage`, `RolePickerPanel`)<br>• **Overview Hero** (`TeamWeekendStrip`)<br>• **Momen Balapan** (Lampu Start, Banner Bendera/SC, `PostRaceSummary` / Podium) | Dramatis, *eye-catching*, visual mobil/sirkuit jadi bintang, tipografi besar, CTA menonjol, animasi masuk 1× yang *snappy*. |
| **Ruang Kerja (*Workspace*)** | • **Area Lab** (`RdWorkbenchTab`, `CustomerPartsPanel`, `DesignDiagnosisCard`)<br>• **Kontrol Live Race** (Timing Tower, Pit Wall, Strategi)<br>• **Side Area** (`Klasemen & Spek`, `Sponsor`, `Politik`, `Finance`) | Tenang, bersih, cepat dipindai, minim gangguan visual, fokus pada angka (`tabular-nums`) dan kecepatan klik. |

---

## 2. Kontrak Visual: Pisahkan Keluarga Class

Selama semua halaman memakai `.rm-card` yang sama, gaya panggung dan ruang kerja akan selalu bertabrakan. Pisahkan secara tegas menjadi **2 keluarga class**:

### Keluarga Panggung (`.rm-stage-*`)
- **Latar:** `#0b0b10` + tekstur diagonal halus + *radial spotlight* warna tim (`--thq-team-accent`).
- **Frame:** sudut asimetris `2px 14px 2px 2px`, border tipis `1px`, aksen `border-top: 2px` warna tim.
- **Tipografi:** `--font-display` uppercase (`26px–38px`), watermark angka besar (`OVR` / posisi), CTA utama tinggi `44px`.
- **Gerak:** *entrance sweep* 1× (~650ms) atau transisi dramatis saat ganti momen — **tanpa animasi idle goyang/melayang**.

### Keluarga Ruang Kerja (`.rm-work-panel`)
- **Latar:** flat `#12121a` (elevated `#191922`), **tanpa gradient, blur, atau drop shadow**.
- **Frame:** `border-radius: 2px`, border merata `1px solid rgba(255, 255, 255, 0.08)`, **nol `border-left: 3px`**.
- **Header:** uppercase `12px–13px` + `border-bottom: 1px solid rgba(255, 255, 255, 0.07)`.
- **Aksen warna:** `#E10600` dibatasi maksimal 1–2 titik per layar (CTA utama, status kritis, atau indikator tab aktif).

---

## 3. Urutan Eksekusi (4 Tahap)

### Tahap 1 — Kunci Aturan & Class Dasar (`layout.css` + `design.md`)
- [x] Definisikan `.rm-stage-panel` dan `.rm-work-panel` secara resmi di `src/styles/layout.css`.
- [x] Tambahkan aturan pemisahan **Panggung vs Ruang Kerja** ke `design.md` agar fitur baru ke depan tidak kembali ke pola campuran.

### Tahap 2 — Seragamkan Semua Zona Panggung
- [x] **Main Menu** (`MainMenuPage.jsx`, `main-menu.css`): rapikan 3 detail kecil — kotak `STATUS SESI` (hapus `border-left: 3px`), chip `Belum Ada Save Data` (`border-radius: 2px`), dan kalimat deskripsi `NEW GAME`.
- [x] **Overview** (`TeamWeekendStrip.jsx` + `TeamHQPage.jsx`): jadikan hero yang sudah dibuat sebagai patokan `.rm-stage-panel`, dan rapikan kontras *Panggung di atas → Ruang Kerja di bawah*.
- [x] **Momen Balapan** (`PostRaceSummary.jsx` + lampu start/banner bendera/SC): terapkan perlakuan panggung `.rm-stage-panel` yang setara.

### Tahap 3 — Seragamkan Semua Zona Ruang Kerja
- [x] Migrasikan panel di **Area Lab** (`RdWorkbenchTab`, `CustomerPartsPanel`, `DesignDiagnosisCard`) ke `.rm-work-panel`.
- [x] Migrasikan panel kontrol **Live Race** (Timing Tower, Pit Wall, Strategi) ke `.rm-work-panel`.
- [x] Migrasikan seluruh panel **Side Area** (`Klasemen & Spek`, `Sponsor`, `Politik`, `Finance`) ke `.rm-work-panel`.
- [x] Hapus sisa `border-left: 3px`, kapsul sub-tab (`.rm-thq-tabs` → strip tajam), dan inline `style={{ ... }}` statis.

### Tahap 4 — Jembatan Transisi Antar-Zona
- [x] Pastikan dari **Panggung (`Overview`)** selalu ada jalur 1-klik yang jelas ke **Ruang Kerja** (melalui strip **Fokus Minggu Ini**) dan ke **Panggung Balapan** (melalui CTA utama).
- [x] Uji alur lengkap 1 seri GP di **desktop** & **HP (`360px–430px`)** untuk memastikan transisi *Panggung → Ruang Kerja → Panggung Balapan* terasa mulus dan konsisten.

---

## 4. Verifikasi
- [x] `npm run lint` (`oxlint`) → **0 warnings, 0 errors**.
- [x] `npm test` → seluruh test pass.
- [x] `npm run build` → sukses tanpa error.
- [x] Playtest visual desktop & mobile di `/`, `/hq?hq=team&tab=overview`, `/hq?hq=team&tab=laboratory`, Live Race, dan Side Area.

---

## Dokumen Terkait
- `design.md` — token warna & standar visual
- `audit.md` — temuan UX & jadwal 12 hari
