/* Pillole di tedesco – verifica delle risposte scritte
   Esiti: 'right' (giusta), 'partial' (quasi giusta, conta Difficile), 'wrong' (sbagliata) */
(function (root) {
  'use strict';
  const PT = (root.PT = root.PT || {});
  const U = PT.util;

  const IT_ARTICLE = /^(il|lo|la|i|gli|le|un|uno|una)\s+|^(l|un|dell|nell)'\s*/;

  function cleanApostrophes(s) { return s.replace(/[\u2018\u2019\u02bc`´]/g, "'"); }

  // ---------- Tedesco ----------
  // Piega le differenze di forma: maiuscole, umlaut scritti come ae/oe/ue o senza puntini, ß/ss
  function foldDe(s) {
    return s.toLowerCase()
      .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
      .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  }

  // Descrive l'errore di forma (input ed expected sono già "quasi uguali" secondo foldDe)
  function formMessage(input, expected) {
    const lowNoSz = s => s.toLowerCase().replace(/ß/g, 'ss');
    const upper = s => (s.match(/[A-ZÄÖÜ]/g) || []).length;
    const parts = []; // [forma iniziale, forma dopo "e"]
    if (lowNoSz(input) !== lowNoSz(expected)) parts.push(['Umlaut errato', 'umlaut errato']);
    if (/ß/.test(expected) && !/ß/.test(input)) parts.push(['Manca la ß', 'manca la ß']);
    const firstDiff = input.charAt(0) !== expected.charAt(0) &&
      input.charAt(0).toLowerCase() === expected.charAt(0).toLowerCase();
    if (firstDiff || upper(input) !== upper(expected)) {
      parts.push(/^[A-ZÄÖÜ]/.test(expected) && !/^[A-ZÄÖÜ]/.test(input)
        ? ['Maiuscola mancante', 'maiuscola mancante'] : ['Maiuscole errate', 'maiuscole errate']);
    }
    if (!parts.length) return 'Errore di forma';
    return [parts[0][0]].concat(parts.slice(1).map(x => x[1])).join(' e ');
  }

  function checkGerman(rawInput, word) {
    const input = U.collapseSpaces(cleanApostrophes(rawInput || ''));
    const noun = word.type === 'noun';
    const art = noun ? PT.deck.ARTICLES[word.art] : null;
    const expected = noun ? art + ' ' + word.de : word.de;
    const res = (result, message, typedPart, expPart, offset) => {
      let highlight = [];
      if (result === 'partial') highlight = U.diffPositions(typedPart, expPart).map(k => k + (offset || 0));
      return { result, message, expected, highlight };
    };
    if (!input) return res('wrong', 'Nessuna risposta');

    if (noun) {
      const sp = input.indexOf(' ');
      const first = sp > 0 ? input.slice(0, sp) : input;
      const rest = sp > 0 ? input.slice(sp + 1) : '';
      const firstIsArticle = ['der', 'die', 'das'].includes(first.toLowerCase());
      if (!firstIsArticle) {
        if (foldDe(input) === foldDe(word.de)) return res('wrong', 'Manca l\u2019articolo: ' + art);
        return res('wrong', 'Risposta errata');
      }
      const nounOk = rest === word.de;
      const nounClose = foldDe(rest) === foldDe(word.de);
      if (first.toLowerCase() !== art) {
        return res('wrong', (nounOk || nounClose) ? 'Articolo errato: ' + art : 'Risposta errata');
      }
      if (nounOk) return res('right', 'Giusta');
      if (nounClose) return res('partial', formMessage(rest, word.de) + ': ' + word.de, rest, word.de, art.length + 1);
      return res('wrong', 'Risposta errata');
    }

    if (input === word.de) return res('right', 'Giusta');
    if (foldDe(input) === foldDe(word.de)) return res('partial', formMessage(input, word.de) + ': ' + word.de, input, word.de, 0);
    if (word.tense === 'perf') {
      // "hat/ist … participio": spiega l'errore quando il participio è giusto
      const aux = word.de.split(' ')[0], tail = word.de.slice(aux.length + 1);
      const sp = input.indexOf(' ');
      const first = (sp > 0 ? input.slice(0, sp) : '').toLowerCase(), rest = sp > 0 ? input.slice(sp + 1) : input;
      if (foldDe(input) === foldDe(tail)) return res('wrong', 'Manca l\u2019ausiliare: ' + aux);
      if (foldDe(rest) === foldDe(tail) && (first === 'hat' || first === 'ist')) return res('wrong', 'Ausiliare errato: ' + aux);
    }
    return res('wrong', 'Risposta errata');
  }

  // ---------- Italiano ----------
  // Minuscole, apostrofi uniformi, senza note tra parentesi e senza articolo iniziale
  function normIt(s) {
    let t = U.collapseSpaces(cleanApostrophes(String(s || '')).toLowerCase());
    t = t.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    t = t.replace(IT_ARTICLE, '');
    return U.collapseSpaces(t);
  }
  function foldIt(s) { return U.stripAccents(normIt(s)).replace(/'/g, ''); }

  function checkItalian(rawInput, word) {
    const input = normIt(rawInput);
    const expected = word.it[0];
    if (!input) return { result: 'wrong', message: 'Nessuna risposta', expected, highlight: [] };
    for (const t of word.it) {
      if (normIt(t) === input) return { result: 'right', message: 'Giusta', expected: t, highlight: [] };
    }
    for (const t of word.it) {
      if (foldIt(t) === foldIt(input)) {
        const tn = normIt(t);
        return { result: 'partial', message: 'Accento mancante o errato: ' + t, expected: tn, highlight: U.diffPositions(input, tn) };
      }
    }
    return { result: 'wrong', message: 'Risposta errata', expected, highlight: [] };
  }

  // dir: 'de' = carta tedesca, si risponde in italiano; 'it' = carta italiana, si risponde in tedesco
  function check(rawInput, word, dir) {
    return dir === 'it' ? checkGerman(rawInput, word) : checkItalian(rawInput, word);
  }

  PT.check = { check, checkGerman, checkItalian, foldDe, normIt };
})(typeof window !== 'undefined' ? window : globalThis);
