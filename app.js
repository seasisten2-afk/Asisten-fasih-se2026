'use strict';
/* ============================================================
   SE2026 Asisten Lapangan — Main Application v1.0.0
   ============================================================ */

// ═══════════════════════════════ STATE ═══════════════════════════════════════
const State = {
  page: 'dashboard', formId: null, filter: 'all',
  search: '', currentTab: 0, autosaveTimer: null,
  searchTimer: null, fotoBase64: null,
};

const TABS = [
  { id: 'identitas', label: 'Identitas' },
  { id: 'blok1',     label: 'Blok I'   },
  { id: 'blok2',     label: 'Blok II'  },
  { id: 'blok3',     label: 'Blok III' },
  { id: 'blok4',     label: 'Blok IV'  },
  { id: 'catatan',   label: 'Catatan'  },
];

// ════════════════════════════ DOM HELPERS ════════════════════════════════════
const $  = id  => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);

function esc(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function fmtNum(n) { return Number(n).toLocaleString('id-ID'); }
function fmtDateShort(iso) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}); }
  catch { return iso; }
}
function fmtRp(val) {
  if (!val && val !== 0) return '—';
  return new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',minimumFractionDigits:0}).format(Number(val));
}
function headerBadge() {
  return '<span class="header-badge">OFFLINE</span>';
}

// ════════════════════════════ NAVIGATION ════════════════════════════════════
function navigate(page, id) {
  State.page = page;
  $$('.page').forEach(p => p.classList.remove('active'));
  $$('.nav-item[data-page]').forEach(b => b.classList.remove('active'));
  const nav = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (nav) nav.classList.add('active');
  switch (page) {
    case 'dashboard': showDashboard();      break;
    case 'list':      showList();           break;
    case 'form':      showForm(id ?? null); break;
    case 'detail':    showDetail(id);       break;
    case 'settings':  showSettings();       break;
  }
}

function setHeader(title, showBack, actionsHTML) {
  $('appTitle').textContent = title;
  $('btnBack').style.display = showBack ? 'flex' : 'none';
  $('headerActions').innerHTML = actionsHTML ?? '';
}

// ════════════════════════════ DASHBOARD ════════════════════════════════════
async function showDashboard() {
  setHeader('SE2026', false, headerBadge());
  window.scrollTo({top:0,behavior:'instant'});
  $('pageDashboard').classList.add('active');
  const all = await AppDB.getAll();
  const petani     = all.filter(r => Number(r.blok2?.luasLahan) > 0);
  const totalLahan = all.reduce((s,r) => s + (Number(r.blok2?.luasLahan)||0), 0);
  const totalAngg  = all.reduce((s,r) => s + (Number(r.blok1?.jumlahAnggota)||0), 0);
  const avgLahan   = petani.length ? Math.round(totalLahan/petani.length) : 0;
  const sudah      = all.filter(r => r.status==='sudah_input').length;
  const recent     = [...all].sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt)).slice(0,5);

  $('pageDashboard').innerHTML = `
    <div class="dashboard-page">
      <div class="stat-grid">
        ${sc('👥', all.length, 'Total Responden','')}
        ${sc('🌾', petani.length, 'Total Petani','accent-warn')}
        ${sc('📏', fmtNum(totalLahan), 'Total Luas Lahan (m²)','')}
        ${sc('👨‍👩‍👧', totalAngg, 'Total Anggota Keluarga','')}
        ${sc('📊', fmtNum(avgLahan), 'Rata-rata Lahan (m²)','accent-info')}
        ${sc('✅', sudah, 'Sudah Input FASIH','')}
      </div>
      <div class="section-header" style="margin-bottom:12px">
        <h2 class="section-title">
          <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M13 3a9 9 0 0 1 9 9h-2a7 7 0 0 0-7-7V3m4.22 14.22A8.5 8.5 0 1 1 5.64 4.93L7.05 6.34A6.5 6.5 0 1 0 15.59 15.6l1.63 1.62z"/></svg>
          Terakhir Diinput
        </h2>
        <button class="btn btn-ghost btn-sm" onclick="navigate('list')">Semua →</button>
      </div>
      <div class="card" style="margin-bottom:14px">
        ${recent.length===0
          ? `<div class="empty-state"><div class="empty-icon">📋</div><h3>Belum ada responden</h3><p>Ketuk <b>Tambah</b> di bawah untuk mulai.</p></div>`
          : recent.map(r => `
            <div class="mini-card" onclick="navigate('detail',${r.id})">
              <span class="mini-card-id">${r.respondentId}</span>
              <div class="mini-card-info">
                <div class="mini-card-name">${esc(r.identitas?.namaKK||'—')}</div>
                <div class="mini-card-date">${fmtDateShort(r.createdAt)} · ${r.status==='sudah_input'?'✓ FASIH':'Belum FASIH'}</div>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#bbb" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg>
            </div>`).join('')}
      </div>
      <div class="card" style="padding:14px">
        <p style="font-size:.72rem;font-weight:700;color:var(--c-text-sec);text-transform:uppercase;letter-spacing:.8px;margin-bottom:10px">Akses Cepat</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="btn btn-outline btn-full btn-sm" onclick="navigate('form')">➕ Tambah</button>
          <button class="btn btn-outline btn-full btn-sm" onclick="navigate('settings')">⚙️ Pengaturan</button>
        </div>
      </div>
    </div>`;
}

function sc(icon, val, label, cls) {
  return `<div class="stat-card ${cls}"><div class="stat-icon">${icon}</div><div class="stat-value">${val}</div><div class="stat-label">${label}</div></div>`;
}

// ════════════════════════════ LIST PAGE ════════════════════════════════════
async function showList() {
  setHeader('Data Responden', false,
    `<button title="Tambah" onclick="navigate('form')"><svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg></button>`);
  window.scrollTo({top:0,behavior:'instant'});
  $('pageList').classList.add('active');
  await renderList();
}

async function renderList() {
  const all  = await AppDB.getAll();
  const data = filterData(all);

  $('pageList').innerHTML = `
    <div class="list-page">
      <div class="search-bar-wrap">
        <div class="search-input-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          <input type="search" class="search-input" placeholder="Cari nama, alamat, ID..."
            value="${esc(State.search)}" oninput="handleSearch(this.value)" id="searchInput">
        </div>
        <div class="filter-chips">
          ${chip('all','Semua',all.length)}
          ${chip('petani','Petani',all.filter(r=>Number(r.blok2?.luasLahan)>0).length)}
          ${chip('belum','Belum FASIH',all.filter(r=>r.status!=='sudah_input').length)}
          ${chip('sudah','Sudah FASIH',all.filter(r=>r.status==='sudah_input').length)}
        </div>
      </div>
      <div class="respondents-list">
        ${data.length===0
          ? `<div class="empty-state">
               <div class="empty-icon">🔍</div>
               <h3>${State.search?'Tidak ditemukan':'Belum ada data'}</h3>
               <p>${State.search?`Tidak ada hasil untuk "<b>${esc(State.search)}</b>"`:'Tambah responden pertama Anda.'}</p>
               ${!State.search?`<button class="btn btn-primary" style="margin-top:16px" onclick="navigate('form')">+ Tambah</button>`:''}
             </div>`
          : data.map(r => respCard(r)).join('')}
      </div>
    </div>`;
}

function chip(key, label, count) {
  return `<button class="chip${State.filter===key?' active':''}" onclick="setFilter('${key}')">${label} <b>${count}</b></button>`;
}

function filterData(all) {
  let d = [...all];
  if (State.filter==='petani') d = d.filter(r=>Number(r.blok2?.luasLahan)>0);
  if (State.filter==='belum')  d = d.filter(r=>r.status!=='sudah_input');
  if (State.filter==='sudah')  d = d.filter(r=>r.status==='sudah_input');
  if (State.search) {
    const q = State.search.toLowerCase();
    d = d.filter(r =>
      (r.identitas?.namaKK||'').toLowerCase().includes(q) ||
      (r.identitas?.alamat||'').toLowerCase().includes(q) ||
      (r.respondentId||'').toLowerCase().includes(q)
    );
  }
  return d.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
}

function respCard(r) {
  const sudah = r.status==='sudah_input';
  return `
    <div class="resp-card">
      <div class="resp-card-inner" onclick="navigate('detail',${r.id})">
        <div class="resp-card-top">
          <span class="resp-id">${r.respondentId}</span>
          <span class="status-badge ${sudah?'sudah':'belum'}">${sudah?'✓ FASIH':'○ Belum'}</span>
        </div>
        <div class="resp-name">${esc(r.identitas?.namaKK||'—')}</div>
        <div class="resp-addr">${esc(r.identitas?.alamat||'—')}</div>
        <div class="resp-meta">
          ${r.blok1?.jumlahAnggota?`<span class="meta-pill">👥 ${r.blok1.jumlahAnggota} anggota</span>`:''}
          ${r.blok2?.luasLahan?`<span class="meta-pill">📏 ${fmtNum(r.blok2.luasLahan)} m²</span>`:''}
          ${r.blok2?.produkUtama?`<span class="meta-pill">🌱 ${esc(r.blok2.produkUtama)}</span>`:''}
          ${r.identitas?.tanggalPendataan?`<span class="meta-pill">📅 ${r.identitas.tanggalPendataan}</span>`:''}
        </div>
      </div>
      <div class="resp-card-actions">
        <button class="action-btn view" onclick="navigate('detail',${r.id})">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>Detail
        </button>
        <button class="action-btn edit" onclick="navigate('form',${r.id})">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>Edit
        </button>
        <button class="action-btn del" onclick="deleteRespondent(${r.id},'${esc(r.identitas?.namaKK||r.respondentId)}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>Hapus
        </button>
      </div>
    </div>`;
}

function handleSearch(val) {
  State.search = val;
  clearTimeout(State.searchTimer);
  State.searchTimer = setTimeout(renderList, 300);
}

function setFilter(f) { State.filter=f; renderList(); }


// ════════════════════════════ FORM HELPERS ════════════════════════════════
function fg(id, label, type, placeholder, req) {
  return `<div class="form-group">
    <label class="form-label" for="${id}">${label}${req?'<span class="req"> *</span>':''}</label>
    <input type="${type}" class="form-input" id="${id}" name="${id}" placeholder="${placeholder||''}">
  </div>`;
}
function fgArea(id, label, placeholder) {
  return `<div class="form-group">
    <label class="form-label" for="${id}">${label}</label>
    <textarea class="form-textarea" id="${id}" name="${id}" rows="3" placeholder="${placeholder||''}"></textarea>
  </div>`;
}
function radio(name, value, label, checked) {
  return `<label class="radio-label${checked?' selected':''}">
    <input type="radio" name="${name}" value="${value}"${checked?' checked':''}>
    <span class="radio-dot"></span>${label}
  </label>`;
}
function fgSelect(id, label, options) {
  return `<div class="form-group">
    <label class="form-label" for="${id}">${label}</label>
    <select class="form-select" id="${id}" name="${id}">
      <option value="">— Pilih —</option>
      ${options.map(o=>`<option value="${esc(o)}">${esc(o)}</option>`).join('')}
    </select>
  </div>`;
}
function fgRadioInline(name, label, opts, toggleId, toggleVal) {
  return `<div class="form-group">
    <label class="form-label">${label}</label>
    <div class="radio-group" data-name="${name}"${toggleId?` data-toggle="${toggleId}" data-val="${toggleVal}"`:''}>
      ${opts.map((o,i)=>radio(name,o,o,i===0)).join('')}
    </div>
  </div>`;
}
function rpInput(id, label, suffix) {
  return `<div class="form-group">
    <label class="form-label" for="${id}">${label}</label>
    <div style="position:relative">
      ${suffix?'':`<span class="input-prefix">Rp</span>`}
      <input type="number" class="form-input" id="${id}" name="${id}" placeholder="0" min="0"
        style="${suffix?`padding-right:46px`:`padding-left:46px`}">
      ${suffix?`<span class="input-prefix-end">${suffix}</span>`:''}
    </div>
  </div>`;
}

// ═══════════════════════════ FORM HTML ══════════════════════════════════════
function buildFormHTML() {
  return `
    <div class="form-tabs-bar">
      <div class="form-tabs" id="fTabs">
        ${TABS.map((t,i)=>`<button class="form-tab" id="ftab-${i}" onclick="setTab(${i})">${t.label}</button>`).join('')}
      </div>
    </div>
    <div class="autosave-bar" id="autosaveBar">
      <span class="autosave-dot"></span>
      <span id="autosaveTxt">Autosave aktif — perubahan disimpan otomatis</span>
    </div>
    <form id="respForm" autocomplete="off" onsubmit="return false">

    <!-- ── TAB 0: Identitas ── -->
    <div class="tab-panel" id="panel-0">
      <div id="idPillWrap" style="display:none;margin-bottom:14px">
        <span style="font-size:.72rem;color:var(--c-text-sec);display:block;margin-bottom:4px">ID Responden</span>
        <span class="resp-id" style="font-size:.85rem;padding:5px 14px" id="formIdPill">—</span>
      </div>
      <div class="form-section-title"><span>📋</span> Identitas Responden</div>
      ${fg('namaKK','Nama Kepala Keluarga','text','Nama lengkap','req')}
      ${fgArea('alamat','Alamat Lengkap','RT/RW, Dusun, Desa/Kel, Kecamatan')}
      ${fg('noWA','Nomor WhatsApp','tel','08xxxxxxxxxx')}
      ${fg('tanggalPendataan','Tanggal Pendataan','date','')}
      <div class="form-group">
        <label class="form-label">Foto KK / Rumah</label>
        <div class="photo-zone" id="photoZone" onclick="$('fotoInput').click()">
          <img id="photoPreview" alt="Foto KK">
          <div class="photo-placeholder">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="36" height="36"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            <span>Ketuk untuk ambil foto atau pilih dari galeri</span>
          </div>
        </div>
        <input type="file" id="fotoInput" accept="image/*" capture="environment" style="display:none" onchange="handlePhoto(this)">
        <div class="photo-actions" id="photoActions" style="display:none">
          <button type="button" class="btn btn-sm btn-danger-outline" onclick="clearPhoto()">🗑 Hapus Foto</button>
          <button type="button" class="btn btn-sm btn-outline" onclick="$('fotoInput').click()">🔄 Ganti</button>
        </div>
      </div>
      ${fgRadioInline('status','Status Input FASIH',['Belum Input FASIH','Sudah Input FASIH'])}
    </div>

    <!-- ── TAB 1: Blok I ── -->
    <div class="tab-panel" id="panel-1">
      <div class="form-section-title"><span>👨‍👩‍👧</span> Blok I — Keterangan Keluarga</div>
      ${fgRadioInline('satuKK','Apakah hanya terdapat 1 KK dalam rumah ini?',['Ya','Tidak'])}
      ${fg('jumlahAnggota','Jumlah Anggota Keluarga (termasuk KK)','number','0')}
      <div class="form-group">
        <label class="form-label">Daftar Anggota Keluarga <span style="font-weight:400;color:var(--c-text-sec);font-size:.75rem">(opsional)</span></label>
        <div class="anggota-list" id="anggotaList"></div>
        <button type="button" class="btn btn-outline btn-sm" style="margin-top:10px;width:100%" onclick="addAnggota()">
          ➕ Tambah Anggota
        </button>
      </div>
    </div>

    <!-- ── TAB 2: Blok II ── -->
    <div class="tab-panel" id="panel-2">
      <div class="form-section-title"><span>🌾</span> Blok II — Keterangan Usaha</div>
      ${fg('sejak','Sejak Kapan Usaha Dijalankan','text','Contoh: Tahun 2010, sejak menikah')}
      ${rpInput('luasLahan','Luas Lahan Usaha','m²')}
      ${fg('lokasiLahan','Lokasi Lahan','text','Nama desa / koordinat')}
      <div class="form-group">
        <label class="form-label">Status Kepemilikan Lahan</label>
        <div class="radio-group" data-name="statusLahan" style="flex-direction:column">
          ${radio('statusLahan','Milik sendiri','Milik sendiri',true)}
          ${radio('statusLahan','Sewa','Sewa')}
          ${radio('statusLahan','Bagi hasil','Bagi hasil')}
          ${radio('statusLahan','Garap milik orang lain','Garap milik orang lain')}
        </div>
      </div>
      ${fg('produkUtama','Produk Utama / Tanaman Utama','text','Contoh: Padi, Jagung, Karet, Cabai')}
      ${fgArea('tanamanSetahun','Tanaman yang Ditanam Selama 1 Tahun Terakhir','Daftar semua tanaman...')}
      ${rpInput('modal','Perkiraan Modal / Biaya Produksi per Tahun','')}
      ${rpInput('keuntungan','Perkiraan Keuntungan per Tahun','')}
    </div>

    <!-- ── TAB 3: Blok III ── -->
    <div class="tab-panel" id="panel-3">
      <div class="form-section-title"><span>🎓</span> Blok III — Pendidikan & Sosial Ekonomi</div>
      ${fgRadioInline('adaAnakSekolah','Ada anak yang masih sekolah?',['Ya','Tidak'])}
      ${fg('pekerjaanIbu','Pekerjaan Ibu','text','Contoh: Petani, IRT, Pedagang')}
      ${fg('pekerjaanAnak','Pekerjaan Anak','text','Jika sudah bekerja')}
      ${rpInput('penghasilanIbu','Penghasilan Ibu per Bulan','')}
      ${rpInput('penghasilanAnak','Penghasilan Anak per Bulan','')}
      ${fgRadioInline('rekeningAktif','Memiliki rekening bank/tabungan aktif?',['Ya','Tidak'])}
      <div class="form-group">
        <label class="form-label">Riwayat penyakit serius pada anggota keluarga?</label>
        <div class="radio-group" data-name="riwayatPenyakit" data-toggle="wrapJenisPenyakit" data-val="Ya">
          ${radio('riwayatPenyakit','Ya','Ya')}
          ${radio('riwayatPenyakit','Tidak','Tidak',true)}
        </div>
      </div>
      <div class="conditional-field" id="wrapJenisPenyakit">
        ${fg('jenisPenyakit','Jenis Penyakit','text','Contoh: Diabetes, Hipertensi, TBC')}
      </div>
    </div>

    <!-- ── TAB 4: Blok IV ── -->
    <div class="tab-panel" id="panel-4">
      <div class="form-section-title"><span>🏠</span> Blok IV — Perumahan & Aset</div>
      ${fgSelect('statusRumah','Status Kepemilikan Rumah',['Milik sendiri','Kontrak / Sewa','Menumpang / Bebas Sewa','Rumah Dinas','Lainnya'])}
      ${fgSelect('buktiKepemilikan','Bukti Kepemilikan Rumah',['SHM (Sertifikat Hak Milik)','SHGB (Sertifikat Hak Guna Bangunan)','Surat Girik / Letter C','Akta Jual Beli','Tidak ada dokumen','Lainnya'])}
      ${rpInput('luasRumah','Luas Rumah','m²')}
      <div class="form-group">
        <label class="form-label">Menggunakan meteran listrik (PLN)?</label>
        <div class="radio-group" data-name="meterListrik" data-toggle="wrapNoMeter" data-val="Ya">
          ${radio('meterListrik','Ya','Ya',true)}
          ${radio('meterListrik','Tidak','Tidak')}
        </div>
      </div>
      <div class="conditional-field show" id="wrapNoMeter">
        ${fg('noMeter','Nomor ID Meteran Listrik','text','Nomor pada meteran PLN')}
      </div>
      ${rpInput('pengeluaranListrik','Pengeluaran Listrik per Bulan','')}
      ${rpInput('pengeluaranMakan','Pengeluaran Makan per Minggu','')}
      ${rpInput('pengeluaranNonMakan','Pengeluaran Non Makan per Bulan','')}
      ${fgRadioInline('punyaEmas','Memiliki emas / perhiasan?',['Ya','Tidak'])}

      <div class="form-group" style="margin-top:18px">
        <label class="form-label">Aset yang Dimiliki <span style="font-weight:400;color:var(--c-text-sec);font-size:.75rem">(centang yang dimiliki)</span></label>
        <div class="aset-grid" id="asetGrid">
          ${asetItem('motor','🛵','Motor')}
          ${asetItem('mobil','🚗','Mobil')}
          ${asetItem('komputerLaptop','💻','Komputer / Laptop')}
          ${asetItem('traktor','🚜','Traktor')}
          ${asetItem('mesinPertanian','⚙️','Mesin Pertanian')}
          ${asetItem('lainnya','📦','Aset Lainnya',true)}
        </div>
      </div>
    </div>

    <!-- ── TAB 5: Catatan ── -->
    <div class="tab-panel" id="panel-5">
      <div class="form-section-title"><span>📝</span> Catatan Petugas</div>
      <div class="card" style="padding:12px;margin-bottom:14px;background:var(--c-amber-lt);border:1px solid #ffe082">
        <p style="font-size:.8rem;color:var(--c-warn)">⚠️ <b>Catatan Petugas</b> — tidak perlu ditanyakan kepada responden. Khusus untuk informasi tambahan yang relevan bagi petugas lapangan.</p>
      </div>
      <div class="form-group">
        <label class="form-label" for="catatan">Catatan Tambahan</label>
        <textarea class="form-textarea" id="catatan" name="catatan" rows="8"
          placeholder="Tulis catatan tambahan di sini... Contoh: kondisi lapangan, kendala wawancara, informasi lain yang perlu dicatat."></textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Tandai responden ini sebagai:</label>
        <div class="radio-group" data-name="statusFinal">
          ${radio('statusFinal','belum_input','⏳ Belum Input FASIH',true)}
          ${radio('statusFinal','sudah_input','✅ Sudah Input FASIH')}
        </div>
      </div>
    </div>

    </form>
    <div class="form-nav-buttons">
      <button class="btn btn-outline" id="btnPrev" onclick="prevTab()" style="min-width:90px">← Prev</button>
      <div class="respondent-id-pill" id="formNavId" style="display:none">—</div>
      <button class="btn btn-primary" id="btnNext" onclick="nextTab()" style="min-width:90px">Next →</button>
      <button class="btn btn-primary" id="btnSave" onclick="saveForm()" style="display:none;min-width:90px">💾 Simpan</button>
    </div>`;
}

function asetItem(key, icon, label, hasKet) {
  return `
    <div class="aset-item" id="aset-${key}" onclick="toggleAset('${key}')">
      <div class="aset-toggle">
        <span class="aset-toggle-icon">${icon}</span>
        <span class="aset-toggle-label">${label}</span>
        <span class="aset-toggle-cb" id="aset-cb-${key}">✓</span>
      </div>
      <div class="aset-detail" id="aset-detail-${key}">
        <div class="form-group" style="margin:0">
          <label class="form-label" style="font-size:.78rem">Jumlah Unit</label>
          <input type="number" class="form-input" id="aset-jml-${key}" placeholder="1" min="1" value="1" onclick="event.stopPropagation()">
        </div>
        ${hasKet?`<div class="form-group" style="margin:0">
          <label class="form-label" style="font-size:.78rem">Keterangan</label>
          <input type="text" class="form-input" id="aset-ket-${key}" placeholder="Sebutkan aset lainnya..." onclick="event.stopPropagation()">
        </div>`:''}
      </div>
    </div>`;
}

// ════════════════════════════ SHOW FORM ═════════════════════════════════════
async function showForm(id) {
  State.formId     = id != null ? Number(id) : null;
  State.currentTab = 0;
  State.fotoBase64 = null;
  const isEdit = State.formId !== null;

  setHeader(isEdit?'Edit Responden':'Tambah Responden', true,
    isEdit?`<button title="Export PDF" onclick="exportSinglePDF(${State.formId})"><svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 2l5 5h-5V4zM8 14h8v1H8v-1zm0 3h5v1H8v-1zm0-6h2v1H8v-1z"/></svg></button>`:'');

  $('pageForm').innerHTML = buildFormHTML();
  $('pageForm').classList.add('active');
  window.scrollTo({top:0,behavior:'instant'});

  initRadioGroups();
  initAsetToggles();
  setTab(0);

  if (isEdit) {
    showLoading('Memuat data...');
    try {
      const rec = await AppDB.getById(State.formId);
      if (rec) populateForm(rec);
      else { showToast('Data tidak ditemukan.','error'); navigate('list'); }
    } catch(e) { showToast('Gagal memuat: '+e.message,'error'); }
    hideLoading();
  } else {
    const today = new Date().toISOString().split('T')[0];
    if($('tanggalPendataan')) $('tanggalPendataan').value = today;
  }

  attachAutosaveListeners();
  updateAutosave('idle');
}


// ════════════════════════════ TABS ══════════════════════════════════════════
function setTab(idx) {
  State.currentTab = idx;
  TABS.forEach((_,i) => {
    const btn   = $(`ftab-${i}`);
    const panel = $(`panel-${i}`);
    if (!btn || !panel) return;
    btn.classList.toggle('active', i===idx);
    panel.classList.toggle('active', i===idx);
  });
  // Nav buttons
  const btnPrev = $('btnPrev');
  const btnNext = $('btnNext');
  const btnSave = $('btnSave');
  if (btnPrev) btnPrev.style.opacity = idx===0 ? '0.4' : '1';
  if (btnPrev) btnPrev.disabled = idx===0;
  if (btnNext) btnNext.style.display = idx < TABS.length-1 ? 'flex' : 'none';
  if (btnSave) btnSave.style.display = idx === TABS.length-1 ? 'flex' : 'none';
  // Scroll tabs into view
  const activeTab = $(`ftab-${idx}`);
  if (activeTab) activeTab.scrollIntoView({inline:'center',behavior:'smooth'});
  window.scrollTo({top:0,behavior:'smooth'});
}

function nextTab() { if (State.currentTab < TABS.length-1) setTab(State.currentTab+1); }
function prevTab() { if (State.currentTab > 0) setTab(State.currentTab-1); }

// ════════════════════════════ RADIO & ASET ══════════════════════════════════
function initRadioGroups() {
  $$('.radio-group').forEach(group => {
    const name    = group.dataset.name;
    const toggle  = group.dataset.toggle;
    const togVal  = group.dataset.val;
    const radios  = group.querySelectorAll('input[type=radio]');
    radios.forEach(inp => {
      inp.addEventListener('change', () => {
        group.querySelectorAll('.radio-label').forEach(l => l.classList.toggle('selected', l.querySelector('input')===inp));
        if (toggle) {
          const el = $(toggle);
          if (el) el.classList.toggle('show', inp.value===togVal);
        }
        scheduleAutosave();
      });
    });
  });
}

function initAsetToggles() {
  ['motor','mobil','komputerLaptop','traktor','mesinPertanian','lainnya'].forEach(key => {
    const item = $(`aset-${key}`);
    if (!item) return;
    item.dataset.checked = 'false';
  });
}

function toggleAset(key) {
  const item = $(`aset-${key}`);
  if (!item) return;
  const isChecked = item.dataset.checked === 'true';
  item.dataset.checked = (!isChecked).toString();
  item.classList.toggle('checked', !isChecked);
  scheduleAutosave();
}

// ════════════════════════════ PHOTO ═════════════════════════════════════════
function handlePhoto(input) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    State.fotoBase64 = e.target.result;
    const img  = $('photoPreview');
    const zone = $('photoZone');
    const acts = $('photoActions');
    if (img)  { img.src = e.target.result; }
    if (zone) zone.classList.add('has-photo');
    if (acts) acts.style.display = 'flex';
    scheduleAutosave();
  };
  reader.readAsDataURL(file);
}

function clearPhoto() {
  State.fotoBase64 = null;
  const img   = $('photoPreview');
  const zone  = $('photoZone');
  const acts  = $('photoActions');
  const input = $('fotoInput');
  if (img)   img.src = '';
  if (zone)  zone.classList.remove('has-photo');
  if (acts)  acts.style.display = 'none';
  if (input) input.value = '';
  scheduleAutosave();
}

// ════════════════════════════ ANGGOTA ═══════════════════════════════════════
let anggotaCount = 0;

function addAnggota(data) {
  anggotaCount++;
  const i    = anggotaCount;
  const list = $('anggotaList');
  if (!list) return;
  const row  = document.createElement('div');
  row.className = 'anggota-row';
  row.id = `anggota-${i}`;
  row.innerHTML = `
    <div class="anggota-row-header">
      <span>Anggota #${i}</span>
      <button type="button" style="background:none;border:none;color:var(--c-danger);font-weight:700;cursor:pointer;padding:0 4px" onclick="removeAnggota(${i})">✕</button>
    </div>
    <div class="anggota-row-body">
      <div class="form-group">
        <label class="form-label" style="font-size:.76rem">Nama</label>
        <input type="text" class="form-input" id="ang-nama-${i}" placeholder="Nama lengkap" value="${esc(data?.nama||'')}" oninput="scheduleAutosave()">
      </div>
      <div class="form-group">
        <label class="form-label" style="font-size:.76rem">Hubungan</label>
        <select class="form-select" id="ang-hub-${i}" onchange="scheduleAutosave()">
          ${['Kepala Keluarga','Istri/Suami','Anak','Orang Tua','Mertua','Cucu','Kakak/Adik','Lainnya']
            .map(h=>`<option${data?.hubungan===h?' selected':''}>${h}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" style="font-size:.76rem">Pendidikan</label>
        <select class="form-select" id="ang-pend-${i}" onchange="scheduleAutosave()">
          ${['Tidak Sekolah','SD/Sederajat','SMP/Sederajat','SMA/Sederajat','D1/D2/D3','S1/D4','S2','S3']
            .map(p=>`<option${data?.pendidikan===p?' selected':''}>${p}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" style="font-size:.76rem">Pekerjaan</label>
        <input type="text" class="form-input" id="ang-pkj-${i}" placeholder="Pekerjaan" value="${esc(data?.pekerjaan||'')}" oninput="scheduleAutosave()">
      </div>
    </div>`;
  list.appendChild(row);
  scheduleAutosave();
}

function removeAnggota(i) {
  const el = $(`anggota-${i}`);
  if (el) { el.remove(); scheduleAutosave(); }
}

function getAnggota() {
  const rows = $$('.anggota-row');
  return Array.from(rows).map(row => {
    const id = row.id.replace('anggota-','');
    return {
      nama:       ($(`ang-nama-${id}`)?.value||'').trim(),
      hubungan:   $(`ang-hub-${id}`)?.value||'',
      pendidikan: $(`ang-pend-${id}`)?.value||'',
      pekerjaan:  ($(`ang-pkj-${id}`)?.value||'').trim(),
    };
  }).filter(a => a.nama);
}

// ════════════════════════════ COLLECT DATA ══════════════════════════════════
function collectFormData() {
  const v  = id => ($( id)?.value||'').trim();
  const rv = name => document.querySelector(`input[name="${name}"]:checked`)?.value||'';

  const asetKeys = ['motor','mobil','komputerLaptop','traktor','mesinPertanian','lainnya'];
  const aset = {};
  asetKeys.forEach(key => {
    const item = $(`aset-${key}`);
    const ch   = item?.dataset.checked === 'true';
    aset[key]  = { checked: ch, jumlah: Number($(`aset-jml-${key}`)?.value||1) };
    if (key === 'lainnya') aset[key].keterangan = $('aset-ket-lainnya')?.value||'';
  });

  return {
    identitas: {
      namaKK:           v('namaKK'),
      alamat:           v('alamat'),
      noWA:             v('noWA'),
      tanggalPendataan: v('tanggalPendataan'),
      fotoKK:           State.fotoBase64,
    },
    blok1: {
      satuKK:           rv('satuKK')||'Ya',
      jumlahAnggota:    Number(v('jumlahAnggota'))||0,
      anggotaKeluarga:  getAnggota(),
    },
    blok2: {
      sejak:            v('sejak'),
      luasLahan:        Number(v('luasLahan'))||0,
      lokasiLahan:      v('lokasiLahan'),
      statusLahan:      rv('statusLahan')||'Milik sendiri',
      produkUtama:      v('produkUtama'),
      tanamanSetahun:   v('tanamanSetahun'),
      modal:            Number(v('modal'))||0,
      keuntungan:       Number(v('keuntungan'))||0,
    },
    blok3: {
      adaAnakSekolah:   rv('adaAnakSekolah')||'Tidak',
      pekerjaanIbu:     v('pekerjaanIbu'),
      pekerjaanAnak:    v('pekerjaanAnak'),
      penghasilanIbu:   Number(v('penghasilanIbu'))||0,
      penghasilanAnak:  Number(v('penghasilanAnak'))||0,
      rekeningAktif:    rv('rekeningAktif')||'Ya',
      riwayatPenyakit:  rv('riwayatPenyakit')||'Tidak',
      jenisPenyakit:    v('jenisPenyakit'),
    },
    blok4: {
      statusRumah:          v('statusRumah'),
      buktiKepemilikan:     v('buktiKepemilikan'),
      luasRumah:            Number(v('luasRumah'))||0,
      meterListrik:         rv('meterListrik')||'Ya',
      noMeter:              v('noMeter'),
      pengeluaranListrik:   Number(v('pengeluaranListrik'))||0,
      pengeluaranMakan:     Number(v('pengeluaranMakan'))||0,
      pengeluaranNonMakan:  Number(v('pengeluaranNonMakan'))||0,
      punyaEmas:            rv('punyaEmas')||'Tidak',
      aset,
    },
    status:   (rv('statusFinal')||rv('status')||'belum_input'),
    catatan:  v('catatan'),
  };
}

// ════════════════════════════ POPULATE FORM ═════════════════════════════════
function populateForm(rec) {
  const set = (id, val) => { const el=$(id); if(el) el.value=val??''; };
  const setRadio = (name, val) => {
    const inp = document.querySelector(`input[name="${name}"][value="${val}"]`);
    if (inp) { inp.checked=true; inp.dispatchEvent(new Event('change',{bubbles:true})); }
  };
  const setSelect = (id, val) => { const el=$(id); if(el && val) el.value=val; };

  // Identitas
  const id = rec.identitas||{};
  set('namaKK', id.namaKK); set('alamat',id.alamat); set('noWA',id.noWA);
  set('tanggalPendataan',id.tanggalPendataan);
  if (id.fotoKK) {
    State.fotoBase64 = id.fotoKK;
    const img  = $('photoPreview');
    const zone = $('photoZone');
    const acts = $('photoActions');
    if (img)  img.src = id.fotoKK;
    if (zone) zone.classList.add('has-photo');
    if (acts) acts.style.display='flex';
  }
  setRadio('status', rec.status||'belum_input');
  setRadio('statusFinal', rec.status||'belum_input');

  // ID Pill
  const pill = $('formIdPill');
  const wrap = $('idPillWrap');
  const navId= $('formNavId');
  if (pill) pill.textContent = rec.respondentId;
  if (wrap) wrap.style.display='block';
  if (navId){ navId.textContent=rec.respondentId; navId.style.display='flex'; }

  // Blok 1
  const b1 = rec.blok1||{};
  setRadio('satuKK', b1.satuKK||'Ya');
  set('jumlahAnggota', b1.jumlahAnggota);
  anggotaCount = 0;
  if ($('anggotaList')) $('anggotaList').innerHTML='';
  (b1.anggotaKeluarga||[]).forEach(a => addAnggota(a));

  // Blok 2
  const b2 = rec.blok2||{};
  set('sejak',b2.sejak); set('luasLahan',b2.luasLahan||''); set('lokasiLahan',b2.lokasiLahan);
  setRadio('statusLahan', b2.statusLahan||'Milik sendiri');
  set('produkUtama',b2.produkUtama); set('tanamanSetahun',b2.tanamanSetahun);
  set('modal',b2.modal||''); set('keuntungan',b2.keuntungan||'');

  // Blok 3
  const b3 = rec.blok3||{};
  setRadio('adaAnakSekolah', b3.adaAnakSekolah||'Tidak');
  set('pekerjaanIbu',b3.pekerjaanIbu); set('pekerjaanAnak',b3.pekerjaanAnak);
  set('penghasilanIbu',b3.penghasilanIbu||''); set('penghasilanAnak',b3.penghasilanAnak||'');
  setRadio('rekeningAktif', b3.rekeningAktif||'Ya');
  setRadio('riwayatPenyakit', b3.riwayatPenyakit||'Tidak');
  set('jenisPenyakit',b3.jenisPenyakit);

  // Blok 4
  const b4 = rec.blok4||{};
  setSelect('statusRumah', b4.statusRumah);
  setSelect('buktiKepemilikan', b4.buktiKepemilikan);
  set('luasRumah',b4.luasRumah||'');
  setRadio('meterListrik', b4.meterListrik||'Ya');
  set('noMeter',b4.noMeter);
  set('pengeluaranListrik',b4.pengeluaranListrik||'');
  set('pengeluaranMakan',b4.pengeluaranMakan||'');
  set('pengeluaranNonMakan',b4.pengeluaranNonMakan||'');
  setRadio('punyaEmas', b4.punyaEmas||'Tidak');

  // Aset
  const aset = b4.aset||{};
  ['motor','mobil','komputerLaptop','traktor','mesinPertanian','lainnya'].forEach(key => {
    const a = aset[key];
    if (a?.checked) {
      const item = $(`aset-${key}`);
      if (item) { item.dataset.checked='true'; item.classList.add('checked'); }
    }
    if (a?.jumlah) { const jml=$(`aset-jml-${key}`); if(jml) jml.value=a.jumlah; }
    if (key==='lainnya' && a?.keterangan) { const ket=$('aset-ket-lainnya'); if(ket) ket.value=a.keterangan; }
  });

  // Catatan
  set('catatan', rec.catatan);
}


// ════════════════════════════ AUTOSAVE ═══════════════════════════════════════
function attachAutosaveListeners() {
  const form = $('respForm');
  if (!form) return;
  form.addEventListener('input',  () => scheduleAutosave());
  form.addEventListener('change', () => scheduleAutosave());
}

function scheduleAutosave() {
  updateAutosave('pending');
  clearTimeout(State.autosaveTimer);
  State.autosaveTimer = setTimeout(performAutosave, 1800);
}

async function performAutosave() {
  const data = collectFormData();
  if (!data.identitas?.namaKK && !State.formId) { updateAutosave('idle'); return; }
  updateAutosave('saving');
  try {
    if (State.formId) {
      await AppDB.update(State.formId, data);
    } else {
      const rec = await AppDB.add(data);
      State.formId = rec.id;
      const pill  = $('formIdPill');
      const wrap  = $('idPillWrap');
      const navId = $('formNavId');
      if (pill)  pill.textContent  = rec.respondentId;
      if (wrap)  wrap.style.display = 'block';
      if (navId) { navId.textContent = rec.respondentId; navId.style.display = 'flex'; }
    }
    updateAutosave('saved');
  } catch(e) {
    updateAutosave('error');
    console.error('Autosave error:', e);
  }
}

function updateAutosave(status) {
  const bar  = $('autosaveBar');
  const txt  = $('autosaveTxt');
  if (!bar) return;
  bar.className = `autosave-bar ${status}`;
  const msgs = {
    idle:    'Autosave aktif — perubahan disimpan otomatis',
    pending: 'Menyimpan perubahan...',
    saving:  'Menyimpan...',
    saved:   `✓ Tersimpan pada ${new Date().toLocaleTimeString('id-ID')}`,
    error:   '⚠ Gagal autosave — periksa penyimpanan',
  };
  if (txt) txt.textContent = msgs[status]||'';
}

// ════════════════════════════ SAVE FORM ═════════════════════════════════════
async function saveForm() {
  const data = collectFormData();
  if (!data.identitas?.namaKK?.trim()) {
    showToast('Nama Kepala Keluarga wajib diisi!', 'error');
    setTab(0); return;
  }
  showLoading('Menyimpan data...');
  try {
    let saved;
    if (State.formId) {
      saved = await AppDB.update(State.formId, data);
    } else {
      saved = await AppDB.add(data);
      State.formId = saved.id;
    }
    hideLoading();
    updateAutosave('saved');
    showToast(`✓ ${saved.respondentId} — ${saved.identitas?.namaKK} berhasil disimpan!`, 'success', 4000);
    setTimeout(() => navigate('detail', saved.id), 600);
  } catch(e) {
    hideLoading();
    showToast('Gagal menyimpan: '+e.message, 'error');
  }
}

// ════════════════════════════ DETAIL PAGE ════════════════════════════════════
async function showDetail(id) {
  setHeader('Detail Responden', true, '');
  window.scrollTo({top:0,behavior:'instant'});
  $('pageDetail').classList.add('active');
  showLoading('Memuat...');
  try {
    const rec = await AppDB.getById(Number(id));
    if (!rec) { showToast('Data tidak ditemukan.','error'); navigate('list'); return; }
    hideLoading();
    renderDetail(rec);
  } catch(e) {
    hideLoading();
    showToast('Gagal memuat detail.','error');
  }
}

function renderDetail(r) {
  const sudah  = r.status==='sudah_input';
  const b1     = r.blok1||{};
  const b2     = r.blok2||{};
  const b3     = r.blok3||{};
  const b4     = r.blok4||{};
  const angg   = b1.anggotaKeluarga||[];
  const aset   = b4.aset||{};

  const asetList = [];
  const amap = {motor:'🛵 Motor',mobil:'🚗 Mobil',komputerLaptop:'💻 Komputer/Laptop',traktor:'🚜 Traktor',mesinPertanian:'⚙️ Mesin Pertanian'};
  Object.entries(amap).forEach(([k,lbl])=>{ if(aset[k]?.checked) asetList.push(`${lbl} (${aset[k].jumlah||1} unit)`); });
  if (aset.lainnya?.checked) asetList.push(`📦 ${aset.lainnya.keterangan||'Lainnya'} (${aset.lainnya.jumlah||1} unit)`);

  $('pageDetail').innerHTML = `
    <div class="detail-page">
      <div class="detail-hero">
        <div class="detail-hero-id">${r.respondentId}</div>
        <div class="detail-hero-name">${esc(r.identitas?.namaKK||'—')}</div>
        <div class="detail-hero-addr">${esc(r.identitas?.alamat||'—')}</div>
        <div class="detail-hero-badges">
          <span class="hero-badge">${sudah?'✅ Sudah Input FASIH':'⏳ Belum Input FASIH'}</span>
          ${b2.luasLahan?`<span class="hero-badge">📏 ${fmtNum(b2.luasLahan)} m²</span>`:''}
          ${b2.produkUtama?`<span class="hero-badge">🌾 ${esc(b2.produkUtama)}</span>`:''}
        </div>
      </div>

      <!-- Actions -->
      <div style="display:flex;gap:8px;padding:12px 16px">
        <button class="btn btn-primary" style="flex:1" onclick="navigate('form',${r.id})">
          ✏️ Edit Data
        </button>
        <button class="btn btn-outline" style="flex:1" onclick="toggleStatusDirect(${r.id},'${r.status}')">
          ${sudah?'↩ Tandai Belum FASIH':'✅ Tandai Sudah FASIH'}
        </button>
      </div>
      <div style="display:flex;gap:8px;padding:0 16px 8px">
        <button class="btn btn-outline btn-sm" style="flex:1" onclick="exportSinglePDF(${r.id})">📄 Export PDF</button>
        <button class="btn btn-danger-outline btn-sm" style="flex:1" onclick="deleteRespondent(${r.id},'${esc(r.identitas?.namaKK||r.respondentId)}')">🗑 Hapus</button>
      </div>

      <div class="detail-body">
        <!-- IDENTITAS -->
        <div class="detail-section">
          <div class="detail-section-title">
            <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M12 12c2.7 0 5-2.3 5-5s-2.3-5-5-5-5 2.3-5 5 2.3 5 5 5zm0 2c-3.3 0-10 1.7-10 5v2h20v-2c0-3.3-6.7-5-10-5z"/></svg>
            Identitas Responden
          </div>
          ${dr('ID Responden', `<span class="mono">${r.respondentId}</span>`)}
          ${dr('Nama KK', r.identitas?.namaKK)}
          ${dr('Alamat', r.identitas?.alamat)}
          ${dr('No. WhatsApp', r.identitas?.noWA)}
          ${dr('Tanggal Pendataan', r.identitas?.tanggalPendataan)}
          ${dr('Input FASIH', sudah?'<span style="color:var(--c-forest);font-weight:700">✅ Sudah</span>':'<span style="color:var(--c-warn);font-weight:700">⏳ Belum</span>')}
          ${r.identitas?.fotoKK?`<img class="detail-photo" src="${r.identitas.fotoKK}" alt="Foto KK">`:''}
        </div>

        <!-- BLOK I -->
        <div class="detail-section">
          <div class="detail-section-title">
            <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>
            Blok I — Keterangan Keluarga
          </div>
          ${dr('Satu KK dalam Rumah', b1.satuKK)}
          ${dr('Jumlah Anggota', b1.jumlahAnggota||'—')}
          ${angg.length>0?`
            <div class="detail-row" style="flex-direction:column;gap:8px">
              <span class="detail-row-label">Daftar Anggota</span>
              <div class="anggota-table-wrap">
                <table class="anggota-table">
                  <thead><tr><th>Nama</th><th>Hubungan</th><th>Pendidikan</th><th>Pekerjaan</th></tr></thead>
                  <tbody>${angg.map(a=>`<tr><td>${esc(a.nama)}</td><td>${esc(a.hubungan)}</td><td>${esc(a.pendidikan)}</td><td>${esc(a.pekerjaan)}</td></tr>`).join('')}</tbody>
                </table>
              </div>
            </div>`:''}
        </div>

        <!-- BLOK II -->
        <div class="detail-section">
          <div class="detail-section-title">🌾 Blok II — Keterangan Usaha</div>
          ${dr('Sejak Kapan Usaha', b2.sejak)}
          ${dr('Luas Lahan', b2.luasLahan?`${fmtNum(b2.luasLahan)} m²`:'—')}
          ${dr('Lokasi Lahan', b2.lokasiLahan)}
          ${dr('Status Lahan', b2.statusLahan)}
          ${dr('Produk Utama', b2.produkUtama)}
          ${dr('Tanaman Setahun Terakhir', b2.tanamanSetahun)}
          ${dr('Modal per Tahun', b2.modal?fmtRp(b2.modal):'—')}
          ${dr('Keuntungan per Tahun', b2.keuntungan?fmtRp(b2.keuntungan):'—')}
        </div>

        <!-- BLOK III -->
        <div class="detail-section">
          <div class="detail-section-title">🎓 Blok III — Pendidikan & Sosial Ekonomi</div>
          ${dr('Ada Anak Sekolah', b3.adaAnakSekolah)}
          ${dr('Pekerjaan Ibu', b3.pekerjaanIbu)}
          ${dr('Pekerjaan Anak', b3.pekerjaanAnak)}
          ${dr('Penghasilan Ibu/Bulan', b3.penghasilanIbu?fmtRp(b3.penghasilanIbu):'—')}
          ${dr('Penghasilan Anak/Bulan', b3.penghasilanAnak?fmtRp(b3.penghasilanAnak):'—')}
          ${dr('Rekening Aktif', b3.rekeningAktif)}
          ${dr('Riwayat Penyakit', b3.riwayatPenyakit)}
          ${b3.riwayatPenyakit==='Ya'?dr('Jenis Penyakit', b3.jenisPenyakit):''}
        </div>

        <!-- BLOK IV -->
        <div class="detail-section">
          <div class="detail-section-title">🏠 Blok IV — Perumahan & Aset</div>
          ${dr('Status Rumah', b4.statusRumah)}
          ${dr('Bukti Kepemilikan', b4.buktiKepemilikan)}
          ${dr('Luas Rumah', b4.luasRumah?`${fmtNum(b4.luasRumah)} m²`:'—')}
          ${dr('Meteran Listrik', b4.meterListrik)}
          ${b4.meterListrik==='Ya'?dr('No. Meteran', b4.noMeter):''}
          ${dr('Pengeluaran Listrik/Bln', b4.pengeluaranListrik?fmtRp(b4.pengeluaranListrik):'—')}
          ${dr('Pengeluaran Makan/Mgg', b4.pengeluaranMakan?fmtRp(b4.pengeluaranMakan):'—')}
          ${dr('Pengeluaran Non Makan/Bln', b4.pengeluaranNonMakan?fmtRp(b4.pengeluaranNonMakan):'—')}
          ${dr('Memiliki Emas', b4.punyaEmas)}
          ${dr('Daftar Aset', asetList.length?asetList.join('<br>'):'Tidak ada')}
        </div>

        ${r.catatan?`
        <div class="detail-section">
          <div class="detail-section-title">📝 Catatan Petugas</div>
          <div style="padding:12px 14px;font-size:.85rem;line-height:1.6;color:var(--c-text);white-space:pre-wrap">${esc(r.catatan)}</div>
        </div>`:''}

        <div style="padding:12px 0;text-align:center;font-size:.72rem;color:var(--c-text-sec)">
          Dibuat: ${fmtDateShort(r.createdAt)} · Diperbarui: ${fmtDateShort(r.updatedAt)}
        </div>
      </div>
    </div>`;
}

function dr(label, val) {
  return `<div class="detail-row">
    <span class="detail-row-label">${label}</span>
    <span class="detail-row-value">${val??'—'}</span>
  </div>`;
}


// ════════════════════════════ SETTINGS PAGE ══════════════════════════════════
function showSettings() {
  setHeader('Pengaturan', false, '');
  window.scrollTo({top:0,behavior:'instant'});
  $('pageSettings').innerHTML = `
    <div class="settings-page">
      <div class="settings-section">
        <div class="settings-section-title">Export Data</div>
        <div class="settings-item" onclick="doExcelExport()">
          <div class="settings-item-icon green">📊</div>
          <div class="settings-item-text">
            <strong>Export Excel (.xlsx)</strong>
            <span>Ekspor semua data responden ke file Excel</span>
          </div>
          <span class="settings-item-arrow">›</span>
        </div>
        <div class="settings-item" onclick="doPDFExport()">
          <div class="settings-item-icon blue">📄</div>
          <div class="settings-item-text">
            <strong>Export PDF Rekapitulasi</strong>
            <span>Laporan ringkasan semua responden</span>
          </div>
          <span class="settings-item-arrow">›</span>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">Backup & Restore</div>
        <div class="settings-item" onclick="doBackup()">
          <div class="settings-item-icon amber">💾</div>
          <div class="settings-item-text">
            <strong>Backup Data</strong>
            <span>Simpan semua data ke file JSON di perangkat</span>
          </div>
          <span class="settings-item-arrow">›</span>
        </div>
        <div class="settings-item" onclick="$('restoreInput').click()">
          <div class="settings-item-icon orange">📂</div>
          <div class="settings-item-text">
            <strong>Restore Data</strong>
            <span>Pulihkan data dari file backup JSON</span>
          </div>
          <span class="settings-item-arrow">›</span>
        </div>
        <input type="file" id="restoreInput" accept=".json,application/json" style="display:none" onchange="doRestore(this)">
      </div>

      <div class="settings-section">
        <div class="settings-section-title">Bahaya</div>
        <div class="settings-item" onclick="clearAllData()">
          <div class="settings-item-icon red">🗑</div>
          <div class="settings-item-text">
            <strong>Hapus Semua Data</strong>
            <span>Menghapus seluruh data dari perangkat ini. Tidak dapat dibatalkan!</span>
          </div>
          <span class="settings-item-arrow">›</span>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">Instalasi PWA</div>
        <div class="settings-item" id="installItem" onclick="triggerInstall()" style="display:none">
          <div class="settings-item-icon green">📱</div>
          <div class="settings-item-text">
            <strong>Pasang ke Home Screen</strong>
            <span>Install aplikasi agar bisa digunakan offline tanpa browser</span>
          </div>
          <span class="settings-item-arrow">›</span>
        </div>
      </div>

      <div class="app-info">
        <strong>Asisten Lapangan SE2026</strong><br>
        Versi 1.0.0 · Offline First PWA<br>
        Data disimpan aman di perangkat ini<br>
        <br>
        <span style="color:var(--c-danger);font-size:.72rem">⚠ Backup data secara berkala untuk menghindari kehilangan data!</span>
      </div>
    </div>`;
  $('pageSettings').classList.add('active');
  if (State.deferredInstall) {
    const item = $('installItem');
    if (item) item.style.display='flex';
  }
}

// ════════════════════════════ CRUD OPERATIONS ════════════════════════════════
async function deleteRespondent(id, name) {
  const ok = await showConfirm(
    '🗑 Hapus Responden',
    `Hapus data <b>${esc(name)}</b>?<br><br>Data yang dihapus tidak dapat dikembalikan.`,
    'Hapus', 'btn-danger'
  );
  if (!ok) return;
  showLoading('Menghapus...');
  try {
    await AppDB.delete(Number(id));
    hideLoading();
    showToast('Data berhasil dihapus.', 'success');
    if (State.page==='detail') navigate('list');
    else renderList();
  } catch(e) {
    hideLoading();
    showToast('Gagal menghapus: '+e.message,'error');
  }
}

async function toggleStatusDirect(id, currentStatus) {
  const newStatus = currentStatus==='sudah_input' ? 'belum_input' : 'sudah_input';
  showLoading('Memperbarui status...');
  try {
    const rec = await AppDB.getById(Number(id));
    await AppDB.update(Number(id), {...rec, status: newStatus});
    hideLoading();
    const msg = newStatus==='sudah_input' ? '✅ Ditandai Sudah Input FASIH' : '⏳ Ditandai Belum Input FASIH';
    showToast(msg,'success');
    showDetail(id);
  } catch(e) {
    hideLoading();
    showToast('Gagal memperbarui: '+e.message,'error');
  }
}

async function clearAllData() {
  const ok = await showConfirm(
    '⚠️ Hapus Semua Data',
    'Ini akan menghapus <b>SEMUA</b> data responden dari perangkat ini secara permanen.<br><br>Pastikan Anda sudah melakukan backup!',
    'Ya, Hapus Semua', 'btn-danger'
  );
  if (!ok) return;
  const ok2 = await showConfirm(
    '🔴 Konfirmasi Terakhir',
    'Apakah Anda benar-benar yakin? Tindakan ini <b>tidak dapat dibatalkan</b>.',
    'Hapus Sekarang', 'btn-danger'
  );
  if (!ok2) return;
  showLoading('Menghapus semua data...');
  try {
    const all = await AppDB.getAll();
    for (const r of all) await AppDB.delete(r.id);
    hideLoading();
    showToast('Semua data telah dihapus.','warning');
    navigate('dashboard');
  } catch(e) {
    hideLoading();
    showToast('Gagal menghapus: '+e.message,'error');
  }
}

// ════════════════════════════ EXPORT TRIGGERS ════════════════════════════════
async function doExcelExport() {
  showLoading('Menyiapkan Excel...');
  try {
    const all = await AppDB.getAll();
    if (!all.length) { hideLoading(); showToast('Tidak ada data untuk diekspor.','warning'); return; }
    await SE2026Export.exportExcel(all);
    hideLoading();
    showToast(`✓ Excel berhasil diexport (${all.length} responden).`,'success');
  } catch(e) {
    hideLoading();
    showToast('Gagal export Excel: '+e.message,'error');
  }
}

async function doPDFExport() {
  showLoading('Menyiapkan PDF...');
  try {
    const all = await AppDB.getAll();
    if (!all.length) { hideLoading(); showToast('Tidak ada data untuk diekspor.','warning'); return; }
    await SE2026Export.exportPDFRekap(all);
    hideLoading();
    showToast(`✓ PDF Rekapitulasi berhasil dibuat (${all.length} responden).`,'success');
  } catch(e) {
    hideLoading();
    showToast('Gagal export PDF: '+e.message,'error');
  }
}

async function exportSinglePDF(id) {
  showLoading('Membuat PDF...');
  try {
    const rec = await AppDB.getById(Number(id));
    if (!rec) throw new Error('Data tidak ditemukan');
    await SE2026Export.exportPDFSingle(rec);
    hideLoading();
    showToast('✓ PDF berhasil dibuat.','success');
  } catch(e) {
    hideLoading();
    showToast('Gagal buat PDF: '+e.message,'error');
  }
}

async function doBackup() {
  showLoading('Menyiapkan backup...');
  try {
    await SE2026Export.backupJSON();
    hideLoading();
    showToast('✓ Backup berhasil didownload.','success');
  } catch(e) {
    hideLoading();
    showToast('Gagal backup: '+e.message,'error');
  }
}

async function doRestore(input) {
  const file = input.files?.[0];
  if (!file) return;
  const ok = await showConfirm(
    '📂 Restore Data',
    `Restore dari file <b>${esc(file.name)}</b>?<br><br>Data yang ada sekarang akan <b>diganti</b> dengan data dari backup.`,
    'Restore', 'btn-primary'
  );
  input.value = '';
  if (!ok) return;
  showLoading('Memulihkan data...');
  try {
    const count = await SE2026Export.restoreJSON(file);
    hideLoading();
    showToast(`✓ ${count} responden berhasil dipulihkan.`,'success', 4000);
    navigate('dashboard');
  } catch(e) {
    hideLoading();
    showToast('Gagal restore: '+e.message,'error');
  }
}

async function triggerInstall() {
  if (!State.deferredInstall) return;
  State.deferredInstall.prompt();
  const { outcome } = await State.deferredInstall.userChoice;
  if (outcome==='accepted') {
    State.deferredInstall = null;
    showToast('✓ Aplikasi berhasil diinstal!','success');
  }
}

// ════════════════════════════ UI HELPERS ════════════════════════════════════
function showToast(msg, type, dur) {
  const c   = $('toastContainer');
  if (!c) return;
  const icons = {success:'✅',error:'❌',warning:'⚠️',info:'ℹ️'};
  const t   = document.createElement('div');
  t.className = `toast ${type||'success'}`;
  t.innerHTML = `<span class="toast-icon">${icons[type]||'✅'}</span><span class="toast-msg">${msg}</span>`;
  c.appendChild(t);
  const d = dur||3000;
  setTimeout(() => { t.style.animation=`toast-out .3s ease forwards`; setTimeout(()=>t.remove(),300); }, d);
}

function showLoading(txt) {
  const ov = $('loadingOverlay');
  const tx = $('loadingText');
  if (ov) ov.style.display='flex';
  if (tx) tx.textContent = txt||'Memuat...';
}

function hideLoading() {
  const ov = $('loadingOverlay');
  if (ov) ov.style.display='none';
}

function showConfirm(title, msg, confirmText, confirmClass) {
  return new Promise(resolve => {
    const ov   = $('modalOverlay');
    const tEl  = $('modalTitle');
    const mEl  = $('modalMessage');
    const conf = $('modalConfirmBtn');
    const canc = $('modalCancelBtn');
    if (!ov) return resolve(false);

    tEl.textContent   = title;
    mEl.innerHTML     = msg;
    conf.textContent  = confirmText||'Konfirmasi';
    conf.className    = `btn ${confirmClass||'btn-primary'}`;
    ov.style.display  = 'flex';

    const doConfirm = () => { cleanup(); resolve(true); };
    const doCancel  = () => { cleanup(); resolve(false); };
    const doOverlay = (e) => { if(e.target===ov) doCancel(); };

    conf.addEventListener('click', doConfirm,  {once:true});
    canc.addEventListener('click', doCancel,   {once:true});
    ov.addEventListener(  'click', doOverlay,  {once:true});

    function cleanup() {
      ov.style.display = 'none';
      conf.removeEventListener('click', doConfirm);
      canc.removeEventListener('click', doCancel);
      ov.removeEventListener(  'click', doOverlay);
    }
  });
}

// ════════════════════════════ INIT ══════════════════════════════════════════
async function init() {
  // Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js')
      .then(()=>console.log('[SW] Registered'))
      .catch(e=>console.warn('[SW] Failed:',e));
  }

  // PWA install prompt
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    State.deferredInstall = e;
    // Show mini install banner on dashboard
    const banner = document.createElement('div');
    banner.className = 'install-banner';
    banner.id = 'installBanner';
    banner.innerHTML = `
      <span>📱</span>
      <p><strong>Pasang ke Home Screen</strong><br>Gunakan offline tanpa browser</p>
      <button class="btn btn-outline btn-sm" style="border-color:rgba(255,255,255,.5);color:white;white-space:nowrap" onclick="triggerInstall()">Pasang</button>
      <button style="background:none;border:none;color:rgba(255,255,255,.7);padding:4px;cursor:pointer;font-size:1.2rem" onclick="this.parentElement.remove()">✕</button>`;
    setTimeout(() => {
      const main = $('appMain');
      if (main) main.prepend(banner);
    }, 2000);
  });

  // Init DB
  try {
    await AppDB.init();
  } catch(e) {
    showToast('Gagal membuka database: '+e.message,'error');
    return;
  }

  // Back button handler
  $('btnBack').addEventListener('click', () => {
    if      (State.page==='form')    navigate(State.formId?'detail':State.previousPage||'list', State.formId);
    else if (State.page==='detail')  navigate('list');
    else if (State.page==='settings')navigate('dashboard');
    else                             navigate('dashboard');
  });

  // Keyboard: close modal on Escape
  document.addEventListener('keydown', e => {
    if (e.key==='Escape') { const ov=$('modalOverlay'); if(ov&&ov.style.display!=='none') { ov.style.display='none'; } }
  });

  // Navigate to dashboard
  navigate('dashboard');
}

document.addEventListener('DOMContentLoaded', init);

