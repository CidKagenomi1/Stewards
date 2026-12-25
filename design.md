# 🏁 Race Manager — Motorsport Telemetry Design System (`design.md`)

> **Versi:** 3.0.0  
> **Status:** Active Standard (Single Source of Truth)  
> **Tujuan:** Menetapkan standar antarmuka **Motorsport Carbon Dark + Racing Red** (*Broadcast Telemetry System*) untuk aplikasi manajemen kejuaraan balap & direktur lomba (*Motorsport Commissioner & Race Director*) di berbagai lini balapan, dengan struktur garis batas tajam, kontras tinggi WCAG AA/AAA, dan keterbacaan telemetri tingkat siaran resmi.

---

## 1. Filosofi Estetika: *Motorsport Carbon Dark & Precision Telemetry Borders*

### 1.1 Tema Utama: *Carbon Dark (`#15151E`) & Racing Red (`#E10600`)*
Race Manager menerapkan tampilan gelap karbon berstandar *pit-wall broadcast* secara konsisten di seluruh modul manajemen dan balapan:

1. **Mode Manajemen Liga (`.theme-motorsport-carbon` / `:root`):**
   - **Canvas Background (`--rm-carbon`):** `#15151E` — Hitam karbon khas dunia balap yang nyaman untuk sesi manajemen data panjang.
   - **Surface / Card (`--rm-surface`):** `#1F1F2B` — Panel dan kartu modul dengan kontras lapisan yang bersih.
   - **Elevated / Row (`--rm-elevated`):** `#2A2A38` — Input form, baris aktif, dan chip metrik.
   - **Primary Accent (`--rm-red`):** `#E10600` (hover `#FF1E17`, pressed `#B80500`) — CTA primer, garis topbar, indikator tab aktif, dan penekanan kartu hero.

2. **Mode Sesi Balap Intens (`.theme-grandprix-dark`):**
   - **Penerapan:** Otomatis aktif saat sesi Grand Prix berlangsung (`liveRace.isRacing === true`).
   - **Karakter:** Memperdalam canvas ke `#0E0E14` (`--clr-bg-primary`) dan permukaan ke `#15151E` (`--clr-bg-card`) agar layar telemetri *pit-wall* terasa lebih fokus dan tajam saat mengawasi balapan.

---

### 1.2 Arsitektur Garis Batas (*Signature Motorsport Border System*)
Berbeda dari gaya kartu SaaS generik dengan bayangan lembut dan keempat sudut membulat besar, Race Manager menggunakan struktur garis presisi ala grafis siaran TV balap internasional:
- **Flat Architectural Depth:** Kartu dan panel tidak memakai *drop shadow* buram (`--shadow-card: none`). Kedalaman dibentuk murni dari pemisahan warna permukaan (`#15151E` vs `#1F1F2B` vs `#2A2A38`) dan garis batas tegas.
- **Hairline Carbon Borders:** Garis batas internal dan divider tabel menggunakan `1px solid #38383F` (`--rm-border-hairline`) dan `1px solid #52525C` (`--rm-border-strong`) saat hover.
- **Asymmetric Corner & Top-Right Frame:**
  - `--rm-radius-sharp`: `2px` (baris list, tag mikro, strip tim).
  - `--rm-radius-control`: `4px` (tombol, input, select).
  - `--rm-radius-corner`: `16px` (sudut lengkung tunggal kanan-atas untuk panel/kartu unggulan).
  - `--rm-border-width-accent`: `3px` (garis strip merah `#E10600` pada topbar & seksi utama).

---

### 1.3 Standar Warna Status Siaran & Ban (*Broadcast Timing & Tyre Tokens*)
Seluruh warna status balapan mematuhi kontras tinggi di atas latar karbon `#15151E` / `#1F1F2B`:
- **Green (`--clr-status-green: #00D26A`):** *Green Flag*, transaksi pemasukan, lisensi aktif, lintasan bersih.
- **Yellow (`--clr-status-yellow: #FFD100`):** *Yellow Flag*, *Virtual Safety Car (VSC)*, kompon ban Medium, highlight peringkat/poin.
- **Red (`--clr-status-red: #FF3B30` / `--rm-red: #E10600`):** *Red Flag*, *Safety Car*, kasus kritis scrutineering, pengeluaran/denda.
- **Purple (`--clr-status-purple: #B138DD`):** Rekor sektor / *Fastest Lap* / status elit.
- **Blue (`--clr-status-blue: #0090FF`):** Informasi regulasi, kompon ban Wet, kondisi cuaca basah.
- **Kompon Ban (Standar Balap):**
  - **Soft:** `--clr-tyre-soft` (`#E10600`)
  - **Medium:** `--clr-tyre-medium` (`#FFD100`)
  - **Hard:** `--clr-tyre-hard` (`#FFFFFF`)
  - **Wet:** `--clr-tyre-wet` (`#0090FF`)

---

## 2. Matriks Token CSS Variabel (`src/index.css`)

| Token CSS | Nilai Default (`.theme-motorsport-carbon`) | Nilai Live GP (`.theme-grandprix-dark`) | Peran Semantik |
| :--- | :--- | :--- | :--- |
| `--rm-red` / `--clr-accent` | `#E10600` | `#E10600` | Aksen primer balap, CTA utama, border aktif |
| `--clr-bg-primary` | `#15151E` | `#0E0E14` | Latar dasar aplikasi |
| `--clr-bg-surface` / `--clr-bg-card` | `#1F1F2B` | `#15151E` | Topbar, kartu modul, tabel timing |
| `--clr-bg-elevated` | `#2A2A38` | `#1F1F2B` | Input form, chip metrik, baris list |
| `--clr-border-subtle` | `#38383F` | `#2C2C38` | Garis rambut `1px` pemisah kartu & tabel |
| `--clr-border-strong` | `#52525C` | `#52525C` | Border hover & pembatas panel aktif |
| `--clr-heading` | `#FFFFFF` | `#FFFFFF` | Judul halaman, nama pembalap, angka utama |
| `--clr-text-primary` | `#F3F3F6` | `#F3F3F6` | Teks isi, opsi form, baris tabel |
| `--clr-text-secondary` | `#B4B4C0` | `#B4B4C0` | Deskripsi regulasi, label pendamping |
| `--clr-text-muted` | `#8B8B99` | `#8B8B99` | Caption, unit waktu, placeholder |
| `--clr-amber` | `#FFD100` | `#FFD100` | Highlight telemetri, VSC, peringkat |

---

## 3. Tipografi & Keterbacaan (*High-Legibility Telemetry Typography*)
1. **`Orbitron` (`--font-display`):** Logo "RACE MANAGER", judul halaman utama, dan header resmi kejuaraan.
2. **`Rajdhani` (`--font-heading`):** Judul kartu, tab, label tombol, angka lap `MM:SS`, posisi `P1..P12`, dan nominal finansial dengan `font-feature-settings: 'tnum' 1`.
3. **`Inter` (`--font-body`):** Teks regulasi, laporan scrutineering, tabel, dan formulir dengan `'cv05' 1, 'cv11' 1, 'tnum' 1`.
4. **Aksesibilitas Fokus:** Semua elemen interaktif menampilkan `:focus-visible` dengan `outline: 2px solid var(--rm-red); outline-offset: 2px;`.

---

## 4. Hierarki Tombol & Komponen
1. **Primary Button (`.rm-btn-primary`):** Latar `--rm-red` (`#E10600`), teks `#FFFFFF`, hover `#FF1E17`, sudut tajam `--rm-radius-control` (`4px`). Maksimal 1 aksi primer per pandangan utama.
2. **Secondary / Outline Button (`.rm-btn-outline`):** Latar `--clr-bg-elevated`, border `1px solid var(--clr-border-default)`, teks `--clr-text-primary`.
3. **Ghost Button (`.rm-btn-ghost`):** Transparan dengan hover halus di atas karbon.
4. **Danger Button (`.rm-btn-danger`):** Tinta merah `var(--rm-red-tint)`, border `rgba(255, 59, 48, 0.5)`, teks `var(--clr-status-red)`, hover penuh `--rm-red` teks putih.

---

## 5. Arsitektur Alur Pengguna & Main Menu (*v3.1 Flow Standard*)

### 5.1 Alur Utama Aplikasi (`Main Menu → Mode`)
Saat pertama kali dibuka, aplikasi menampilkan **Main Menu** sebagai titik masuk sebelum memisahkan pengalaman berdasarkan peran (*role*):

- **A. Main Menu**
  1. **Save Game** — Melanjutkan permainan dari *saved data* terakhir dan otomatis masuk ke mode yang tersimpan (`Race Control` atau `Team Principal`).
  2. **New Game** — Memulai musim baru dengan memilih peran:
     - **Play as Race Control** (pengelola liga / FIA).
     - **Play as Team Principal** (manajer 1 tim balap).
  3. **Setting** — Pengaturan global aplikasi (audio, tampilan, dan manajemen *save data*).
  4. **Exit** — Konfirmasi keluar dari sesi aplikasi.

- **B. As Race Control**
  1. **Race Week** (setup sirkuit/Sprint, *Qualifying*, *Live Race Control*, *Post-Race Summary*)
  2. **Klasemen** (`/standings`)
  3. **Sirkuit** (`/circuits`)
  4. **Regulasi** (`/regulations`)
  5. **Spek** (`/car-driver-specs`)
  6. **Menu Lanjutan** (Grid Tim & Bursa, Scrutineering, Finansial Liga, Pengaturan)

- **C. As Team Principal**
  1. **Overview** (ringkasan tim, *Board Confidence*, akses *Race Week* / *Pit Wall*)
  2. **Klasemen & Spek** (gabungan peringkat liga & perbandingan spesifikasi mobil/pembalap)
  3. **Kontrak & Sponsor** (gabungan manajemen kontrak pembalap & kontrak sponsor tim)
  4. **Laboratory** (pengembangan R&D, diagnosis performa, preview 3D & setup mobil)
  5. **Academy** (pembinaan pembalap junior tim)
  6. **Politik** (kepatuhan regulasi, *grey area*, lobi, dan konferensi pers)
  7. **Finance** (kas tim, mutasi anggaran, dan *cost cap*)

---

### 5.2 Standar Layout & Visual Main Menu (*Broadcast Kinetic Format*)
Main Menu menggunakan format tata letak layar penuh bergaya *broadcast* gelap dengan palet terkunci **Carbon Dark (`#0B0B10` / `#15151E`)** + **Racing Red (`#E10600`)**:

- **Vertical Broadcast Rail (Kiri Paling Luar):** Strip tipis `28px–32px` berlapis `#0B0B10` dengan aksen garis vertikal `#E10600` dan teks rotasi (`STEWARD` / musim aktif).
- **Top Bar:** Lockup logo **STEWARD** + badge musim di kiri atas; *chip* status *save slot* aktif (slot, ronde, peran) di kanan atas.
- **Kolom Menu Kiri:**
  - **Item Primer Besar** (`Save Game`, `New Game`) dengan highlight **pill (`border-radius: 9999px`)**, indikator titik merah `#E10600`, dan border putih halus saat aktif/hover.
  - Garis pemisah tipis (`1px solid rgba(255, 255, 255, 0.15)`).
  - **Item Sekunder Ringkas** (`Setting`, `Exit`).
  - **Teks Deskripsi Kontekstual** tepat di bawah daftar menu yang berubah mengikuti item yang di-hover/dipilih.
- **Area Visual Hero (Kanan):** Latar pita kinetik merah gelap yang meredup ke karbon di sisi kiri (*readability scrim*), dengan bingkai area hero kanan disiapkan untuk render **3D F1 Car (`Three.js`)** atau *key art* tim pilihan.
- **Bottom Bar:**
  - **Kiri bawah:** Kartu ringkas **Status Sesi** (`#15151E`, sudut `6px`, aksen kiri `3px solid #E10600`).
  - **Kanan bawah:** Petunjuk navigasi keyboard (`↑↓` Navigasi, `ESC` Kembali, `ENTER` Pilih).

### 5.3 Aturan Konsistensi & Anti-Slop Main Menu
- **Satu Aksen Terkunci:** Hanya `#E10600` (tanpa campuran gradasi biru/ungu/kuning dekoratif).
- **Satu Keluarga Netral:** Cool carbon grey (`#0B0B10`, `#15151E`, `#1F1F2B`, `#38383F`).
- **Shape Lock:** *Pill* (`9999px`) khusus item navigasi Main Menu; sudut tegas (`4px–6px`) untuk kartu status dan pilihan *role*.
- **Tanpa Emoji di Chrome UI:** Gunakan ikon SVG garis bersih.
- **Interaksi & Aksesibilitas:** Wajib mendukung navigasi keyboard penuh (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`), fokus terlihat (`:focus-visible`), transisi ringkas (`<= 150ms`, `cubic-bezier(0.23, 1, 0.32, 1)`), serta mematuhi `prefers-reduced-motion`.

---

## 6. Arsitektur 2 Zona: Panggung (*Stage*) vs Ruang Kerja (*Workspace*)

Untuk menjaga pengalaman seperti game motorsport sekaligus nyaman saat mengelola data, seluruh permukaan antarmuka dibagi menjadi **dua keluarga class resmi** di `src/styles/layout.css`:

### 6.1 Peta Pembagian Zona
| Zona | Cakupan Halaman / Momen | Karakter Utama |
| :--- | :--- | :--- |
| **Panggung (*Stage*)** | **Main Menu** (`MainMenuPage`, `RolePickerPanel`), **Overview Hero** (`TeamWeekendStrip`), **Momen Balapan** (lampu start, banner bendera/SC, `PostRaceSummary` / podium) | Dramatis, visual mobil/sirkuit sebagai fokus utama, tipografi display besar, CTA menonjol, animasi masuk 1× yang *snappy*. |
| **Ruang Kerja (*Workspace*)** | **Area Lab** (`RdWorkbenchTab`, `CustomerPartsPanel`, `DesignDiagnosisCard`), **Kontrol Live Race** (Timing Tower, Pit Wall, Strategi), **Side Area** (`Klasemen & Spek`, `Sponsor`, `Politik`, `Finansial`) | Tenang, datar, cepat dipindai, minim gangguan visual, fokus pada angka `tabular-nums` dan kecepatan interaksi. |

### 6.2 Kontrak Class Resmi
- **Keluarga Panggung (`.rm-stage-panel`):**
  - **Latar:** `#0b0b10` + tekstur garis diagonal `-55deg` halus (`rgba(255, 255, 255, 0.016)`) + *radial spotlight* warna tim (`--thq-team-accent`, fallback `--rm-red`).
  - **Frame:** Sudut asimetris `border-radius: 2px 14px 2px 2px`, border tipis `1px solid rgba(255, 255, 255, 0.1)`, dan aksen `border-top: 2px` warna tim.
  - **Tipografi & CTA:** `.rm-stage-title` menggunakan `--font-display` uppercase (`clamp(26px, 3.2vw, 38px)`); `.rm-stage-cta` memiliki `min-height: 44px` dan `border-radius: 2px`.
  - **Gerak:** `.rm-stage-sweep` menjalankan *entrance sweep* 1× (`650ms cubic-bezier(0.23, 1, 0.32, 1)`) dan wajib menghormati `prefers-reduced-motion: reduce` — **tanpa animasi idle goyang/melayang**.
- **Keluarga Ruang Kerja (`.rm-work-panel`):**
  - **Latar:** Datar `#12121a` (varian `.rm-work-panel-elevated`: `#191922`), **tanpa gradient, blur, atau *drop shadow***.
  - **Frame:** `border-radius: 2px`, border merata `1px solid rgba(255, 255, 255, 0.08)`, `padding: 18px 20px` (`16px` pada layar `<= 600px`).
  - **Header:** `.rm-work-panel-head` dengan `border-bottom: 1px solid rgba(255, 255, 255, 0.07)` dan `.rm-work-panel-title` (`--font-heading`, `13px`, `font-weight: 800`, uppercase, `letter-spacing: 0.08em`).
  - **Aksen & Angka:** `#E10600` dibatasi maksimal 1–2 titik per layar (CTA utama, status kritis, atau indikator tab aktif); seluruh angka perbandingan memakai `tabular-nums`.

### 6.3 Aturan Anti-Campuran (*No Mixing*)
- Panel **Ruang Kerja** dilarang menggunakan `border-left: 3px`, bentuk kapsul *pill*, gradient dekoratif, atau *box-shadow* bertingkat.
- Gunakan `.rm-stage-panel` hanya untuk momen/hero panggung dan `.rm-work-panel` untuk panel operasional agar kontras antara **Panggung** dan **Ruang Kerja** tetap tegas.
- Untuk penamaan peran di UI dan dokumentasi baru, gunakan istilah **`Race Manager`** dan **`Team Manager`**.

---

*Dokumen ini merupakan pedoman resmi desain antarmuka Motorsport Carbon Dark untuk Race Manager.*
