/* Pillole di tedesco – calendario di ripasso (moltiplicatori fissi)
   Esiti: 'again' = Non la sapevo, 'hard' = Difficile, 'good' = Bene, 'easy' = Facile */
(function (root) {
  'use strict';
  const PT = (root.PT = root.PT || {});
  const U = PT.util;

  const NEW_INTERVAL = { again: 1, hard: 1, good: 2, easy: 4 };
  const FACTOR = { hard: 1.2, good: 2.5, easy: 3.5 };
  const LEARNED_DAYS = 21; // parola imparata: intervallo di almeno 21 giorni

  function emptyState() {
    return { due: null, interval: 0, streak: 0, seen: 0, right: 0, wrong: 0, last: null };
  }

  function isNew(st) { return !st || st.seen === 0; }
  function isDue(st, today) { return !isNew(st) && st.due <= today; }
  function isEarly(st, today) { return !isNew(st) && st.due > today; }

  // Nuovo intervallo in giorni (0 = la scadenza non cambia, solo per il ripasso in anticipo)
  function nextInterval(st, grade, today) {
    if (isNew(st)) return NEW_INTERVAL[grade];
    if (isEarly(st, today)) return grade === 'again' ? 1 : null; // regola B
    const I = Math.max(1, st.interval);
    if (grade === 'again') return 1;
    return Math.max(I + 1, Math.round(I * FACTOR[grade]));
  }

  // Applica la prima risposta della sessione. Restituisce un nuovo stato.
  function apply(st, grade, today) {
    const s = Object.assign(emptyState(), st || {});
    const interval = nextInterval(s, grade, today);
    if (interval !== null) {
      s.interval = interval;
      s.due = U.addDays(today, interval);
    }
    s.seen += 1;
    if (grade === 'good' || grade === 'easy') { s.right += 1; s.streak += 1; }
    else { s.streak = 0; if (grade === 'again') s.wrong += 1; }
    s.last = today;
    return s;
  }

  // Etichetta sotto i pulsanti: tra quanto la carta tornerà
  function label(st, grade, today, practice) {
    if (grade === 'again') return 'oggi';
    if (practice) return U.formatDays(Math.max(1, U.diffDays(st.due, today)));
    const interval = nextInterval(st, grade, today);
    if (interval === null) return U.formatDays(U.diffDays(st.due, today)); // in anticipo: invariata
    return U.formatDays(interval);
  }

  function isLearned(st) { return !!st && st.seen > 0 && st.interval >= LEARNED_DAYS; }

  // Esito della scrittura → esito del calendario
  const WRITE_TO_GRADE = { right: 'good', partial: 'hard', wrong: 'again' };

  PT.srs = { emptyState, isNew, isDue, isEarly, nextInterval, apply, label, isLearned, WRITE_TO_GRADE, LEARNED_DAYS };
})(typeof window !== 'undefined' ? window : globalThis);
