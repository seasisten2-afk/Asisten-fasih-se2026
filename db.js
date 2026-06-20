'use strict';

/**
 * SE2026Database — IndexedDB wrapper
 * Handles all persistent data operations for Asisten Lapangan SE2026
 */
class SE2026Database {
  constructor() {
    this.db        = null;
    this.DB_NAME   = 'SE2026FieldApp';
    this.DB_VER    = 1;
    this.STORE     = 'respondents';
    this.META      = 'metadata';
  }

  // ── Init ──────────────────────────────────────────────────────────────────
  async init() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.DB_NAME, this.DB_VER);

      req.onerror   = () => reject(new Error('Gagal membuka database lokal.'));
      req.onsuccess = (e) => { this.db = e.target.result; resolve(); };

      req.onupgradeneeded = (e) => {
        const db = e.target.result;

        if (!db.objectStoreNames.contains(this.STORE)) {
          const store = db.createObjectStore(this.STORE, { keyPath: 'id', autoIncrement: true });
          store.createIndex('respondentId', 'respondentId', { unique: true });
          store.createIndex('status',       'status',       { unique: false });
          store.createIndex('createdAt',    'createdAt',    { unique: false });
        }

        if (!db.objectStoreNames.contains(this.META)) {
          db.createObjectStore(this.META, { keyPath: 'key' });
        }
      };
    });
  }

  // ── Sequence helpers ──────────────────────────────────────────────────────
  async _nextSeq() {
    return new Promise((resolve, reject) => {
      const tx    = this.db.transaction(this.META, 'readwrite');
      const store = tx.objectStore(this.META);
      const req   = store.get('sequence');
      req.onsuccess = () => {
        const next = (req.result?.value ?? 0) + 1;
        store.put({ key: 'sequence', value: next });
        resolve(next);
      };
      req.onerror = () => reject(new Error('Sequence error'));
    });
  }

  async _currentSeq() {
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(this.META, 'readonly');
      const req = tx.objectStore(this.META).get('sequence');
      req.onsuccess = () => resolve(req.result?.value ?? 0);
      req.onerror   = () => reject(new Error('Sequence read error'));
    });
  }

  async _setSeq(val) {
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(this.META, 'readwrite');
      const req = tx.objectStore(this.META).put({ key: 'sequence', value: val });
      req.onsuccess = () => resolve();
      req.onerror   = () => reject(new Error('Sequence write error'));
    });
  }

  formatId(seq) {
    return `SE2026-${String(seq).padStart(4, '0')}`;
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────
  async add(data) {
    const seq  = await this._nextSeq();
    const now  = new Date().toISOString();
    const record = {
      ...data,
      respondentId: this.formatId(seq),
      sequence:     seq,
      status:       data.status ?? 'belum_input',
      createdAt:    now,
      updatedAt:    now,
    };
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(this.STORE, 'readwrite');
      const req = tx.objectStore(this.STORE).add(record);
      req.onsuccess = () => resolve({ ...record, id: req.result });
      req.onerror   = () => reject(new Error('Gagal menyimpan responden.'));
    });
  }

  async update(id, data) {
    const existing = await this.getById(id);
    if (!existing) throw new Error('Responden tidak ditemukan.');
    const record = {
      ...existing,
      ...data,
      id:           existing.id,
      respondentId: existing.respondentId,
      sequence:     existing.sequence,
      createdAt:    existing.createdAt,
      updatedAt:    new Date().toISOString(),
    };
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(this.STORE, 'readwrite');
      const req = tx.objectStore(this.STORE).put(record);
      req.onsuccess = () => resolve(record);
      req.onerror   = () => reject(new Error('Gagal memperbarui responden.'));
    });
  }

  async delete(id) {
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(this.STORE, 'readwrite');
      const req = tx.objectStore(this.STORE).delete(Number(id));
      req.onsuccess = () => resolve(true);
      req.onerror   = () => reject(new Error('Gagal menghapus responden.'));
    });
  }

  async getAll() {
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(this.STORE, 'readonly');
      const req = tx.objectStore(this.STORE).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror   = () => reject(new Error('Gagal membaca data.'));
    });
  }

  async getById(id) {
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(this.STORE, 'readonly');
      const req = tx.objectStore(this.STORE).get(Number(id));
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror   = () => reject(new Error('Gagal membaca responden.'));
    });
  }

  async count() {
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(this.STORE, 'readonly');
      const req = tx.objectStore(this.STORE).count();
      req.onsuccess = () => resolve(req.result);
      req.onerror   = () => reject(new Error('Gagal menghitung data.'));
    });
  }

  // ── Backup / Restore ──────────────────────────────────────────────────────
  async exportJSON() {
    const [respondents, seq] = await Promise.all([this.getAll(), this._currentSeq()]);
    return JSON.stringify({
      appVersion:  '1.0.0',
      exportDate:  new Date().toISOString(),
      sequence:    seq,
      totalRecords: respondents.length,
      respondents,
    }, null, 2);
  }

  async importJSON(jsonString, replace = true) {
    let backup;
    try { backup = JSON.parse(jsonString); }
    catch { throw new Error('File backup tidak valid (bukan JSON).'); }

    if (!Array.isArray(backup.respondents)) {
      throw new Error('Format backup tidak dikenali. Pastikan file dari aplikasi SE2026.');
    }

    // Process in batches to avoid transaction timeouts
    if (replace) {
      await new Promise((resolve, reject) => {
        const tx  = this.db.transaction(this.STORE, 'readwrite');
        const req = tx.objectStore(this.STORE).clear();
        tx.oncomplete = resolve;
        tx.onerror    = () => reject(new Error('Gagal menghapus data lama.'));
      });
    }

    let imported = 0;
    for (const item of backup.respondents) {
      await new Promise((resolve, reject) => {
        const tx  = this.db.transaction(this.STORE, 'readwrite');
        const req = tx.objectStore(this.STORE).put(item);
        req.onsuccess = () => { imported++; resolve(); };
        req.onerror   = () => reject(new Error(`Gagal mengimpor: ${item.respondentId}`));
      });
    }

    if (backup.sequence) await this._setSeq(backup.sequence);
    return imported;
  }
}

// Singleton
const AppDB = new SE2026Database();
