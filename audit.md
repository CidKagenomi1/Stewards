# Audit UX & Rencana 12 Hari — Race Manager (Team Principal)

> **Diperbarui:** 25 Desember 2026  
> **Fokus:** Pengalaman pengguna mode **Team Principal** pada 4 area yang dikerjakan sendiri: **Overview**, **Lab**, **Live Race**, dan **Side Area** (`Klasemen`, `Kontrak`, `Politik`, `Finansial`).  
> **Di luar cakupan:** **Area Pembalap** (*Drivers & Academy*) dipegang oleh teman/kolaborator sehingga tidak disentuh dalam rencana ini.

---

## Ringkasan

**Untuk pemain casual/mobile, UX aplikasi ini terasa terlalu rumit** — terutama di mode **Team Principal**.

Masalah utamanya **bukan** karena fiturnya terlalu banyak. Kedalaman manajemen motorsport justru merupakan daya tarik utama game ini. Masalah sebenarnya ada pada **cara penyajian**: terlalu banyak kedalaman teknis dan opsi manajemen ditampilkan langsung di permukaan tanpa penyaringan bertahap (*progressive disclosure*), ditambah navigasi dan gaya visual yang sebelumnya belum seragam.

---

## Temuan UX Utama

### 1. Navigasi & Struktur Tab Terlalu Banyak Level
- Mode **Team Principal** memiliki **7 tab utama** (`src/components/layout/teamHqTabs.js`): `Overview`, `Klasemen & Spek`, `Kontrak & Sponsor`, `Laboratory`, `Academy`, `Politik`, `Finance`, plus sub-tab (`Pembalap` / `Sponsor`) dan badge status di beberapa tab.
- Terlalu banyak pilihan sejajar mengaburkan hierarki fitur inti (`Overview`, `Lab`, `Live Race`) vs fitur pendukung (`Klasemen`, `Kontrak`, `Politik`, `Finance`).
- Di layar mobile, sebelumnya ada navigasi ganda (tab di dalam halaman + bottom bar). *(Sudah diperbaiki pada tahap Pra-Hari 1.)*

### 2. Area `Lab` (R&D) Terlalu Cepat Membuka Detail Teknis
- `src/pages/TeamHQ/components/RdWorkbenchTab.jsx` sangat padat dan memuat banyak istilah teknis F1 (AoA, airfoil CFD, Venturi tunnel, MGU-K harvest, SECU energy mapping, filosofi sidepod, dll.).
- **Temuan penting di kode:** Toggle **`Standar` | `Advance`** (`rdMode`) **sebenarnya sudah ada** di `RdWorkbenchTab.jsx` dan memakai registry `RD_STANDARD_PRESETS_BY_DEPT` di `src/engine/rdDesignEngine.js`.
  - `engine`: **sudah terisi** (`ENGINE_STANDARD_PRESETS`).
  - `aero`, `chassis`, `system`, `reliability`: **masih `null`**.
- Akibatnya, tombol `Standar | Advance` saat ini hanya muncul di departemen **Engine**; di departemen lain pemain langsung berhadapan dengan tampilan *Advance* penuh. **Solusinya bukan membuat tombol baru, melainkan melengkapi & mengasah mode yang sudah ada.**

### 3. Alur *Next Action* Kurang Menonjol di `Overview`
- Halaman `Overview` (`src/pages/TeamHQ/TeamHQPage.jsx`) memuat banyak kartu, KPI, dan status sekaligus dengan bobot visual serupa.
- Pemain membutuhkan jawaban cepat atas satu pertanyaan utama: ***"Sekarang aku harus ngapain sebelum lanjut ke GP berikutnya?"*** *(Sudah diperbaiki pada Hari 1–3 dengan strip Fokus Minggu Ini & perombakan panel bawah hero `.rm-ov-*`.)*

### 4. Bahasa Navigasi Campur Aduk (Indonesia + Inggris)
- Label navigasi mencampur bahasa Inggris dan Indonesia (`Overview`, `Klasemen & Spek`, `Kontrak & Sponsor`, `Laboratory`, `Academy`, `Politik`, `Finance`), bahkan menggunakan dua istilah berbeda untuk konsep yang sama antar mode (`Finansial` vs `Finance`).
- Gunakan satu aturan bahasa yang konsisten (satu konsep = satu istilah), dengan pengecualian istilah motorsport internasional yang memang lazim (mis. *Race Week*, *Scrutineering*, *DRS*). *(Inkonsistensi `Finance` → `Finansial` sudah diseragamkan pada Hari 10.)*

---

## Sudah Dikerjakan (Pra-Hari 1)

Fondasi visual & navigasi yang sudah diselesaikan sebelum memulai Hari 1:
- [x] **Naikkan lantai ukuran font** di `src/styles/*.css` (212 deklarasi: `9px` → `11px`, `10px` → `11px`, `11px` → `12px`).
- [x] **Bersihkan `box-shadow`, `backdrop-filter`, & pill** agar lebih selaras dengan karakter *flat carbon* di `design.md` (`dashboard.css` & `regulations.css`: `blur = 0`).
- [x] **Ekstrak 146 inline `style={{ ... }}` statis** ke class utilitas `.rm-u-*` di `dashboard.css` (`TeamsPage`: 136 → 81, `FinancePage`: 112 → 48, `RdWorkbenchTab`: 104 → 77).
- [x] **Hapus blok tab mobile ganda** di `TeamHQPage.jsx` (`#rm-thq-tabs-anchor` / `.rm-thq-tabs--mobile-only`).
- [x] **Upgrade *bottom bar* mobile** di `Navbar.jsx` & `layout.css` (indikator garis merah atas `2px`, `border-radius: 0`, dan titik merah alert di tombol **`Menu`** untuk notifikasi `!` tab sekunder).
- [x] **Ganti semua kapsul *liquid-glass* & kapsul penuh** di Sidebar, Topbar Laboratory, dan Main Menu ke gaya **Opsi 3 — Minimalist Pit-Wall** (tanpa kotak, strip merah vertikal / garis bawah merah tajam).

---

## Jadwal Perbaikan UX 12 Hari — Fokus Team Principal

Pembagian 3 hari per area sesuai tanggung jawab pengerjaan (**Area Pembalap / Drivers & Academy** tidak disentuh):

### Hari 1–3 — Area Overview *(Eye-Catching & Pintu Masuk — Selesai)*
Tujuan: begitu membuka game, layar langsung terasa kuat secara visual, fokus, dan jelas harus melakukan apa.
- [x] **Hari 1:** Perkuat bagian atas `Overview` menjadi *Broadcast Pit-Wall Stage* (`.rm-stage-surface`, bingkai asimetris `2px 16px 2px 2px`, spotlight warna tim, tekstur garis halus, siluet mobil WebP + entrance sweep 1×, watermark `OVR`, dock telemetri 4 kolom / 2×2 mobile).
- [x] **Hari 2:** Tambah **Checklist Fokus Minggu Ini (*Next Action*)** (slot R&D kosong, `Setup Mobil`, konferensi pers menunggu, slot sponsor, kursi pembalap kosong) + satu tombol CTA utama menuju **Race Week / Live Race**.
- [x] **Hari 3:** Pisahkan **Layar Panggung** vs **Layar Kerja** (`.rm-work-surface` + divider `Ruang Kerja Tim`), rombak panel bawah hero ke layout datar anti-admin-dashboard (`.rm-ov-*`: strip spek 4 kolom, panel terpadu `Garasi Pembalap` + `Kepercayaan Dewan` bar tipis `3px` + `Laporan GP Terakhir`, `Integritas Paddock` ringkas, `Ringkasan Markas`), buat `CarSetupCard` *collapsible* 1 baris secara default, hapus `border-left: 3px` & inline style statis di `TeamHQPage.jsx`, serta poles `PressConferencePopCard.jsx`.

### Hari 4–6 — Area Lab *(R&D & Pengembangan Mobil — Ditunda)*
Tujuan: tetap dalam bagi fans F1, tetapi ramah bagi pemain baru dengan **mengasah toggle `Standar | Advance` yang sudah ada** (bukan membuat tombol baru). *(Ditunda sengaja untuk perencanaan & pemilihan fitur terpisah; perubahan sementara sudah di-revert selektif.)*
- [ ] **Hari 4:** Lengkapi `RD_STANDARD_PRESETS_BY_DEPT` di `src/engine/rdDesignEngine.js` untuk **`aero` & `chassis`** (mis. 3–4 paket jelas: *High Downforce*, *Low Drag*, *Balanced*, *Tyre Saver*) sehingga toggle `Standar | Advance` muncul di departemen paling sering dibuka.
- [ ] **Hari 5:** Lengkapi `RD_STANDARD_PRESETS_BY_DEPT` untuk **`system` & `reliability`**, pastikan perilaku `Standar` / `Advance` konsisten di semua departemen, dan simpan preferensi mode pemain di `localStorage`.
- [ ] **Hari 6:** Asah kartu mode `Standar` agar cepat dibaca (nama paket, 1 baris fungsi, 2–3 angka dampak utama) + perjelas perbandingan **Riset Sendiri vs Beli Part (*Supply Market*)** di `CustomerPartsPanel.jsx` & `DesignDiagnosisCard.jsx`.

### Hari 7–9 — Area Live Race *(Race Week & Pit Wall — Ditunda)*
Tujuan: momen balapan terasa tegang, cepat dibaca, dan nyaman dikendalikan di desktop maupun HP. *(Ditunda sengaja untuk perencanaan & pemilihan fitur terpisah; perubahan sementara sudah di-revert selektif.)*
- [ ] **Hari 7:** Rapikan transisi alur pra-balapan (`Overview` → `Car Setup` → Kualifikasi → Start GP) agar mengalir satu arah dengan posisi CTA yang konsisten.
- [ ] **Hari 8:** Perjelas hierarki layar **Live Race** (`LiveRaceControl.jsx`: timing tower, kondisi ban, gap, dan perintah pit wall) supaya tidak penuh sesak terutama di layar HP.
- [ ] **Hari 9:** Poles layar **Post-Race Summary** (`PostRaceSummary.jsx`) agar hasil balapan, perubahan poin, dan dampaknya ke tim mudah dipahami lalu cepat lanjut ke minggu berikutnya.

### Hari 10–12 — Side Area (`Klasemen`, `Kontrak`, `Politik`, `Finansial`) & Final Polish
Tujuan: semua fitur pendukung seragam, rapi, dan tidak mencuri fokus dari 3 area utama.
- [x] **Hari 10:** Seragamkan bahasa label navigasi (`Finance` → `Finansial` di `teamHqTabs.js` & `MODULE_HEADERS`, selaras dengan `Navbar.jsx`) dan ubah sub-tab `.rm-thq-tabs` / `.rm-thq-tab-btn` ke strip tajam Pit-Wall (tanpa mengubah menu Area Pembalap/Academy teman).
- [x] **Hari 11:** Rollout **Hairline Panel**, hapus seluruh `border-left: 3px` & `rm-card-featured`, dan kuras inline `style={{}}` statis di seluruh 6 file Side Area (`StandingsSpecsPage`: 1→0, `StandingsPage`: 2 dinamis, `CarDriverSpecsPage`: 39→1 dinamis, `TeamSponsorsTab`: 25→0, `PoliticsGreyAreaTab`: 80→5 dinamis + urutan section Konferensi Pers → Kepatuhan & Grey Area → Lobi Regulasi → Protes Rival + `<Icon name="check" />`, `FinancePage`: 48→0).
- [ ] **Hari 12:** Playtest penuh 1–2 seri GP (`Overview` → `Lab` → `Live Race` → `Side Area`) di desktop & layar HP (360px–430px), lalu bereskan *friction* terakhir *(menunggu Area Lab & Live Race selesai).*

---

## Status Verifikasi & Referensi Terkait
- **Verifikasi terakhir:** `npm run lint` (`oxlint`: **0 warnings, 0 errors**), `npm test` (**180/180 pass**), `npm run build` (**sukses**, 38 precache entries).
- **Rincian pengerjaan per area:** `overview-plan.md`, `sidearea-plan.md`, dan `design.md`.
