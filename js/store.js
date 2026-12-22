/* Pillole di tedesco – archivio sul telefono (IndexedDB) con copia in memoria
   La copia in memoria è quella usata dall'app; ogni modifica viene scritta subito su IndexedDB. */
(function (root) {
  'use strict';
  const PT = (root.PT = root.PT || {});

  const DB_NAME = 'pillole-di-tedesco';
  const DB_VERSION = 1;
  const DATA_FORMAT = 3; // versione del formato dati (backup e import); 2 = livello e tipi nuovi, 3 = tempi verbali e frase in italiano

  const DEFAULT_SETTINGS = {
    perSession: 20,      // carte per sessione
    maxNew: 5,           // massimo parole nuove al giorno
    reverseAfter: 2,     // risposte corrette di fila prima della direzione inversa
    answerMode: 'self',  // 'self' = autovalutazione, 'write' = scrittura
    theme: 'auto',       // 'auto' | 'light' | 'dark'
    autoSpeak: true,     // lettura automatica della parola tedesca sul retro
    levels: ['A1', 'A2'] // livelli delle parole nuove proposte (le già viste restano nei ripassi)
  };

  const db = { words: new Map(), progress: new Map(), meta: {} };
  let idb = null;

  function req2p(r) {
    return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  }
  function tx2p(t) {
    return new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  }

  function open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('words')) d.createObjectStore('words', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('progress')) d.createObjectStore('progress', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }

  async function load() {
    idb = await open();
    const t = idb.transaction(['words', 'progress', 'meta'], 'readonly');
    const [words, progress, metaKeys, metaVals] = await Promise.all([
      req2p(t.objectStore('words').getAll()),
      req2p(t.objectStore('progress').getAll()),
      req2p(t.objectStore('meta').getAllKeys()),
      req2p(t.objectStore('meta').getAll())
    ]);
    db.words.clear(); db.progress.clear(); db.meta = {};
    words.forEach(w => db.words.set(w.id, w));
    progress.forEach(p => { const id = p.id; const s = Object.assign({}, p); delete s.id; db.progress.set(id, s); });
    metaKeys.forEach((k, i) => { db.meta[k] = metaVals[i]; });
    db.meta.settings = Object.assign({}, DEFAULT_SETTINGS, db.meta.settings || {});
    db.meta.deleted = db.meta.deleted || [];
    db.meta.daysDone = db.meta.daysDone || [];
    await mergeDeck();
    return db;
  }

  // Aggiunge le parole del mazzo che mancano; non tocca il contenuto di quelle presenti né quelle eliminate.
  // Nelle parole già salvate completa solo ciò che l'utente non ha toccato: livello mancante, frequenza,
  // traduzione della frase, frasi sostituite nel mazzo, temi del prototipo che non esistono più.
  // Passando alla versione 3 i verbi del mazzo tengono solo il presente: gli altri tempi hanno carte proprie.
  async function mergeDeck() {
    const deleted = new Set(db.meta.deleted);
    const byId = new Map(PT.deck.WORDS.map(w => [w.id, w]));
    const splitVerbs = (db.meta.deckVersion || 0) < 3;
    const changed = [];
    for (const w of db.words.values()) {
      const d = byId.get(w.id);
      let ch = false;
      if (d && !w.user) {
        if (!w.level) { w.level = d.level; ch = true; }
        if (w.freq !== d.freq) { w.freq = d.freq; ch = true; }
        const old = PT.deck.EX_OLD[w.id];
        if (old && w.ex === old) { w.ex = d.ex; w.exIt = d.exIt; ch = true; }
        if (w.exIt == null && w.ex === d.ex) { w.exIt = d.exIt; ch = true; }
        if (d.mark && w.mark !== d.mark && w.ex === d.ex) { w.mark = d.mark; ch = true; }
        if (splitVerbs && !d.base && d.verb && w.verb) {
          for (const k of ['aux', 'part', 'prat']) if (k in w.verb && !(k in d.verb)) { delete w.verb[k]; ch = true; }
        }
      }
      if (!PT.deck.THEMES.includes(w.theme) && PT.deck.OLD_THEMES[w.theme]) {
        w.theme = d && !w.user ? d.theme : PT.deck.OLD_THEMES[w.theme];
        ch = true;
      }
      if (ch) changed.push(w);
    }
    for (const w of PT.deck.WORDS) {
      if (db.words.has(w.id) || deleted.has(w.id)) continue;
      const copy = JSON.parse(JSON.stringify(w));
      copy.active = true;
      db.words.set(copy.id, copy);
      changed.push(copy);
    }
    if (changed.length || db.meta.deckVersion !== PT.deck.version) {
      const t = idb.transaction(['words', 'meta'], 'readwrite');
      changed.forEach(w => t.objectStore('words').put(w));
      t.objectStore('meta').put(PT.deck.version, 'deckVersion');
      await tx2p(t);
    }
    db.meta.deckVersion = PT.deck.version;
  }

  function write(stores, fn) {
    const t = idb.transaction(stores, 'readwrite');
    fn(t);
    return tx2p(t).catch(err => { console.error('Errore di salvataggio', err); if (PT.onSaveError) PT.onSaveError(err); throw err; });
  }

  function saveWord(w) {
    db.words.set(w.id, w);
    return write(['words'], t => t.objectStore('words').put(w));
  }

  function deleteWord(id) {
    db.words.delete(id);
    db.progress.delete(id);
    if (!db.meta.deleted.includes(id)) db.meta.deleted.push(id);
    return write(['words', 'progress', 'meta'], t => {
      t.objectStore('words').delete(id);
      t.objectStore('progress').delete(id);
      t.objectStore('meta').put(db.meta.deleted, 'deleted');
    });
  }

  function setMeta(key, val) {
    db.meta[key] = val;
    return write(['meta'], t => t.objectStore('meta').put(val, key));
  }

  // Salvataggio dopo ogni carta: stato della parola e sessione nello stesso passaggio
  function saveAnswer(id, state, sessKey, sess) {
    db.progress.set(id, state);
    db.meta[sessKey] = sess;
    return write(['progress', 'meta'], t => {
      t.objectStore('progress').put(Object.assign({ id }, state));
      t.objectStore('meta').put(sess, sessKey);
    });
  }

  // Sostituisce tutti i dati (import già validato)
  async function replaceAll(snap) {
    const t = idb.transaction(['words', 'progress', 'meta'], 'readwrite');
    ['words', 'progress', 'meta'].forEach(s => t.objectStore(s).clear());
    snap.words.forEach(w => t.objectStore('words').put(w));
    Object.entries(snap.progress).forEach(([id, s]) => t.objectStore('progress').put(Object.assign({ id }, s)));
    const meta = {
      settings: Object.assign({}, DEFAULT_SETTINGS, snap.settings),
      deleted: snap.deleted || [], daysDone: snap.daysDone || [],
      lastBackup: snap.lastBackup || null, deckVersion: snap.deckVersion || 0
    };
    if (snap.daily) meta.daily = snap.daily; // vale solo se è di oggi (vedi dailySession in ui.js)
    Object.entries(meta).forEach(([k, v]) => t.objectStore('meta').put(v, k));
    await tx2p(t);
    await load();
  }

  // Azzera solo i progressi: tutte le parole tornano nuove. Restano parole, modifiche, eliminazioni e impostazioni.
  async function resetProgress() {
    db.progress.clear();
    db.meta.daysDone = [];
    ['daily', 'other', 'resume'].forEach(k => { delete db.meta[k]; });
    await write(['progress', 'meta'], t => {
      t.objectStore('progress').clear();
      const m = t.objectStore('meta');
      m.put([], 'daysDone');
      ['daily', 'other', 'resume'].forEach(k => m.delete(k));
    });
  }

  // Cancella tutto e ricarica il mazzo: come appena installata
  async function resetAll() {
    await write(['words', 'progress', 'meta'], t => ['words', 'progress', 'meta'].forEach(s => t.objectStore(s).clear()));
    await load();
  }

  async function askPersistence() {
    try {
      if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
    } catch (e) { /* non disponibile */ }
    return false;
  }

  PT.store = { db, load, saveWord, deleteWord, setMeta, saveAnswer, replaceAll, resetProgress, resetAll, askPersistence, DEFAULT_SETTINGS, DATA_FORMAT };
})(typeof window !== 'undefined' ? window : globalThis);
