/* Pillole di tedesco – export (JSON e CSV), condivisione e import con validazione */
(function (root) {
  'use strict';
  const PT = (root.PT = root.PT || {});
  const U = PT.util;

  const APP_ID = 'PilloleDiTedesco';

  function snapshot(db, now) {
    const progress = {};
    db.progress.forEach((s, id) => { progress[id] = s; });
    return {
      app: APP_ID,
      format: PT.store.DATA_FORMAT,
      appVersion: root.APP_VERSION || '',
      exportedAt: (now || new Date()).toISOString(),
      deckVersion: db.meta.deckVersion || 0,
      settings: db.meta.settings,
      words: Array.from(db.words.values()),
      progress,
      deleted: db.meta.deleted || [],
      daysDone: db.meta.daysDone || [],
      daily: db.meta.daily || null // sessione dello Studio giornaliero: importata lo stesso giorno riprende da dov'era
    };
  }

  function jsonFile(db, now) {
    const name = 'PilloleDiTedescoExport_' + U.stampForFile(now) + '.json';
    return { name, type: 'application/json', text: JSON.stringify(snapshot(db, now), null, 1) };
  }

  // CSV per Excel: separatore ";" e BOM UTF-8, così Excel in italiano legge colonne e umlaut
  function csvFile(db, now) {
    const T = PT.deck.TYPES, A = PT.deck.ARTICLES;
    const lv = w => { const i = PT.deck.LEVELS.indexOf(w.level); return i < 0 ? 99 : i; };
    const q = v => {
      const s = String(v == null ? '' : v);
      return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const head = ['Tedesco', 'Traduzione', 'Tipo', 'Livello', 'Tema', 'Volte viste', 'Risposte giuste', 'Errori',
      'Solidità (giorni)', 'Ultimo ripasso', 'Prossimo ripasso', 'Attiva'];
    const rows = Array.from(db.words.values())
      .sort((a, b) => lv(a) - lv(b) || (a.freq || 1e9) - (b.freq || 1e9) || (a.id < b.id ? -1 : 1))
      .map(w => {
        const s = db.progress.get(w.id) || PT.srs.emptyState();
        const de = w.type === 'noun' ? A[w.art] + ' ' + w.de : w.de;
        return [de, w.it.join(', '), T[w.type] + (w.art === 'pl' ? ' (plurale)' : '') + (w.tense ? ' (' + PT.deck.TENSES[w.tense] + ')' : ''), w.level || '', w.theme,
          s.seen, s.right, s.wrong, s.seen ? s.interval : '', s.last || '', s.due || '', w.active === false ? 'no' : 'sì'];
      });
    const text = '\ufeff' + [head].concat(rows).map(r => r.map(q).join(';')).join('\r\n');
    return { name: 'PilloleDiTedescoProgressi_' + U.stampForFile(now) + '.csv', type: 'text/csv', text };
  }

  // Apre il menu di condivisione di iOS; se non c'è, scarica il file.
  // Restituisce 'shared' | 'downloaded' | 'cancelled'
  async function share(file) {
    const blob = new Blob([file.text], { type: file.type });
    let f = null;
    try { f = new File([blob], file.name, { type: file.type }); } catch (e) { f = null; }
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
      try {
        await navigator.share({ files: [f] });
        return 'shared';
      } catch (err) {
        if (err && err.name === 'AbortError') return 'cancelled';
        throw err;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return 'downloaded';
  }

  // ---- Validazione dell'import: non modifica nulla ----
  // Restituisce { checks: [{label, ok}], error, snap }
  function validate(text) {
    const checks = [
      { key: 'file', label: 'File riconosciuto', ok: null },
      { key: 'version', label: 'Versione compatibile', ok: null },
      { key: 'fields', label: 'Campi completi', ok: null },
      { key: 'values', label: 'Valori coerenti', ok: null }
    ];
    const fail = (k, msg) => {
      const c = checks.find(x => x.key === k); c.ok = false;
      return { checks, error: msg, snap: null };
    };
    const pass = k => { checks.find(x => x.key === k).ok = true; };

    let data;
    try { data = JSON.parse(text); } catch (e) { return fail('file', 'Il file non è un backup leggibile (JSON non valido).'); }
    if (!data || data.app !== APP_ID || !Array.isArray(data.words) || typeof data.progress !== 'object' || data.progress === null) {
      return fail('file', 'Il file non è un backup di Pillole di tedesco.');
    }
    pass('file');

    if (typeof data.format !== 'number' || data.format < 1 || data.format > PT.store.DATA_FORMAT) {
      return fail('version', 'Versione del file non compatibile (formato ' + data.format + ').');
    }
    pass('version');

    const name = (w, i) => 'parola ' + (i + 1) + (w && w.de ? ' (' + w.de + ')' : '');
    for (let i = 0; i < data.words.length; i++) {
      const w = data.words[i];
      if (!w || typeof w !== 'object') return fail('fields', 'Dati mancanti nella ' + name(w, i) + '.');
      const need = [['id', 'identificativo'], ['de', 'parola tedesca'], ['type', 'tipo'], ['it', 'traduzione'], ['theme', 'tema']];
      for (const [f, label] of need) {
        const v = w[f];
        if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) {
          return fail('fields', 'Campo mancante: ' + label + ' della ' + name(w, i) + '.');
        }
      }
      if (w.type === 'noun' && !w.art) return fail('fields', 'Campo mancante: articolo della ' + name(w, i) + '.');
    }
    pass('fields');

    const ids = new Set();
    const isNonNegInt = v => Number.isInteger(v) && v >= 0;
    for (let i = 0; i < data.words.length; i++) {
      const w = data.words[i];
      if (ids.has(w.id)) return fail('values', 'Identificativo ripetuto nella ' + name(w, i) + '.');
      ids.add(w.id);
      if (!PT.deck.TYPES[w.type]) return fail('values', 'Tipo non valido nella ' + name(w, i) + '.');
      if (w.type === 'noun' && !['der', 'die', 'das', 'pl'].includes(w.art)) {
        return fail('values', 'Articolo non valido nella ' + name(w, i) + ': deve essere der, die, das o plurale.');
      }
      if (!Array.isArray(w.it) || w.it.some(t => typeof t !== 'string' || !t.trim())) {
        return fail('values', 'Traduzioni non valide nella ' + name(w, i) + '.');
      }
      if (typeof w.de !== 'string' || typeof w.theme !== 'string') return fail('values', 'Testo non valido nella ' + name(w, i) + '.');
      if (w.level != null && !PT.deck.LEVELS.includes(w.level)) {
        return fail('values', 'Livello non valido nella ' + name(w, i) + ': deve essere tra A1 e C2.');
      }
      if (w.tense != null && (!PT.deck.TENSES[w.tense] || typeof w.base !== 'string' || typeof w.inf !== 'string')) {
        return fail('values', 'Tempo verbale non valido nella ' + name(w, i) + '.');
      }
    }
    for (const [id, s] of Object.entries(data.progress)) {
      const i = data.words.findIndex(w => w.id === id);
      const where = i >= 0 ? name(data.words[i], i) : 'parola con identificativo ' + id;
      if (i < 0) return fail('values', 'Progressi per una parola che non esiste (' + id + ').');
      if (!s || typeof s !== 'object') return fail('values', 'Progressi non validi nella ' + where + '.');
      for (const f of ['interval', 'streak', 'seen', 'right', 'wrong']) {
        if (!isNonNegInt(s[f])) return fail('values', 'Numero non valido (' + f + ') nella ' + where + ': deve essere un intero non negativo.');
      }
      if (s.seen > 0 && !U.isValidDay(s.due)) return fail('values', 'Data di ripasso non valida nella ' + where + '.');
      if (s.last != null && !U.isValidDay(s.last)) return fail('values', 'Data dell\u2019ultimo ripasso non valida nella ' + where + '.');
    }
    const st = data.settings || {};
    for (const f of ['perSession', 'maxNew', 'reverseAfter']) {
      if (st[f] !== undefined && !isNonNegInt(st[f])) return fail('values', 'Impostazione non valida: ' + f + '.');
    }
    if (st.levels !== undefined && (!Array.isArray(st.levels) || !st.levels.length || st.levels.some(l => !PT.deck.LEVELS.includes(l)))) {
      return fail('values', 'Impostazione non valida: livelli delle parole nuove.');
    }
    pass('values');

    // Sessione del giorno: è un di più, quindi se manca (backup più vecchi) o non è valida si ignora
    const d = data.daily;
    const dailyOk = d && typeof d === 'object' && U.isValidDay(d.date) && isNonNegInt(d.total) && isNonNegInt(d.done) &&
      typeof d.finished === 'boolean' && d.counts && ['right', 'hard', 'wrong'].every(k => isNonNegInt(d.counts[k])) &&
      Array.isArray(d.queue) && d.queue.every(e => e && ids.has(e.id) && ['de', 'it'].includes(e.dir));

    return {
      checks, error: null,
      snap: {
        words: data.words, progress: data.progress, settings: st,
        deleted: Array.isArray(data.deleted) ? data.deleted : [],
        daysDone: Array.isArray(data.daysDone) ? data.daysDone.filter(U.isValidDay) : [],
        daily: dailyOk ? d : null,
        lastBackup: data.exportedAt || null, deckVersion: data.deckVersion || 0,
        count: data.words.length, exportedAt: data.exportedAt || null
      }
    };
  }

  PT.backup = { APP_ID, snapshot, jsonFile, csvFile, share, validate };
})(typeof window !== 'undefined' ? window : globalThis);
