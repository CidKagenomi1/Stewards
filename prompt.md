# Rencana Implementasi — Unifikasi Semua Menu ke Format *Broadcast Kinetic*

> **Referensi Desain:** [design.md](./design.md) (Bagian 1–5) & implementasi referensi [MainMenuPage.jsx](./src/pages/MainMenu/MainMenuPage.jsx) + [main-menu.css](./src/styles/main-menu.css)  
> **Tujuan:** Menerapkan bahasa visual *Broadcast Kinetic* (yang sudah dipakai pada Main Menu) secara konsisten ke **seluruh shell navigasi, menu Race Control, menu Team Principal, dan semua halaman sekunder**, tanpa mengubah logika simulasi, skema save data, atau memecah performa.

---

## 1. Elemen Inti Format *Broadcast Kinetic* yang Diterapkan Global

Agar seluruh aplikasi terasa satu kesatuan dengan Main Menu (bukan terasa seperti 2 desain berbeda setelah masuk dari `/`):

| Elemen | Standar Target Global |
| :--- | :--- |
| **Palet Terkunci** | Carbon Deep `#0B0B10` / `#0E0E14`, Carbon `#15151E`, Surface `#1C1C26` / `#1F1F2B`, Elevated `#2A2A38`, **1 aksen primer `#E10600`** (`--rm-red`). Warna semantik (`green`, `yellow`, `purple`, `blue`) hanya untuk status balap/ban/data — bukan dekorasi. |
| **Latar & Kedalaman** | Gradient karbon-merah halus di latar aplikasi (`radial-gradient` crimson lembut di kanan atas + `#0B0B10`→`#15151E`), scrim keterbacaan bersih, tanpa *drop shadow* buram berlebihan. |
| **Broadcast Rail Kiri** | Strip vertikal tipis `30px` di sisi paling kiri pada desktop (`>= 1024px`) berisi label rotasi `STEWARD`, garis vertikal `#E10600`, dan kode musim aktif (`S01`, `S02`, dst.). Pada mobile `< 640px`, berubah menjadi garis atas `3px solid #E10600`. |
| **Top Bar** | `RMLogo` (`emblem` + `wordmark`) + badge musim (`S01`), navigasi horizontal bergaya **pill (`rounded-full`)** dengan indikator titik `#E10600` pada item aktif, serta chip status ringkas (Kas, Integritas/Dewan Tim, tombol Setting & Home/Main Menu). |
| **Header Halaman** | Eyebrow kategori huruf kapital kecil (`#E10600`, tracking lebar) + judul tegas (`text-wrap: balance`) + deskripsi singkat + aksi kanan yang ringkas (maksimal 1 tombol primer `#E10600`). |
| **Kartu & Panel (*Shape Lock*)** | Sudut tegas `6px` (`border-radius: 6px`), border hairline `1px solid rgba(255, 255, 255, 0.12)`, panel utama/featured memakai aksen kiri **`3px solid #E10600`**. Tab/sub-tab & chip filter memakai **pill (`9999px`)**. |
| **Tipografi & Angka** | Semua angka perbandingan (lap, posisi, poin, OVR, anggaran, gaji, ronde) wajib `font-variant-numeric: tabular-nums`. Gunakan `…` untuk loading/placeholder, bukan `...`. |
| **Aksesibilitas & Motion** | `:focus-visible` `2px solid #E10600; outline-offset: 2px`, `touch-action: manipulation`, `overscroll-behavior: contain` pada modal/drawer/panel scroll, transisi eksplisit `<= 150ms` `cubic-bezier(0.23, 1, 0.32, 1)` (dilarang `transition: all`), patuhi `@media (prefers-reduced-motion: reduce)`, dan **0 emoji di UI chrome**. |

---

## 2. Inventaris Halaman & Menu Target

### A. Shell Global
- `src/index.css` — Token warna, radius (*shape lock*), dan aturan global `prefers-reduced-motion` / `color-scheme: dark`.
- `src/styles/layout.css` — Sistem `.rm-app-wrapper`, broadcast rail kiri `.rm-app-rail`, `.rm-header-topbar`, pill nav `.rm-top-navlink`, `.rm-page-header`, `.rm-card`, `.rm-card-featured`, mobile drawer & bottom nav.
- `src/components/layout/AppLayout.jsx` — Menambahkan **Broadcast Rail kiri** yang sinkron dengan musim & status *live race* (tanpa mengganggu `setInterval` ticker balapan).
- `src/components/layout/Navbar.jsx` — Menyatukan tampilan nav link, badge, chip status, dan drawer mobile ke gaya pill *Broadcast Kinetic*.
- `src/components/common/ConfirmModal.jsx` — Menyesuaikan sudut tegas `6px`, border kiri `3px solid #E10600`, dan tombol *shape lock*.

### B. Menu Mode Race Control
1. **Race Week** (`src/pages/Dashboard/DashboardPage.jsx`, `RaceControlHQ.jsx`, `hq/*`, `QualifyingPanel.jsx`, `LiveRaceControl.jsx`, `liveRace/*`, `PostRaceSummary.jsx`)
2. **Klasemen** (`src/pages/Standings/StandingsPage.jsx`)
3. **Sirkuit** (`src/pages/Circuits/CircuitsPage.jsx`)
4. **Regulasi** (`src/pages/Regulations/RegulationsPage.jsx` + `src/styles/regulations.css` + `components/*`)
5. **Spek** (`src/pages/CarDriverSpecs/CarDriverSpecsPage.jsx`)
6. **Grid Tim & Bursa** (`src/pages/Teams/TeamsPage.jsx`)
7. **Scrutineering** (`src/pages/Investigations/InvestigationsPage.jsx`)
8. **Finansial Liga** (`src/pages/Finance/FinancePage.jsx`)
9. **Pengaturan** (`src/pages/Settings/SettingsPage.jsx` — mode in-game & mode `/menu-settings`)

### C. Menu Mode Team Principal (7 Menu)
1. **Overview** (`src/pages/TeamHQ/TeamHQPage.jsx` + `TeamWeekendStrip.jsx` + `DesignDiagnosisCard.jsx`)
2. **Klasemen & Spek** (`src/pages/TeamPrincipal/StandingsSpecsPage.jsx` — wrapper sub-tab)
3. **Kontrak & Sponsor** (`DriversContractTab.jsx` + `TeamSponsorsTab.jsx`)
4. **Laboratory** (`CarSetupCard.jsx` + `RdWorkbenchTab.jsx` + `CustomerPartsPanel.jsx` + visualizer aero/wing/sidepod)
5. **Academy** (`TeamAcademyTab.jsx`)
6. **Politik** (`PoliticsGreyAreaTab.jsx`)
7. **Finance** (tab Finance di `TeamHQPage.jsx` + tautan `FinancePage.jsx`)

---

## 3. Tahapan Pengerjaan Teliti

### Fase 0 — Baseline & Audit Token
1. Jalankan baseline check: `npm run lint` dan `npm run test`.
2. Audit `src/index.css` & `src/styles/layout.css` untuk menginventarisasi:
   - Semua penggunaan `transition: all`
   - Semua penggunaan radius campuran di luar skala (`2px` / `4px` / `6px` / `9999px`)
   - Semua gradasi biru/ungu/dekoratif non-brand yang bertentangan dengan `design.md`
   - Emoji yang tersisa di UI chrome (heading, label tombol, tab, badge).
3. Pastikan file `src/styles/main-menu.css` dijadikan rujukan token (tanpa duplikasi CSS).

### Fase 1 — Unifikasi Design System & App Shell (`Broadcast Kinetic Shell`)
1. **Token Shared (`src/index.css`):**
   - Tambahkan token terstandar dari format Main Menu:
     - `--rm-carbon-deep: #0b0b10`
     - `--rm-rail-width: 30px`
     - `--rm-radius-card: 6px`
     - `--rm-radius-pill: 9999px`
     - `--rm-ease-out: cubic-bezier(0.23, 1, 0.32, 1)`
   - Pastikan `:root` dan `.theme-grandprix-dark` tetap konsisten dan `color-scheme: dark` aktif.
2. **Shared Kinetic Component Styles (`src/styles/layout.css`):**
   - Pindahkan atau sinkronkan gaya reusable dari `main-menu.css` ke `layout.css`:
     - `.rm-app-rail` (rail vertikal kiri `30px`, teks `STEWARD` + bar merah + kode `S{season}` atau `LIVE` saat balapan)
     - `.rm-top-navlink` bergaya **pill** dengan dot `#E10600` saat `.active`
     - `.rm-page-header` dengan dukungan eyebrow merah `.rm-page-eyebrow`
     - `.rm-card` (`border-radius: 6px`, border hairline `1px solid rgba(255,255,255,0.12)`)
     - `.rm-card-featured` (`border-radius: 6px`, `border-left: 3px solid var(--rm-red)`)
     - `.rm-thq-tabs` / `.rm-thq-tab-btn` bergaya **pill** (`9999px`) dengan indikator dot merah saat aktif
     - `.rm-btn-primary`, `.rm-btn-outline`, `.rm-btn-ghost`, `.rm-btn-danger` dengan transisi eksplisit & `:focus-visible`.
   - Tambahkan background atmosferik karbon-crimson halus pada `.rm-app-wrapper` (tanpa mengganggu keterbacaan tabel/angka).
   - Pada mobile `< 640px`: sembunyikan `.rm-app-rail`, tampilkan strip atas `3px solid #E10600`, pastikan tidak ada overflow horizontal.
3. **Update `src/components/layout/AppLayout.jsx`:**
   - Tambahkan `<aside className="rm-app-rail" aria-hidden="true">` yang menampilkan `STEWARD` + bar `#E10600` + `S{season}` (atau `LIVE` saat `isRacing`).
   - Pastikan ticker live race `setInterval` di `AppLayout` tetap berjalan utuh tanpa perubahan perilaku.
4. **Update `src/components/layout/Navbar.jsx`:**
   - Tambahkan badge musim (`S{season}`) di samping logo brand agar seragam dengan top bar Main Menu.
   - Rapikan urutan & spacing chip Kas / Dewan Tim / Setting / Home agar nyaman di desktop (`1280px–1920px`) dan laptop (`1024px–1279px`).
   - Rapikan drawer mobile (`overscroll-behavior: contain`, heading section jelas, tombol `Kembali ke Main Menu` konsisten).

### Fase 2 — Standarisasi Halaman *Race Control*
1. **Race Week (`DashboardPage.jsx`, `RaceControlHQ.jsx`, `hq/*`):**
   - Terapkan eyebrow + header ringkas, kartu `6px` + aksen kiri merah pada kartu sesi berikutnya & kontrol utama.
   - Pastikan `QualifyingPanel`, `LiveRaceControl`, dan `PostRaceSummary` mempertahankan mode `.theme-grandprix-dark` (lebih dalam `#0B0B10`) dengan keterbacaan `tabular-nums` maksimal pada `LiveTimingTower`.
2. **Klasemen (`StandingsPage.jsx`):**
   - Rapikan sub-tab (`Pembalap`, `Konstruktor`, `Kalender`) ke gaya pill, progress bar musim aksen `#E10600`, tabel hairline tanpa shadow buram.
3. **Sirkuit (`CircuitsPage.jsx`):**
   - Samakan kartu sirkuit, filter kategori/region (pill), dan modal/panel ekspansi ke format kartu `6px` + border kiri merah untuk sirkuit terpilih.
4. **Regulasi (`RegulationsPage.jsx` & `src/styles/regulations.css`):**
   - Sinkronkan tab kategori regulasi (`AeroChassisTab`, `PowertrainTab`, `FinanceBoPTab`, `SportingTab`) ke pill nav dan panel `RegulationTelemetryPanel` ke aksen broadcast `#E10600`.
5. **Spek (`CarDriverSpecsPage.jsx`):**
   - Samakan strip telemetri dan `OptionCardGroup` ke kartu `6px` dengan state aktif border kiri `#E10600`.
6. **Tim & Bursa (`TeamsPage.jsx`), Scrutineering (`InvestigationsPage.jsx`), Finansial (`FinancePage.jsx`):**
   - Samakan page header, filter chip, badge status, dan tabel transaksi/sidang.
7. **Pengaturan (`SettingsPage.jsx`):**
   - Pastikan tampilan **in-game** (`/settings`) dan **standalone dari Main Menu** (`/menu-settings`) sama-sama menggunakan format *Broadcast Kinetic* (termasuk broadcast rail kiri & latar karbon-crimson pada `/menu-settings`).

### Fase 3 — Standarisasi 7 Menu *Team Principal*
1. **Overview (`TeamHQPage.jsx` & `TeamWeekendStrip.jsx`):**
   - Samakan `TeamWeekendStrip` sebagai panel hero ringkas (`border-left: 3px solid #E10600`), KPI strip `tabular-nums`, dan hilangkan tab duplikat berlebihan jika sudah tersinkron di `Navbar`.
2. **Klasemen & Spek (`StandingsSpecsPage.jsx`):**
   - Terapkan eyebrow `TEAM PRINCIPAL`, sub-tab pill (`Klasemen` | `Spek & Karakteristik`), dan pastikan tidak ada header ganda.
3. **Kontrak & Sponsor (`DriversContractTab.jsx`, `TeamSponsorsTab.jsx`):**
   - Samakan sub-tab pill (`Kontrak Pembalap` | `Sponsor Tim`), kartu pembalap/sponsor `6px` dengan aksen kiri warna tim atau `#E10600` saat aktif.
4. **Laboratory (`CarSetupCard.jsx`, `RdWorkbenchTab.jsx`, `CustomerPartsPanel.jsx`):**
   - Jadikan `Laboratory` konsisten dengan tampilan *Broadcast Kinetic* termasuk bingkai viewport 3D `F1CarViewport` yang selaras dengan `MainMenuHero.jsx`.
5. **Academy (`TeamAcademyTab.jsx`), Politik (`PoliticsGreyAreaTab.jsx`), Finance:**
   - Samakan kartu prospek, meteran kecurigaan paddock, tombol konferensi pers, dan buku besar transaksi tim ke *shape lock* & palet terkunci.

### Fase 4 — Audit `ui-taste` & `web-design-guidelines` + Pembersihan
1. Cari dan ganti seluruh:
   - `transition: all` → daftar properti spesifik (`background-color`, `border-color`, `color`, `transform`, `opacity`).
   - `outline: none` tanpa pengganti → `:focus-visible` `2px solid var(--rm-red)`.
   - Teks `...` → `…`.
   - Emoji di Chrome UI (judul/tombol/tab) → `Icon.jsx`.
   - Warna gradasi dekoratif liar (ungu/biru neon non-status) → neutral carbon + `#E10600`.
2. Pastikan semua animasi/sweep (termasuk `.rm-header-topbar::after` sweep) berhenti saat `prefers-reduced-motion: reduce`.
3. Periksa semua modal (`ConfirmModal`, `DriverDetailModal`, `RaceResultModal`, `SeasonArchiveModal`, `ScheduleEditorModal`) memiliki `overscroll-behavior: contain`, `role="dialog"`, dan tombol tutup ber-`aria-label`.

### Fase 5 — Verifikasi Menyeluruh
1. **Otomatis:**
   - `npm run lint` → wajib **0 warnings, 0 errors**.
   - `npm run test` → seluruh **173+ tests** wajib lulus.
   - `npm run build` → bundle produksi & PWA precache bersih.
2. **Visual & Interaktif (Responsive Matrix):**
   - Desktop lebar (`1440×900`): cek broadcast rail kiri, topbar pill nav tanpa terpotong/wrap aneh, hero framing.
   - Laptop/Tablet (`1024×768` & `768×1024`): cek transisi ke drawer/scroll nav horizontal tanpa overflow.
   - Mobile (`390×844` / `360×800`): cek topbar ringkas, strip merah atas `3px`, bottom tab bar tidak menutupi konten, `touch-action` nyaman.
   - Transisi alur: `Main Menu → Save Game / New Game (RC & TP) → semua menu → Setting → kembali ke Main Menu`.

---

## 4. Guardrails (Yang Tidak Boleh Diubah)
- Jangan mengubah logika engine simulasi (`src/engine/*`) atau struktur persistensi save (`race_manager_save`).
- Jangan menghapus atau memutus background ticker `liveRace` di `AppLayout.jsx`.
- Jangan mengubah kontrak komponen yang diuji oleh unit test di `tests/*.test.js`.
- Jangan menambah dependency npm baru.
- Kerjakan per fase agar setiap perubahan mudah ditinjau, di-lint, dan di-rollback bila perlu.

---

## 5. Kriteria Selesai (*Definition of Done*)
- [ ] Seluruh halaman in-game (Race Control & Team Principal) dan `/menu-settings` memiliki satu bahasa visual *Broadcast Kinetic* yang selaras dengan Main Menu.
- [ ] Broadcast rail kiri, topbar pill nav, kartu `6px` + aksen kiri `#E10600`, dan `tabular-nums` diterapkan konsisten.
- [ ] Nol `transition: all`, nol emoji di chrome UI, dan semua kontrol interaktif mendukung `:focus-visible` serta `prefers-reduced-motion`.
- [ ] `npm run lint`, `npm run test`, dan `npm run build` lulus tanpa error maupun warning baru.
- [ ] Tidak ada horizontal overflow pada `360px`, `768px`, `1024px`, dan `1440px`.
