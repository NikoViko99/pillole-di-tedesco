/* Pillole di tedesco – funzioni di supporto (date, testo, confronto) */
(function (root) {
  'use strict';
  const PT = (root.PT = root.PT || {});

  // ---- Date: il giorno è una stringa locale AAAA-MM-GG, cambio a mezzanotte ----
  function pad(n) { return String(n).padStart(2, '0'); }

  function todayStr(now) {
    const d = now || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function parseDay(s) {
    const [y, m, d] = s.split('-').map(Number);
    return { y, m, d };
  }

  function addDays(s, n) {
    const { y, m, d } = parseDay(s);
    const dt = new Date(y, m - 1, d + n, 12); // mezzogiorno: niente problemi con l'ora legale
    return todayStr(dt);
  }

  function diffDays(a, b) { // a - b in giorni
    const pa = parseDay(a), pb = parseDay(b);
    return Math.round((Date.UTC(pa.y, pa.m - 1, pa.d) - Date.UTC(pb.y, pb.m - 1, pb.d)) / 86400000);
  }

  function isValidDay(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const { y, m, d } = parseDay(s);
    const dt = new Date(y, m - 1, d, 12);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function stampForFile(now) { // 2026-12-12_14-30
    const d = now || new Date();
    return todayStr(d) + '_' + pad(d.getHours()) + '-' + pad(d.getMinutes());
  }

  function formatDays(n) {
    if (n <= 0) return 'oggi';
    if (n === 1) return '1 giorno';
    if (n < 60) return n + ' giorni';
    const mesi = Math.round(n / 30);
    return mesi + ' mesi';
  }

  // ---- Testo ----
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function collapseSpaces(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  // Toglie accenti e segni diacritici (per ricerche e confronti italiani)
  function stripAccents(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  // Posizioni dei caratteri di "expected" che non trovano corrispondenza in "input" (LCS)
  function diffPositions(input, expected) {
    const a = Array.from(input), b = Array.from(expected);
    const n = a.length, m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const matched = new Array(m).fill(false);
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { matched[j] = true; i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
      else j++;
    }
    const out = [];
    matched.forEach((ok, k) => { if (!ok) out.push(k); });
    return out;
  }

  // Testo con i caratteri indicati evidenziati (HTML)
  function highlightHtml(text, positions) {
    const set = new Set(positions || []);
    return Array.from(text).map((ch, k) =>
      set.has(k) ? '<mark>' + escapeHtml(ch) + '</mark>' : escapeHtml(ch)).join('');
  }

  function shuffle(arr, rnd) {
    const r = rnd || Math.random;
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Mette in grassetto nella frase le parole indicate, cercate in ordine come parole intere.
  // Restituisce null se non le trova tutte.
  function boldWords(text, words) {
    const letter = c => c !== undefined && /[A-Za-z\u00c0-\u024f-]/.test(c);
    let out = '', pos = 0;
    for (const w of words) {
      let i = w ? text.toLowerCase().indexOf(w.toLowerCase(), pos) : -1;
      while (i >= 0 && (letter(text[i - 1]) || letter(text[i + w.length]))) i = text.toLowerCase().indexOf(w.toLowerCase(), i + 1);
      if (i < 0) return null;
      out += escapeHtml(text.slice(pos, i)) + '<b>' + escapeHtml(text.slice(i, i + w.length)) + '</b>';
      pos = i + w.length;
    }
    return out + escapeHtml(text.slice(pos));
  }
  // Frase d'esempio con la parola della carta in grassetto: usa word.mark, altrimenti cerca la parola
  // stessa o (verbi aggiunti a mano) una delle forme coniugate; se non la trova, frase senza grassetto.
  function exampleHtml(word) {
    const v = word.verb || {};
    const tries = [word.mark && word.mark.split('|'), word.de.split(' ')]
      .concat([].concat(v.pres || [], v.prat || [], v.part || []).map(f => f.split(' ')));
    for (const t of tries) {
      const h = t && boldWords(word.ex, t);
      if (h) return h;
    }
    return escapeHtml(word.ex);
  }

  PT.util = {
    boldWords, exampleHtml,
    pad, todayStr, addDays, diffDays, isValidDay, stampForFile, formatDays,
    escapeHtml, collapseSpaces, stripAccents, diffPositions, highlightHtml, shuffle
  };
})(typeof window !== 'undefined' ? window : globalThis);
