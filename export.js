'use strict';

/**
 * SE2026Export — handles Excel, PDF, and JSON backup/restore
 */
const SE2026Export = {

  // ── Formatters ─────────────────────────────────────────────────────────────
  fmtRp(val) {
    if (!val && val !== 0) return '-';
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(val));
  },

  fmtDate(str) {
    if (!str) return '-';
    try { return new Date(str).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }); }
    catch { return str; }
  },

  fmtStatus(s) { return s === 'sudah_input' ? 'Sudah Input FASIH' : 'Belum Input FASIH'; },

  fmtAset(aset) {
    if (!aset) return '-';
    const list = [];
    const map  = { motor: 'Motor', mobil: 'Mobil', komputerLaptop: 'Komputer/Laptop', traktor: 'Traktor', mesinPertanian: 'Mesin Pertanian' };
    Object.entries(map).forEach(([k, label]) => {
      if (aset[k]?.checked) list.push(`${label} (${aset[k].jumlah || 1})`);
    });
    if (aset.lainnya?.checked) list.push(`${aset.lainnya.keterangan || 'Lainnya'} (${aset.lainnya.jumlah || 1})`);
    return list.length ? list.join(', ') : 'Tidak ada';
  },

  // ── Excel Export ───────────────────────────────────────────────────────────
  async exportExcel(respondents) {
    if (!window.XLSX) throw new Error('Library SheetJS belum tersedia. Pastikan terhubung internet saat pertama kali membuka aplikasi.');

    const wb = XLSX.utils.book_new();

    /* Sheet 1: Data Utama */
    const rows = respondents.map((r, i) => ({
      'No':                      i + 1,
      'ID Responden':            r.respondentId ?? '',
      'Status FASIH':            this.fmtStatus(r.status),
      'Nama Kepala Keluarga':    r.identitas?.namaKK ?? '',
      'Alamat':                  r.identitas?.alamat ?? '',
      'No. WhatsApp':            r.identitas?.noWA ?? '',
      'Tanggal Pendataan':       r.identitas?.tanggalPendataan ?? '',
      'Satu KK dalam Rumah':     r.blok1?.satuKK ?? '',
      'Jumlah Anggota Keluarga': r.blok1?.jumlahAnggota ?? '',
      'Sejak Kapan Usaha':       r.blok2?.sejak ?? '',
      'Luas Lahan (m²)':         r.blok2?.luasLahan ?? '',
      'Lokasi Lahan':            r.blok2?.lokasiLahan ?? '',
      'Status Lahan':            r.blok2?.statusLahan ?? '',
      'Produk / Tanaman Utama':  r.blok2?.produkUtama ?? '',
      'Tanaman 1 Tahun Terakhir':r.blok2?.tanamanSetahun ?? '',
      'Modal per Tahun (Rp)':    r.blok2?.modal ?? '',
      'Keuntungan per Tahun (Rp)':r.blok2?.keuntungan ?? '',
      'Ada Anak Sekolah':        r.blok3?.adaAnakSekolah ?? '',
      'Pekerjaan Ibu':           r.blok3?.pekerjaanIbu ?? '',
      'Pekerjaan Anak':          r.blok3?.pekerjaanAnak ?? '',
      'Penghasilan Ibu (Rp/bln)':r.blok3?.penghasilanIbu ?? '',
      'Penghasilan Anak (Rp/bln)':r.blok3?.penghasilanAnak ?? '',
      'Rekening Aktif':          r.blok3?.rekeningAktif ?? '',
      'Riwayat Penyakit':        r.blok3?.riwayatPenyakit ?? '',
      'Jenis Penyakit':          r.blok3?.jenisPenyakit ?? '',
      'Status Rumah':            r.blok4?.statusRumah ?? '',
      'Bukti Kepemilikan':       r.blok4?.buktiKepemilikan ?? '',
      'Luas Rumah (m²)':         r.blok4?.luasRumah ?? '',
      'Meteran Listrik':         r.blok4?.meterListrik ?? '',
      'No. Meteran':             r.blok4?.noMeter ?? '',
      'Pengeluaran Listrik (Rp/bln)': r.blok4?.pengeluaranListrik ?? '',
      'Pengeluaran Makan (Rp/mgg)':   r.blok4?.pengeluaranMakan ?? '',
      'Pengeluaran Non Makan (Rp/bln)':r.blok4?.pengeluaranNonMakan ?? '',
      'Punya Emas':              r.blok4?.punyaEmas ?? '',
      'Aset':                    this.fmtAset(r.blok4?.aset),
      'Foto KK':                 r.identitas?.fotoKK ? 'Ada' : 'Tidak Ada',
      'Catatan Petugas':         r.catatan ?? '',
      'Tanggal Input':           r.createdAt ? new Date(r.createdAt).toLocaleString('id-ID') : '',
      'Terakhir Update':         r.updatedAt ? new Date(r.updatedAt).toLocaleString('id-ID') : '',
    }));

    const ws1 = XLSX.utils.json_to_sheet(rows);
    ws1['!cols'] = Object.keys(rows[0] ?? {}).map(k => ({ wch: Math.max(k.length + 2, 14) }));
    XLSX.utils.book_append_sheet(wb, ws1, 'Data Responden');

    /* Sheet 2: Anggota Keluarga */
    const anggotaRows = [];
    respondents.forEach(r => {
      (r.blok1?.anggotaKeluarga ?? []).forEach((a, i) => {
        anggotaRows.push({
          'ID Responden': r.respondentId ?? '',
          'Nama KK':      r.identitas?.namaKK ?? '',
          'No.':          i + 1,
          'Nama Anggota': a.nama ?? '',
          'Hubungan':     a.hubungan ?? '',
          'Pendidikan':   a.pendidikan ?? '',
          'Pekerjaan':    a.pekerjaan ?? '',
        });
      });
    });
    if (anggotaRows.length > 0) {
      const ws2 = XLSX.utils.json_to_sheet(anggotaRows);
      ws2['!cols'] = [18, 25, 6, 25, 18, 20, 22].map(w => ({ wch: w }));
      XLSX.utils.book_append_sheet(wb, ws2, 'Anggota Keluarga');
    }

    /* Sheet 3: Rekap Statistik */
    const petani = respondents.filter(r => Number(r.blok2?.luasLahan) > 0);
    const totalLahan = respondents.reduce((s, r) => s + (Number(r.blok2?.luasLahan) || 0), 0);
    const stats = [
      ['Statistik', 'Nilai'],
      ['Total Responden', respondents.length],
      ['Sudah Input FASIH', respondents.filter(r => r.status === 'sudah_input').length],
      ['Belum Input FASIH', respondents.filter(r => r.status !== 'sudah_input').length],
      ['Total Petani (ada lahan)', petani.length],
      ['Total Luas Lahan (m²)', totalLahan],
      ['Rata-rata Luas Lahan (m²)', petani.length ? Math.round(totalLahan / petani.length) : 0],
      ['Total Anggota Keluarga', respondents.reduce((s, r) => s + (Number(r.blok1?.jumlahAnggota) || 0), 0)],
      ['Tanggal Export', new Date().toLocaleString('id-ID')],
    ];
    const ws3 = XLSX.utils.aoa_to_sheet(stats);
    ws3['!cols'] = [{ wch: 30 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws3, 'Rekap Statistik');

    const fname = `SE2026_Export_${new Date().toISOString().slice(0,10)}.xlsx`;
    XLSX.writeFile(wb, fname);
    return fname;
  },

  // ── PDF Rekap ─────────────────────────────────────────────────────────────
  async exportPDFRekap(respondents) {
    if (!window.jspdf) throw new Error('Library jsPDF belum tersedia.');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W   = doc.internal.pageSize.width;

    // Header bar
    doc.setFillColor(26, 92, 42);
    doc.rect(0, 0, W, 38, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('REKAPITULASI SENSUS EKONOMI 2026', W / 2, 14, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Asisten Lapangan — Catatan Responden', W / 2, 22, { align: 'center' });
    doc.setFontSize(8);
    doc.text(`Export: ${this.fmtDate(new Date().toISOString())}  |  Total: ${respondents.length} responden`, W / 2, 30, { align: 'center' });
    doc.setTextColor(0);

    // Stat boxes
    const petani = respondents.filter(r => Number(r.blok2?.luasLahan) > 0);
    const totalLahan = respondents.reduce((s,r) => s + (Number(r.blok2?.luasLahan)||0), 0);
    const statBoxes = [
      { label: 'Total Responden',    val: respondents.length },
      { label: 'Total Petani',       val: petani.length },
      { label: 'Total Lahan (m²)',   val: totalLahan.toLocaleString('id-ID') },
      { label: 'Sudah Input FASIH',  val: respondents.filter(r=>r.status==='sudah_input').length },
    ];
    const bw = (W - 20) / statBoxes.length - 3;
    statBoxes.forEach((b, i) => {
      const x = 10 + i * (bw + 3);
      doc.setFillColor(232, 245, 233);
      doc.roundedRect(x, 42, bw, 18, 2, 2, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(26,92,42);
      doc.text(String(b.val), x + bw/2, 53, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(100);
      doc.text(b.label, x + bw/2, 58, { align: 'center' });
    });
    doc.setTextColor(0);

    // Table
    doc.autoTable({
      head: [['No','ID Responden','Nama KK','Alamat','Jml Anggota','Lahan (m²)','Produk Utama','Status Lahan','Status FASIH']],
      body: respondents.map((r,i) => [
        i+1,
        r.respondentId ?? '',
        r.identitas?.namaKK ?? '',
        (r.identitas?.alamat ?? '').substring(0,35),
        r.blok1?.jumlahAnggota ?? '',
        r.blok2?.luasLahan ?? '',
        r.blok2?.produkUtama ?? '',
        r.blok2?.statusLahan ?? '',
        r.status === 'sudah_input' ? '✓ Sudah' : '○ Belum',
      ]),
      startY:   64,
      margin:   { left: 10, right: 10 },
      styles:   { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [26,92,42], textColor: 255, fontStyle: 'bold', halign: 'center' },
      alternateRowStyles: { fillColor: [245, 250, 246] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { cellWidth: 26, fontStyle: 'bold' },
        2: { cellWidth: 38 },
        3: { cellWidth: 48 },
        4: { halign: 'center', cellWidth: 16 },
        5: { halign: 'right',  cellWidth: 18 },
        6: { cellWidth: 32 },
        7: { cellWidth: 28 },
        8: { halign: 'center', cellWidth: 22 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 8) {
          data.cell.styles.textColor = data.cell.raw.includes('✓') ? [26,92,42] : [160,100,0];
          data.cell.styles.fontStyle = 'bold';
        }
      },
    });

    // Page footers
    const pages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFontSize(7); doc.setTextColor(150);
      doc.text(`SE2026 Asisten Lapangan  |  Halaman ${p} dari ${pages}  |  Dokumen ini bersifat rahasia`, W/2, doc.internal.pageSize.height - 5, { align: 'center' });
    }

    const fname = `SE2026_Rekap_${new Date().toISOString().slice(0,10)}.pdf`;
    doc.save(fname);
    return fname;
  },

  // ── PDF Single ────────────────────────────────────────────────────────────
  async exportPDFSingle(r) {
    if (!window.jspdf) throw new Error('Library jsPDF belum tersedia.');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W   = doc.internal.pageSize.width;
    let   y   = 0;

    const addPage = () => { doc.addPage(); y = 15; };
    const checkY  = (need = 12) => { if (y + need > 280) addPage(); };

    // Header
    doc.setFillColor(26, 92, 42);
    doc.rect(0, 0, W, 40, 'F');
    doc.setTextColor(255);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
    doc.text('FORMULIR CATATAN LAPANGAN', W/2, 12, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    doc.text('Asisten Lapangan — Sensus Ekonomi 2026', W/2, 20, { align: 'center' });
    doc.setFontSize(11); doc.setFont('helvetica', 'bold');
    doc.text(`ID: ${r.respondentId ?? '—'}`, W/2, 30, { align: 'center' });
    doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.text(`Status: ${this.fmtStatus(r.status)}  |  Diinput: ${this.fmtDate(r.createdAt)}`, W/2, 37, { align: 'center' });
    doc.setTextColor(0);
    y = 48;

    const section = (title) => {
      checkY(14);
      doc.setFillColor(220, 240, 224);
      doc.rect(10, y-3, W-20, 9, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(26,92,42);
      doc.text(title, 13, y+3);
      doc.setTextColor(0); doc.setFont('helvetica', 'normal');
      y += 10;
    };

    const row = (label, val, wide = false) => {
      checkY(8);
      const txt = String(val || '—');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(80);
      doc.text(label + ':', 12, y);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(0);
      const maxW   = wide ? W - 80 : W - 85;
      const lines  = doc.splitTextToSize(txt, maxW);
      doc.text(lines, 70, y);
      y += lines.length * 5 + 2;
    };

    // IDENTITAS
    section('IDENTITAS RESPONDEN');
    row('Nama KK',           r.identitas?.namaKK);
    row('Alamat',            r.identitas?.alamat, true);
    row('No. WhatsApp',      r.identitas?.noWA);
    row('Tanggal Pendataan', r.identitas?.tanggalPendataan);
    row('Foto KK',           r.identitas?.fotoKK ? 'Ada (tersimpan di aplikasi)' : 'Tidak ada');
    y += 3;

    // BLOK I
    section('BLOK I — KETERANGAN KELUARGA');
    row('Satu KK dalam Rumah', r.blok1?.satuKK);
    row('Jumlah Anggota',      r.blok1?.jumlahAnggota);
    const anggota = r.blok1?.anggotaKeluarga ?? [];
    if (anggota.length > 0) {
      checkY(anggota.length * 7 + 12);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(80);
      doc.text('Daftar Anggota:', 12, y); y += 5;
      doc.autoTable({
        head: [['Nama','Hubungan','Pendidikan','Pekerjaan']],
        body: anggota.map(a => [a.nama||'',a.hubungan||'',a.pendidikan||'',a.pekerjaan||'']),
        startY: y, margin: { left: 12, right: 10 },
        tableWidth: W - 22,
        styles:     { fontSize: 7, cellPadding: 1.5 },
        headStyles: { fillColor: [26,92,42], textColor: 255, fontSize: 7 },
      });
      y = doc.lastAutoTable.finalY + 5;
    }
    y += 2;

    // BLOK II
    section('BLOK II — USAHA');
    row('Sejak Kapan Usaha',         r.blok2?.sejak);
    row('Luas Lahan',                `${r.blok2?.luasLahan || '—'} m²`);
    row('Lokasi Lahan',              r.blok2?.lokasiLahan);
    row('Status Lahan',              r.blok2?.statusLahan);
    row('Produk / Tanaman Utama',    r.blok2?.produkUtama);
    row('Tanaman Setahun Terakhir',  r.blok2?.tanamanSetahun, true);
    row('Perkiraan Modal/Tahun',     this.fmtRp(r.blok2?.modal));
    row('Perkiraan Keuntungan/Thn',  this.fmtRp(r.blok2?.keuntungan));
    y += 3;

    // BLOK III
    section('BLOK III — PENDIDIKAN & SOSIAL EKONOMI');
    row('Ada Anak Masih Sekolah',  r.blok3?.adaAnakSekolah);
    row('Pekerjaan Ibu',           r.blok3?.pekerjaanIbu);
    row('Pekerjaan Anak',          r.blok3?.pekerjaanAnak);
    row('Penghasilan Ibu/Bulan',   this.fmtRp(r.blok3?.penghasilanIbu));
    row('Penghasilan Anak/Bulan',  this.fmtRp(r.blok3?.penghasilanAnak));
    row('Memiliki Rekening Aktif', r.blok3?.rekeningAktif);
    row('Riwayat Penyakit',        r.blok3?.riwayatPenyakit);
    if (r.blok3?.riwayatPenyakit === 'Ya') row('Jenis Penyakit', r.blok3?.jenisPenyakit);
    y += 3;

    // BLOK IV
    section('BLOK IV — PERUMAHAN & ASET');
    row('Status Rumah',               r.blok4?.statusRumah);
    row('Bukti Kepemilikan',          r.blok4?.buktiKepemilikan);
    row('Luas Rumah',                 `${r.blok4?.luasRumah || '—'} m²`);
    row('Meteran Listrik',            r.blok4?.meterListrik);
    if (r.blok4?.meterListrik === 'Ya') row('No. Meteran', r.blok4?.noMeter);
    row('Pengeluaran Listrik/Bulan',  this.fmtRp(r.blok4?.pengeluaranListrik));
    row('Pengeluaran Makan/Minggu',   this.fmtRp(r.blok4?.pengeluaranMakan));
    row('Pengeluaran Non Makan/Bln',  this.fmtRp(r.blok4?.pengeluaranNonMakan));
    row('Memiliki Emas',              r.blok4?.punyaEmas);
    row('Daftar Aset',                this.fmtAset(r.blok4?.aset), true);
    y += 3;

    // CATATAN
    if (r.catatan) {
      section('CATATAN PETUGAS');
      const lines = doc.splitTextToSize(r.catatan, W - 24);
      checkY(lines.length * 5 + 4);
      doc.setFontSize(8);
      doc.text(lines, 12, y);
      y += lines.length * 5 + 4;
    }

    // Footer
    const pages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFontSize(7); doc.setTextColor(150);
      doc.text(
        `SE2026 | ${r.respondentId} | ${r.identitas?.namaKK||''} | Hal ${p}/${pages}`,
        W/2, doc.internal.pageSize.height - 5, { align: 'center' }
      );
    }

    const safeName = (r.identitas?.namaKK || 'Responden').replace(/\s+/g,'_').replace(/[^a-zA-Z0-9_]/g,'');
    const fname = `SE2026_${r.respondentId}_${safeName}.pdf`;
    doc.save(fname);
    return fname;
  },

  // ── Backup JSON ───────────────────────────────────────────────────────────
  async backupJSON() {
    const json = await AppDB.exportJSON();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement('a'), {
      href:     url,
      download: `SE2026_Backup_${new Date().toISOString().slice(0,10)}.json`,
    });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  // ── Restore JSON ──────────────────────────────────────────────────────────
  async restoreJSON(file) {
    const text = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = e => resolve(e.target.result);
      reader.onerror = () => reject(new Error('Gagal membaca file.'));
      reader.readAsText(file, 'utf-8');
    });
    return AppDB.importJSON(text, true);
  },
};
