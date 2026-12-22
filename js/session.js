/* Pillole di tedesco – costruzione e avanzamento delle sessioni di studio
   db = { words: Map(id → parola), progress: Map(id → stato), meta: { settings, ... } } */
(function (root) {
  'use strict';
  const PT = (root.PT = root.PT || {});
  const U = PT.util, SRS = PT.srs;

  const REPEAT_AFTER = 5; // "Non la sapevo": la carta torna dopo 5 altre carte
  const UNLOCK_DAYS = 7;  // Perfekt e Präteritum: solo quando la carta del presente ha almeno questo intervallo

  function st(db, id) { return db.progress.get(id) || SRS.emptyState(); }
  function active(db) { return Array.from(db.words.values()).filter(w => w.active !== false); }

  function byDue(db) {
    return (a, b) => {
      const sa = st(db, a.id), sb = st(db, b.id);
      return sa.due < sb.due ? -1 : sa.due > sb.due ? 1 : (sa.interval - sb.interval) || (a.id < b.id ? -1 : 1);
    };
  }
  function byWeakness(db) {
    return (a, b) => {
      const sa = st(db, a.id), sb = st(db, b.id);
      return (sa.interval - sb.interval) || (sb.wrong - sa.wrong) ||
        ((sa.last || '') < (sb.last || '') ? -1 : (sa.last || '') > (sb.last || '') ? 1 : 0) || (a.id < b.id ? -1 : 1);
    };
  }

  function dueList(db, day, words) {
    return (words || active(db)).filter(w => SRS.isDue(st(db, w.id), day)).sort(byDue(db));
  }
  function seenList(db, words) {
    return (words || active(db)).filter(w => !SRS.isNew(st(db, w.id)));
  }

  // Parole nuove proponibili: quelle aggiunte a mano sempre; quelle del mazzo solo dei livelli scelti
  function levelOk(db, w) {
    const lv = db.meta.settings.levels || [];
    return !!w.user || lv.includes(w.level);
  }
  // Le carte dei tempi verbali (w.base = carta del presente) aspettano che il presente sia solido
  function unlocked(db, w) {
    return !w.base || st(db, w.base).interval >= UNLOCK_DAYS;
  }
  function newList(db, words) {
    return (words || active(db)).filter(w => SRS.isNew(st(db, w.id)) && levelOk(db, w) && unlocked(db, w));
  }

  // Ordine delle parole nuove: prima quelle aggiunte a mano (in ordine di inserimento),
  // poi quelle del mazzo per livello (A1, A2, …) e, dentro il livello, per frequenza
  // con un mix proporzionale tra i tipi.
  function orderNew(db, words) {
    const cands = newList(db, words);
    const user = cands.filter(w => w.user).sort((a, b) => (a.created || 0) - (b.created || 0));
    const out = user.slice();
    const levels = PT.deck.LEVELS.filter(l => cands.some(w => !w.user && w.level === l));
    for (const lv of levels) {
      const queues = {}, total = {}, intro = {};
      for (const w of active(db)) {
        if (w.user || w.level !== lv) continue;
        const isNew = SRS.isNew(st(db, w.id));
        if (isNew && !unlocked(db, w)) continue; // non ancora proponibile: non conta nel mix
        total[w.type] = (total[w.type] || 0) + 1;
        if (!isNew) intro[w.type] = (intro[w.type] || 0) + 1;
      }
      for (const w of cands) {
        if (w.user || w.level !== lv) continue;
        (queues[w.type] = queues[w.type] || []).push(w);
      }
      Object.values(queues).forEach(q => q.sort((a, b) => (a.freq || 1e9) - (b.freq || 1e9) || (a.id < b.id ? -1 : 1)));
      for (;;) {
        let best = null;
        for (const t of Object.keys(queues)) {
          if (!queues[t].length) continue;
          const r = (intro[t] || 0) / total[t];
          const f = queues[t][0].freq || 1e9;
          if (!best || r < best.r || (r === best.r && f < best.f)) best = { t, r, f };
        }
        if (!best) break;
        out.push(queues[best.t].shift());
        intro[best.t] = (intro[best.t] || 0) + 1;
      }
    }
    return out;
  }

  function dirFor(db, w, rnd) {
    const s = st(db, w.id);
    const n = db.meta.settings.reverseAfter;
    return s.streak >= n ? (rnd() < 0.5 ? 'it' : 'de') : 'de';
  }

  function makeSession(db, mode, day, words, kinds, rnd, extra) {
    const r = rnd || Math.random;
    const queue = words.map((w, k) => ({ id: w.id, dir: dirFor(db, w, r), kind: kinds[k], rep: false }));
    return Object.assign({
      mode, date: day, total: queue.length, done: 0, queue,
      counts: { right: 0, hard: 0, wrong: 0 }, finished: queue.length === 0, started: Date.now()
    }, extra || {});
  }

  // Quante carte avrebbe lo Studio giornaliero di quel giorno
  function planDaily(db, day) {
    const S = db.meta.settings.perSession, N = db.meta.settings.maxNew;
    const rev = Math.min(S, dueList(db, day).length);
    const avail = orderNew(db).length;
    const nw = Math.max(0, Math.min(N, S - rev, avail));
    return { rev, news: nw };
  }

  function buildDaily(db, day, rnd) {
    const S = db.meta.settings.perSession, N = db.meta.settings.maxNew;
    const rev = dueList(db, day).slice(0, S);
    const news = orderNew(db).slice(0, Math.max(0, Math.min(N, S - rev.length)));
    return makeSession(db, 'daily', day, rev.concat(news),
      rev.map(() => 'rev').concat(news.map(() => 'new')), rnd);
  }

  // Ripasso: carte in scadenza (oltre il limite giornaliero); se non ce ne sono, le già viste più deboli
  function buildReview(db, day, rnd) {
    const S = db.meta.settings.perSession;
    let list = dueList(db, day).slice(0, S);
    let fallback = false;
    if (!list.length) { list = seenList(db).sort(byWeakness(db)).slice(0, S); fallback = true; }
    return makeSession(db, 'review', day, list, list.map(() => 'rev'), rnd, { fallback });
  }

  // Studio tematico: filter = 'seen' | 'new' | 'all'
  function themeWords(db, theme) { return active(db).filter(w => w.theme === theme); }

  function buildTheme(db, day, theme, filter, rnd) {
    const S = db.meta.settings.perSession;
    const words = themeWords(db, theme);
    const due = dueList(db, day, words);
    const dueIds = new Set(due.map(w => w.id));
    const otherSeen = seenList(db, words).filter(w => !dueIds.has(w.id)).sort(byWeakness(db));
    const news = orderNew(db, words);
    let list, kinds;
    if (filter === 'seen') { list = due.concat(otherSeen); kinds = list.map(() => 'rev'); }
    else if (filter === 'new') { list = news; kinds = list.map(() => 'new'); }
    else {
      list = due.concat(news, otherSeen);
      kinds = due.map(() => 'rev').concat(news.map(() => 'new'), otherSeen.map(() => 'rev'));
    }
    list = list.slice(0, S); kinds = kinds.slice(0, S);
    return makeSession(db, 'theme', day, list, kinds, rnd, { theme, filter });
  }

  // Parole disponibili per tema e filtro (le nuove solo dei livelli scelti)
  function countTheme(db, theme, filter) {
    const words = themeWords(db, theme);
    const nNew = newList(db, words).length;
    const nSeen = seenList(db, words).length;
    if (filter === 'new') return nNew;
    if (filter === 'seen') return nSeen;
    return nNew + nSeen;
  }

  // ---- Avanzamento ----
  function current(sess) { return sess && sess.queue.length ? sess.queue[0] : null; }

  // Numero mostrato nel contatore "n su T": una carta che ritorna non lo fa salire
  function ordinal(sess) {
    const e = current(sess);
    if (!e) return sess.total;
    return e.rep ? Math.max(1, sess.done) : sess.done + 1;
  }

  // Registra l'esito della carta corrente. Restituisce { entry, first }.
  function answer(sess, grade) {
    const e = sess.queue.shift();
    const first = !e.rep;
    if (first) {
      sess.done += 1;
      if (grade === 'good' || grade === 'easy') sess.counts.right += 1;
      else if (grade === 'hard') sess.counts.hard += 1;
      else sess.counts.wrong += 1;
    }
    if (grade === 'again') {
      const at = Math.min(REPEAT_AFTER, sess.queue.length);
      sess.queue.splice(at, 0, Object.assign({}, e, { rep: true }));
    }
    if (!sess.queue.length) sess.finished = true;
    return { entry: e, first };
  }

  // Toglie dalla coda le parole eliminate o disattivate nel frattempo
  function prune(sess, db) {
    if (!sess) return;
    const keep = [];
    for (const e of sess.queue) {
      const w = db.words.get(e.id);
      if (w && w.active !== false) keep.push(e);
      else if (!e.rep) sess.total = Math.max(0, sess.total - 1);
    }
    sess.queue = keep;
    if (!keep.length) sess.finished = true;
  }

  // Giorni di fila con lo Studio giornaliero completato
  function streakDays(daysDone, today) {
    const set = new Set(daysDone || []);
    let d = set.has(today) ? today : U.addDays(today, -1);
    let n = 0;
    while (set.has(d)) { n++; d = U.addDays(d, -1); }
    return n;
  }

  PT.session = {
    REPEAT_AFTER, UNLOCK_DAYS, active, dueList, seenList, newList, orderNew, planDaily, buildDaily, buildReview, buildTheme,
    themeWords, countTheme, current, ordinal, answer, prune, streakDays
  };
})(typeof window !== 'undefined' ? window : globalThis);
