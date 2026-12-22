/* Pillole di tedesco – interfaccia (schermate, azioni, finestre) */
(function (root) {
  'use strict';
  const PT = root.PT;
  const U = PT.util, SRS = PT.srs, SE = PT.session, ST = PT.store, B = PT.backup, D = PT.deck, CH = PT.check, SP = PT.speech;
  const db = ST.db;
  const esc = U.escapeHtml;
  const $ = s => document.querySelector(s);

  const ICON = {
    study: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="13" height="16" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v13"/></svg>',
    words: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>',
    stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 20V11M12 20V4M19 20v-6"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
  };
  const PRON = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'];
  const REFL = ['mich', 'dich', 'sich', 'uns', 'euch', 'sich'];
  const AUX = { haben: ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'], sein: ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'] };
  const GRADES = [['again', 'Non la sapevo'], ['hard', 'Difficile'], ['good', 'Bene'], ['easy', 'Facile']];
  const TAB_OF = { home: 'study', study: 'study', end: 'study', theme: 'study', words: 'words', form: 'words', stats: 'stats', settings: 'settings', backup: 'settings', import: 'settings' };

  const ui = {
    screen: 'home', p: {},
    study: null,
    words: { q: '', type: '', theme: '', level: '' },
    stats: { sort: 'wrong', dir: 'desc', unseen: false },
    theme: { theme: D.THEMES[0], filter: 'all' },
    form: null, imp: null, newVersion: null, updating: false
  };

  const today = () => U.todayStr();
  const S = () => db.meta.settings;
  const st = id => db.progress.get(id) || SRS.emptyState();
  const deText = w => (w.type === 'noun' ? D.ARTICLES[w.art] + ' ' : '') + w.de;
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  function levelCount(l) {
    let n = 0;
    db.words.forEach(w => { if (w.level === l) n++; });
    return n;
  }
  function allThemes() {
    const set = new Set(D.THEMES);
    db.words.forEach(w => { if (w.theme) set.add(w.theme); });
    return Array.from(set);
  }

  // ---------- Navigazione ----------
  function go(screen, p) {
    if (ui.screen === 'study' && screen !== 'study') ST.setMeta('resume', null);
    ui.screen = screen; ui.p = p || {};
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    const fn = SCREENS[ui.screen] || SCREENS.home;
    $('#app').innerHTML = fn();
    const tab = TAB_OF[ui.screen];
    document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  }

  function renderTabbar() {
    const t = [['study', 'Studia'], ['words', 'Parole'], ['stats', 'Statistiche'], ['settings', 'Impostazioni']];
    $('#tabbar').innerHTML = t.map(([k, l]) => `<button data-act="tab" data-tab="${k}">${ICON[k]}<span>${l}</span></button>`).join('');
  }

  // ---------- Finestre e avvisi ----------
  function sheet(html) {
    const o = $('#overlay');
    o.innerHTML = '<div class="sheet">' + html + '</div>';
    o.classList.add('show');
  }
  function closeSheet() { $('#overlay').classList.remove('show'); $('#overlay').innerHTML = ''; }
  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function backupInfo() {
    const last = db.meta.lastBackup;
    if (!last) return { text: 'mai', days: null, old: true };
    const days = U.diffDays(today(), U.todayStr(new Date(last)));
    const text = days <= 0 ? 'oggi' : days === 1 ? 'ieri' : days + ' giorni fa';
    return { text, days, old: days >= 7 };
  }

  function versionBanner() {
    if (!ui.newVersion) return '';
    return ui.updating
      ? `<div class="banner"><span class="grow">Scarico la versione ${esc(ui.newVersion)}…</span></div>`
      : `<div class="banner"><span class="grow">È disponibile la versione ${esc(ui.newVersion)}.</span><button data-act="update">Aggiorna</button></div>`;
  }

  // ---------- Home ----------
  function dailySession() { const s = db.meta.daily; return s && s.date === today() ? s : null; }

  function homeHtml() {
    const t = today();
    const ds = dailySession();
    let nw, rv;
    if (ds) {
      SE.prune(ds, db);
      nw = ds.queue.filter(e => !e.rep && e.kind === 'new').length;
      rv = ds.queue.filter(e => !e.rep && e.kind === 'rev').length;
    } else { const p = SE.planDaily(db, t); nw = p.news; rv = p.rev; }
    const active = SE.active(db);
    const learned = active.filter(w => SRS.isLearned(st(w.id))).length;
    const anySeen = active.some(w => !SRS.isNew(st(w.id)));
    const streak = SE.streakDays(db.meta.daysDone, t);
    const bi = backupInfo();
    const doneToday = ds && ds.finished;
    let banner = versionBanner();
    if (anySeen && bi.old) {
      banner += `<div class="banner"><span class="dot mid"></span><span class="grow">${bi.days === null ? 'Non hai ancora fatto un backup.' : 'Ultimo backup ' + bi.text + '.'}</span><button data-act="go" data-s="backup">Backup</button></div>`;
    }
    return `<div class="screen">${banner}
      <h1>Pillole di tedesco</h1>
      <div class="tiles">
        <div class="tile panel"><b>${nw}</b><span>nuove oggi</span></div>
        <div class="tile panel"><b>${rv}</b><span>ripassi oggi</span></div>
      </div>
      <div class="stack">
        <button class="btn primary" data-act="daily">Studio giornaliero${doneToday ? ' ✓' : ''}</button>
        <button class="btn" data-act="review">Ripasso</button>
        <button class="btn" data-act="go" data-s="theme">Studio tematico</button>
      </div>
      <div class="home-foot">${plural(learned, 'parola imparata', 'parole imparate')}<br>${plural(streak, 'giorno di fila', 'giorni di fila')}</div>
    </div>`;
  }

  // ---------- Avvio delle sessioni ----------
  function startDaily() {
    let s = dailySession();
    if (!s) { s = SE.buildDaily(db, today()); ST.setMeta('daily', s); }
    SE.prune(s, db);
    if (s.finished) return go('end', { key: 'daily' });
    enterStudy('daily');
  }

  function resumable(s, mode, extra) {
    if (!s || s.finished || s.mode !== mode || s.date !== today()) return false;
    return !extra || Object.keys(extra).every(k => s[k] === extra[k]);
  }

  function startReview() {
    let s = db.meta.other;
    if (!resumable(s, 'review')) {
      s = SE.buildReview(db, today());
      if (!s.total) {
        return sheet(`<div class="title">Niente da ripassare</div><div class="text">Non hai ancora parole già viste. Inizia con lo Studio giornaliero.</div><button class="btn" data-act="closeSheet">Ok</button>`);
      }
      ST.setMeta('other', s);
      if (s.fallback) toast('Nessun ripasso in scadenza: ripassi le parole più deboli');
    }
    SE.prune(s, db);
    if (s.finished) return go('end', { key: 'other' });
    enterStudy('other');
  }

  function startTheme() {
    const { theme, filter } = ui.theme;
    let s = db.meta.other;
    if (!resumable(s, 'theme', { theme, filter })) {
      s = SE.buildTheme(db, today(), theme, filter);
      if (!s.total) return toast('Nessuna parola per questo tema e filtro');
      ST.setMeta('other', s);
    }
    SE.prune(s, db);
    if (s.finished) return go('end', { key: 'other' });
    enterStudy('other');
  }

  function enterStudy(key) {
    ui.study = { key, flipped: false, seenBack: false, res: null, evalAt: 0, input: '', spoken: false };
    ST.setMeta('resume', key);
    go('study');
  }

  // ---------- Studio ----------
  function sess() { return ui.study ? db.meta[ui.study.key] : null; }
  const writeMode = () => S().answerMode === 'write';

  function frontHtml(w, e, write) {
    let lang, big, note = '';
    const tense = w.tense ? D.TENSES[w.tense] : '';
    if (e.dir === 'de') { lang = 'tedesco' + (tense ? ' · ' + tense : ''); big = w.de; }
    else {
      lang = 'italiano'; big = w.it[0];
      const notes = [w.note, tense && tense + ', er/sie/es'].filter(Boolean);
      if (notes.length) note = '(' + notes.join(' · ') + ')';
    }
    const hint = write ? (e.dir === 'de' ? (tense ? 'scrivi l\u2019infinito in italiano' : 'scrivi in italiano') : 'scrivi in tedesco') : 'tocca la carta per girarla';
    return `<div class="front-body"><div class="lang">${lang}</div>
      <div><div class="big">${esc(big)}</div>${note ? `<div class="note">${esc(note)}</div>` : ''}</div>
      <div class="hint">${hint}</div></div>`;
  }

  function conjRows(forms, hl) {
    return forms.map((f, i) => `<div class="r"><span class="p">${PRON[i]}</span><span class="${(hl || []).includes(i) ? 'hl' : ''}">${esc(f)}</span></div>`).join('');
  }

  function verbHtml(w) {
    const v = w.verb;
    if (!v) return '';
    const pres = v.pres && v.pres.length === 6 ? `<div><h4>Presente</h4>${conjRows(v.pres, v.hl)}</div>` : '';
    const prat = v.prat && v.prat.length === 6 ? `<div><h4>Präteritum</h4>${conjRows(v.prat, [])}</div>` : '';
    const refl = /^sich /.test(w.inf || w.de);
    const perf = v.aux && v.part && AUX[v.aux]
      ? `<div><h4>Perfekt</h4>${conjRows(AUX[v.aux].map((a, i) => a + ' ' + (refl ? REFL[i] + ' ' : '') + v.part), [])}</div>` : '';
    if (!pres && !perf && !prat) return '';
    const top = prat && pres ? `<div class="conj-cols">${pres}${prat}</div>` : pres + prat;
    return `<div class="conj${[pres, prat, perf].filter(Boolean).length > 1 ? ' two' : ''}">${top}${perf}</div>`;
  }

  function backHtml(w) {
    const par = [w.inf, w.note].filter(Boolean).join(', '); // nei tempi verbali: infinito tedesco
    const tr = esc(w.it.join(', ')) + (par ? ' <span class="muted">(' + esc(par) + ')</span>' : '');
    const band = w.type === 'noun'
      ? `<div class="band ${w.art}">${D.ARTICLES[w.art]}${w.art === 'pl' ? '<small>plurale</small>' : ''}</div>` : '';
    const ex = w.ex ? `<div class="ex">${U.exampleHtml(w)}</div>${w.exIt ? `<div class="ex-it">${esc(w.exIt)}</div>` : ''}` : '';
    return `${band}<div class="back-body"><div class="back-in"><div class="word">${esc(w.de)}</div><div class="tr">${tr}</div>
      ${w.type === 'verb' ? verbHtml(w) : ''}${ex}</div></div>`;
  }

  function gradesHtml(e) {
    const s = st(e.id), t = today();
    return `<div class="grades ${ui.study.seenBack ? '' : 'wait'}" id="grades">` + GRADES.map(([g, l]) =>
      `<button class="grade" data-act="grade" data-g="${g}"><span>${l}</span><small>${SRS.label(s, g, t, e.rep)}</small></button>`).join('') + '</div>';
  }

  const RES_TITLE = { right: 'Giusta', partial: 'Quasi giusta', wrong: 'Sbagliata' };
  const RES_DOT = { right: 'ok', partial: 'mid', wrong: 'bad' };
  const RES_EFFECT = { right: 'Conta come corretta', partial: 'Conta come Difficile', wrong: 'Conta come Non la sapevo' };

  function resultHtml(r, rep) {
    let msg = esc(r.message);
    if (r.result === 'partial') msg = esc(r.message.split(':')[0]) + ': ' + U.highlightHtml(r.expected, r.highlight);
    const eff = rep ? 'Ripetizione di esercizio: il calendario non cambia' : RES_EFFECT[r.result];
    return `<div class="result" data-act="next"><b>${RES_TITLE[r.result]}</b><div>${r.result === 'right' ? '' : msg}</div>
      <div class="eff">${eff}</div><div class="go">Tocca per continuare</div></div>`;
  }

  function writeHtml(e) {
    const r = ui.study.res;
    const ph = e.dir === 'it' ? 'Scrivi in tedesco' : 'Scrivi in italiano';
    return `<div class="answer ${r ? 'st-' + r.result : ''}" id="answer-box">
        <input id="answer" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
          enterkeyhint="done" placeholder="${ph}" value="${r ? esc(ui.study.input) : ''}" ${r ? 'readonly' : ''}>
        ${r ? `<span class="dot ${RES_DOT[r.result]}"></span>` : ''}</div>
      ${r ? resultHtml(r, ui.study.resRep) : '<div class="write-actions"><button class="btn" data-act="dontknow">Non la so</button></div>'}`;
  }

  function studyHtml() {
    const s = sess();
    const e = ui.study.shown || SE.current(s);
    const w = db.words.get(e.id);
    const write = writeMode();
    const flipped = ui.study.flipped;
    const ord = ui.study.shown ? ui.study.shownOrd : SE.ordinal(s);
    const pct = Math.round((s.done / Math.max(1, s.total)) * 100);
    const showSpeaker = e.dir === 'de' || flipped;
    const cls = 't-' + w.type + (w.type === 'noun' ? ' a-' + w.art : '') + (flipped ? ' flipped' : '');
    return `<div class="study">
      <div class="study-top"><div class="counter">${ord} su ${s.total}</div><div class="grow"></div>
        <button class="mode-chip" data-act="toggleMode">${write ? '✎ Scrittura' : 'Autovalutazione'}</button>
        <button class="icon-btn ${showSpeaker ? '' : 'invisible'}" id="speaker" data-act="speak" aria-label="Ascolta la pronuncia">${ICON.speaker}</button>
      </div>
      <div class="progress"><div style="width:${pct}%"></div></div>
      <div class="card-wrap"><div class="card ${cls}" id="card" data-act="card"><div class="card-inner">
        <div class="face front">${frontHtml(w, e, write)}</div>
        <div class="face back">${backHtml(w)}</div>
      </div></div></div>
      <div class="study-bottom" id="study-bottom">${write ? writeHtml(e) : gradesHtml(e)}</div>
    </div>`;
  }

  function currentWord() {
    const e = ui.study.shown || SE.current(sess());
    return { e, w: db.words.get(e.id) };
  }

  function speakCurrent() {
    const { w } = currentWord();
    SP.speak(deText(w));
  }

  function revealSpeaker() {
    const b = $('#speaker'); if (b) b.classList.remove('invisible');
  }

  // Applica la risposta alla carta corrente e salva subito (progressi + sessione)
  function commit(grade) {
    const s = sess();
    const key = ui.study.key;
    const { entry, first } = SE.answer(s, grade);
    if (s.finished && s.mode === 'daily' && !db.meta.daysDone.includes(s.date)) {
      db.meta.daysDone = db.meta.daysDone.concat([s.date]);
      ST.setMeta('daysDone', db.meta.daysDone);
    }
    if (first) {
      const ns = SRS.apply(db.progress.get(entry.id), grade, today());
      ST.saveAnswer(entry.id, ns, key, s);
    } else {
      ST.setMeta(key, s);
    }
    return { entry, first };
  }

  function nextCard() {
    const s = sess();
    ui.study.flipped = false; ui.study.seenBack = false; ui.study.res = null; ui.study.shown = null;
    ui.study.input = ''; ui.study.spoken = false;
    SE.prune(s, db);
    if (s.finished) { ST.setMeta('resume', null); return go('end', { key: ui.study.key }); }
    render();
    ui.study.shownAt = Date.now();
    if (writeMode()) { const i = $('#answer'); if (i) i.focus(); }
  }

  function flipSelf() {
    ui.study.flipped = !ui.study.flipped;
    $('#card').classList.toggle('flipped', ui.study.flipped);
    if (ui.study.flipped) {
      ui.study.seenBack = true;
      $('#grades').classList.remove('wait');
      revealSpeaker();
      if (S().autoSpeak && !ui.study.spoken) { ui.study.spoken = true; speakCurrent(); }
    }
  }

  function evaluate(giveUp) {
    const { e, w } = currentWord();
    const input = giveUp ? '' : ($('#answer') ? $('#answer').value : '');
    const r = giveUp ? { result: 'wrong', message: 'Non la so', expected: '', highlight: [] } : CH.check(input, w, e.dir);
    const s = sess();
    ui.study.shownOrd = SE.ordinal(s);
    ui.study.shown = e;
    ui.study.resRep = e.rep;
    ui.study.input = input; ui.study.res = r; ui.study.evalAt = Date.now();
    commit(SRS.WRITE_TO_GRADE[r.result]);
    const i = $('#answer'); if (i) i.blur();
    ui.study.flipped = true;
    $('#card').classList.add('flipped');
    $('#study-bottom').innerHTML = writeHtml(e);
    revealSpeaker();
    if (S().autoSpeak) speakCurrent();
  }

  // Tocco sulla carta (o invio): la prima volta valuta, la seconda passa alla carta successiva.
  // Pausa di mezzo secondo contro i doppi tocchi, anche subito dopo la comparsa di una carta nuova.
  function writeTap(fromKey) {
    if (!ui.study.res) {
      if (!fromKey && Date.now() - (ui.study.shownAt || 0) < 500) return;
      return evaluate(false);
    }
    if (Date.now() - ui.study.evalAt < 500) return;
    nextCard();
  }

  // ---------- Fine sessione ----------
  function endHtml() {
    const key = ui.p.key || 'daily';
    const s = db.meta[key];
    const daily = key === 'daily';
    const c = s ? s.counts : { right: 0, hard: 0, wrong: 0 };
    const total = s ? s.total : 0;
    const tm = SE.planDaily(db, U.addDays(today(), 1));
    const title = !total ? (daily ? 'Niente da studiare oggi' : 'Niente da studiare') : daily ? 'Hai finito per oggi' : 'Sessione completata';
    return `<div class="screen">
      <div class="done-check">${ICON.check}</div>
      <h1>${title}</h1>
      <div class="summary"><b>${plural(total, 'carta completata', 'carte completate')}</b><br>
        ${plural(c.right, 'giusta', 'giuste')} · ${plural(c.hard, 'difficile', 'difficili')} · ${c.wrong} da rivedere</div>
      <div class="stack">
        <button class="btn primary" data-act="go" data-s="home">Torna alla home</button>
        <button class="btn" data-act="review">Ripasso</button>
        <button class="btn" data-act="go" data-s="theme">Studio tematico</button>
      </div>
      <div class="home-foot">Domani<br><b>${plural(tm.news, 'nuova', 'nuove')}, ${plural(tm.rev, 'ripasso', 'ripassi')}</b></div>
    </div>`;
  }

  // ---------- Studio tematico ----------
  function themeHtml() {
    const t = ui.theme;
    const themes = allThemes();
    if (!themes.includes(t.theme)) t.theme = themes[0];
    const n = SE.countTheme(db, t.theme, t.filter);
    const cards = Math.min(n, S().perSession);
    const F = [['seen', 'Già viste'], ['new', 'Nuove'], ['all', 'Tutte']];
    return `<div class="screen">
      <div class="subhead"><button class="backlink" data-act="go" data-s="home">‹ Home</button><h1>Studio tematico</h1><span></span></div>
      <h2>Scegli un tema</h2>
      <div class="theme-grid">${themes.map(th => `<button class="chip ${th === t.theme ? 'on' : ''}" data-act="pickTheme" data-v="${esc(th)}">${esc(th)}<small>${plural(SE.countTheme(db, th, 'all'), 'parola', 'parole')}</small></button>`).join('')}</div>
      <h2>Parole da studiare</h2>
      <div class="chips">${F.map(([k, l]) => `<button class="chip ${k === t.filter ? 'on' : ''}" data-act="pickFilter" data-v="${k}">${l}</button>`).join('')}</div>
      <div style="margin-top:18px"><button class="btn primary" data-act="startTheme" ${cards ? '' : 'disabled'}>${cards ? 'Inizia (' + plural(cards, 'carta', 'carte') + ')' : 'Nessuna parola'}</button></div>
      <p class="muted small center">Le risposte contano per il calendario delle parole.<br>La quota di nuove di oggi non cambia.</p>
    </div>`;
  }

  // ---------- Parole ----------
  function stripeClass(w) { return w.type === 'noun' ? 's-' + w.art : 's-' + w.type; }
  function filteredWords() {
    const f = ui.words;
    const q = U.stripAccents(f.q.trim().toLowerCase());
    return Array.from(db.words.values()).filter(w => {
      if (f.type && w.type !== f.type) return false;
      if (f.theme && w.theme !== f.theme) return false;
      if (f.level && w.level !== f.level) return false;
      if (!q) return true;
      const hay = U.stripAccents([deText(w), w.inf || '', w.it.join(' ')].join(' ').toLowerCase()).replace(/ß/g, 'ss');
      return hay.includes(q.replace(/ß/g, 'ss'));
    }).sort((a, b) => a.de.localeCompare(b.de, 'de'));
  }
  function wordRows() {
    const list = filteredWords();
    return `<div class="count">${plural(list.length, 'parola', 'parole')}</div><div class="list">` + list.map(w =>
      `<button class="item ${w.active === false ? 'off' : ''}" data-act="wordMenu" data-id="${esc(w.id)}"><span class="stripe ${stripeClass(w)}"></span>
        <span class="w">${esc(deText(w))}</span><span class="v">${esc(w.it[0])}</span></button>`).join('') + '</div>';
  }
  function wordsHtml() {
    const f = ui.words;
    return `<div class="screen"><h1>Parole</h1>
      <input class="search" id="q" type="search" placeholder="Cerca una parola" value="${esc(f.q)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
      <div class="chips" style="margin:12px 0">
        <button class="chip ${!f.type && !f.theme && !f.level ? 'on' : ''}" data-act="wfAll">Tutte</button>
        <button class="chip ${f.type ? 'on' : ''}" data-act="wfType">${f.type ? esc(D.TYPES[f.type]) : 'Tipo'} ▾</button>
        <button class="chip ${f.theme ? 'on' : ''}" data-act="wfTheme">${f.theme ? esc(f.theme) : 'Tema'} ▾</button>
        <button class="chip ${f.level ? 'on' : ''}" data-act="wfLevel">${f.level ? esc(f.level) : 'Livello'} ▾</button>
      </div>
      <button class="btn primary" data-act="newWord" style="margin-bottom:12px">+ Aggiungi parola</button>
      <div id="wlist">${wordRows()}</div></div>`;
  }

  function wordMenu(id) {
    const w = db.words.get(id);
    if (!w) return;
    const off = w.active === false;
    sheet(`<div class="title">${esc(deText(w))} · ${esc(w.it[0])}</div>
      <button class="btn" data-act="editWord" data-id="${esc(id)}">Modifica</button>
      <button class="btn" data-act="toggleWord" data-id="${esc(id)}">${off ? 'Riattiva' : 'Disattiva'}<span class="muted small">${off ? 'torna nello studio' : 'esce dallo studio'}</span></button>
      <button class="btn danger" data-act="askDelete" data-id="${esc(id)}">Elimina<span class="muted small">chiede conferma</span></button>
      <button class="btn" data-act="closeSheet">Annulla</button>`);
  }

  // ---------- Modulo parola ----------
  function emptyForm() {
    return { id: null, de: '', type: 'noun', art: '', level: '', it: [''], note: '', theme: '', ex: '', exIt: '', tense: '',
      pres: ['', '', '', '', '', ''], aux: '', part: '', prat: ['', '', '', '', '', ''], open: false, errors: [] };
  }
  function formFromWord(w) {
    const v = w.verb || {};
    return { id: w.id, de: w.de, type: w.type, art: w.art || '', level: w.level || '', it: w.it.slice(), note: w.note || '', theme: w.theme, ex: w.ex || '', exIt: w.exIt || '', tense: w.tense || '',
      pres: v.pres ? v.pres.slice() : ['', '', '', '', '', ''], aux: v.aux || '', part: v.part || '',
      prat: v.prat ? v.prat.slice() : ['', '', '', '', '', ''], open: false, errors: [] };
  }

  function formHtml() {
    const f = ui.form;
    const chipsOf = (act, list, cur) => list.map(([k, l]) => `<button class="chip ${k === cur ? 'on' : ''}" data-act="${act}" data-v="${k}">${l}</button>`).join('');
    const pgrid = (field, arr) => '<div class="pgrid">' + PRON.map((p, i) =>
      `<span>${p}</span><input class="input" data-f="${field}" data-i="${i}" value="${esc(arr[i])}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">`).join('') + '</div>';
    const noCorr = 'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"';
    return `<div class="screen">
      <div class="subhead"><button class="backlink" data-act="go" data-s="words">‹ Parole</button><h1>${f.id ? 'Modifica parola' : 'Nuova parola'}</h1><span></span></div>
      ${f.errors.length ? `<div class="errors">${f.errors.map(esc).join('<br>')}</div>` : ''}
      <div class="field"><label>Parola tedesca${f.type === 'verb' ? (f.tense ? ' (' + D.TENSES[f.tense] + ', forma er/sie/es)' : ' (infinito intero, anche se separabile)') : ''}</label>
        <input class="input" data-f="de" value="${esc(f.de)}" ${noCorr}></div>
      <div class="field"><span class="lbl">Tipo</span><div class="chips">${chipsOf('fType', Object.entries(D.TYPES), f.type)}</div></div>
      ${f.type === 'noun' ? `<div class="field"><span class="lbl">Articolo</span><div class="chips">${chipsOf('fArt', Object.entries(D.ARTICLE_LABELS), f.art)}</div></div>` : ''}
      <div class="field"><span class="lbl">Livello</span><div class="chips">${chipsOf('fLevel', D.LEVELS.map(l => [l, l]), f.level)}</div></div>
      <div class="field"><span class="lbl">Traduzione italiana</span>
        ${f.it.map((t, i) => `<div class="tr-row"><input class="input" data-f="it" data-i="${i}" value="${esc(t)}" ${noCorr}>${i > 0 ? `<button class="x" data-act="fDelTr" data-i="${i}" aria-label="Togli">×</button>` : ''}</div>`).join('')}
        <button class="link" data-act="fAddTr">+ traduzione accettata</button></div>
      <div class="field"><label>Nota per parole ambigue (facoltativa, es. «meteo»)</label>
        <input class="input" data-f="note" value="${esc(f.note)}" ${noCorr}></div>
      <div class="field"><label>Tema</label>
        <select class="input" data-f="theme"><option value="">Scegli un tema</option>${allThemes().map(th => `<option ${th === f.theme ? 'selected' : ''}>${esc(th)}</option>`).join('')}</select></div>
      <div class="field"><label>Frase di esempio</label>
        <input class="input" data-f="ex" value="${esc(f.ex)}" ${noCorr}></div>
      <div class="field"><label>Traduzione della frase (facoltativa)</label>
        <input class="input" data-f="exIt" value="${esc(f.exIt)}" ${noCorr}></div>
      ${f.type === 'verb' ? `<details class="conj-form" id="conjForm" ${f.open ? 'open' : ''}><summary>Coniugazione (facoltativa)</summary>
        ${f.tense ? '' : `<div class="lbl muted small">Presente</div>${pgrid('pres', f.pres)}`}
        ${f.tense === 'prat' ? '' : `<div class="field"><span class="lbl">Perfekt: ausiliare</span><div class="chips">${chipsOf('fAux', [['haben', 'haben'], ['sein', 'sein']], f.aux)}</div></div>
        <div class="field"><label>Participio</label><input class="input" data-f="part" value="${esc(f.part)}" ${noCorr}></div>`}
        ${f.tense === 'perf' ? '' : `<div class="lbl muted small">Präteritum${f.tense ? '' : ' (solo sein, haben e modali)'}</div>${pgrid('prat', f.prat)}`}
      </details>` : ''}
      <div class="row2"><button class="btn" data-act="go" data-s="words">Annulla</button><button class="btn primary" data-act="saveWord">Salva</button></div>
    </div>`;
  }

  function saveForm() {
    const f = ui.form;
    const clean = s => U.collapseSpaces(s);
    const errors = [];
    const de = clean(f.de);
    const it = f.it.map(clean).filter(Boolean);
    if (!de) errors.push('Manca la parola tedesca.');
    if (f.type === 'noun' && !f.art) errors.push('Scegli l\u2019articolo.');
    if (!D.LEVELS.includes(f.level)) errors.push('Scegli il livello.');
    if (!it.length) errors.push('Serve almeno una traduzione.');
    if (!f.theme) errors.push('Scegli un tema.');
    let verb = null;
    if (f.type === 'verb') {
      const pres = f.pres.map(clean), prat = f.prat.map(clean), part = clean(f.part);
      const nPres = pres.filter(Boolean).length, nPrat = prat.filter(Boolean).length;
      if (nPres && nPres < 6) errors.push('Presente: compila tutte e sei le forme o lascialo vuoto.');
      if (nPrat && nPrat < 6) errors.push('Präteritum: compila tutte e sei le forme o lascialo vuoto.');
      if (!!f.aux !== !!part) errors.push('Perfekt: servono sia l\u2019ausiliare sia il participio, o nessuno dei due.');
      if (nPres === 6 || (f.aux && part) || nPrat === 6) {
        const old = f.id && db.words.get(f.id) && db.words.get(f.id).verb;
        const samePres = old && old.pres && old.pres.join('|') === pres.join('|');
        verb = { pres: nPres === 6 ? pres : null, hl: samePres ? (old.hl || []) : [], aux: f.aux || null, part: part || null };
        if (nPrat === 6) verb.prat = prat;
      }
    }
    if (errors.length) { f.errors = errors; render(); window.scrollTo(0, 0); return; }
    const old = f.id ? db.words.get(f.id) : null;
    const w = Object.assign({}, old || { id: 'u' + Date.now().toString(36), user: true, created: Date.now(), active: true, freq: null }, {
      de, type: f.type, level: f.level, it, note: clean(f.note), theme: f.theme, ex: clean(f.ex), exIt: clean(f.exIt)
    });
    if (f.type !== 'verb') { delete w.tense; delete w.base; delete w.inf; }
    if (old && old.ex !== w.ex) delete w.mark; // frase cambiata: le parole in grassetto si cercano di nuovo
    if (f.type === 'noun') w.art = f.art; else delete w.art;
    if (verb) w.verb = verb; else delete w.verb;
    ST.saveWord(w);
    toast(old ? 'Parola modificata' : 'Parola aggiunta');
    ui.form = null;
    go('words');
  }

  // ---------- Statistiche ----------
  function statsHtml() {
    const o = ui.stats;
    const key = { wrong: 'wrong', seen: 'seen', interval: 'interval' }[o.sort];
    const all = Array.from(db.words.values());
    const seenN = all.filter(w => !SRS.isNew(st(w.id))).length;
    const list = all.filter(w => o.unseen || !SRS.isNew(st(w.id))).sort((a, b) => {
      const d = (st(a.id)[key] || 0) - (st(b.id)[key] || 0);
      return (o.dir === 'desc' ? -d : d) || a.de.localeCompare(b.de, 'de');
    });
    const val = w => {
      const s = st(w.id);
      if (SRS.isNew(s)) return 'mai vista';
      if (o.sort === 'wrong') return plural(s.wrong, 'errore', 'errori');
      if (o.sort === 'seen') return plural(s.seen, 'volta', 'volte');
      return plural(s.interval, 'giorno', 'giorni');
    };
    const C = [['wrong', 'Errori'], ['seen', 'Viste'], ['interval', 'Solidità']];
    return `<div class="screen"><h1>Statistiche</h1>
      <div class="count">Ordina per</div>
      <div class="chips">${C.map(([k, l]) => `<button class="chip ${k === o.sort ? 'on' : ''}" data-act="statSort" data-v="${k}">${l}${k === o.sort ? (o.dir === 'desc' ? ' ↓' : ' ↑') : ''}</button>`).join('')}</div>
      <div class="panel" style="margin:14px 0"><div class="set-row"><span class="lbl">Includi parole mai viste</span>
        <button class="switch ${o.unseen ? 'on' : ''}" data-act="statUnseen" aria-label="Includi parole mai viste"></button></div></div>
      <div class="count">${plural(seenN, 'parola vista', 'parole viste')} su ${all.length}</div>
      <div class="list">${list.map(w => `<div class="item ${w.active === false ? 'off' : ''}"><span class="stripe ${stripeClass(w)}"></span>
        <span class="w">${esc(deText(w))}</span><span class="v">${val(w)}</span></div>`).join('') || '<p class="muted center">Nessuna parola vista finora.</p>'}</div>
    </div>`;
  }

  // ---------- Impostazioni ----------
  const LIMITS = { perSession: [5, 200, 5], maxNew: [0, 50, 1], reverseAfter: [1, 10, 1] };
  function stepper(k) {
    return `<div class="stepper"><button data-act="step" data-k="${k}" data-d="-1" aria-label="Meno">−</button><b>${S()[k]}</b><button data-act="step" data-k="${k}" data-d="1" aria-label="Più">+</button></div>`;
  }
  function seg(k, opts) {
    return `<div class="seg">${opts.map(([v, l]) => `<button class="${S()[k] === v ? 'on' : ''}" data-act="setOpt" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  }
  function settingsHtml() {
    const bi = backupInfo();
    return `<div class="screen">${versionBanner()}<h1>Impostazioni</h1>
      <div class="panel settings">
        <div class="set-row"><span class="lbl">Carte per sessione<small>studio giornaliero, ripasso e tematico</small></span>${stepper('perSession')}</div>
        <div class="set-row"><span class="lbl">Parole nuove al giorno<small>massimo, se c'è spazio dopo i ripassi</small></span>${stepper('maxNew')}</div>
        <div class="set-row"><span class="lbl">Direzione inversa dopo<small>risposte corrette di fila</small></span>${stepper('reverseAfter')}</div>
        <div class="set-row set-col"><span class="lbl">Livelli delle parole nuove<small>scelta multipla; le parole già viste restano nei ripassi</small></span>
          <div class="chips level-chips">${D.LEVELS.map(l => `<button class="chip ${(S().levels || []).includes(l) ? 'on' : ''}" data-act="toggleLevel" data-v="${l}">${l}<small>${levelCount(l)}</small></button>`).join('')}</div></div>
        <div class="set-row"><span class="lbl">Modalità di risposta</span>${seg('answerMode', [['self', 'Autovalutazione'], ['write', 'Scrittura']])}</div>
        <div class="set-row"><span class="lbl">Tema</span>${seg('theme', [['auto', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']])}</div>
        <div class="set-row"><span class="lbl">Voce tedesca automatica<small>legge la parola quando giri la carta</small></span>
          <button class="switch ${S().autoSpeak ? 'on' : ''}" data-act="toggleSpeak" aria-label="Voce tedesca automatica"></button></div>
        <button class="set-row" data-act="go" data-s="backup"><span class="lbl">Backup<small>ultimo: ${bi.text}</small></span>${bi.old ? '<span class="dot mid"></span>' : ''}<span class="chev">›</span></button>
      </div>
      <p class="muted small center">Le modifiche ai numeri valgono dalla prossima sessione;<br>per lo Studio giornaliero già iniziato oggi, da domani.</p>
      <h2>Ricomincia da zero</h2>
      <div class="panel settings">
        <button class="set-row" data-act="askReset" data-v="progress"><span class="lbl">Azzera i progressi<small>tutte le parole tornano nuove</small></span><span class="chev">›</span></button>
        <button class="set-row" data-act="askReset" data-v="all"><span class="lbl">Cancella tutto<small>come appena installata</small></span><span class="chev">›</span></button>
      </div>
      <div class="version">Pillole di tedesco · versione ${esc(root.APP_VERSION || '')}</div>
    </div>`;
  }

  // ---------- Backup e import ----------
  function backupHtml() {
    const bi = backupInfo();
    return `<div class="screen">
      <div class="subhead"><button class="backlink" data-act="go" data-s="settings">‹ Indietro</button><h1>Backup</h1><span></span></div>
      <div class="panel backup-box"><div class="grow"><div class="muted small">Ultimo backup</div><b>${bi.text}</b></div>${bi.old ? '<span class="dot mid"></span>' : '<span class="dot ok"></span>'}</div>
      <p class="muted small" style="margin:6px 4px 16px">${bi.old ? 'Ti conviene salvarne uno.' : 'Backup recente.'}</p>
      <div class="stack">
        <button class="btn" data-act="exportJson" style="flex-direction:column;align-items:flex-start;gap:0">Esporta backup<span class="muted small">Si può reimportare</span></button>
        <button class="btn" data-act="exportCsv" style="flex-direction:column;align-items:flex-start;gap:0">Esporta progressi<span class="muted small">File CSV per Excel</span></button>
        <button class="btn" data-act="pickImport" style="flex-direction:column;align-items:flex-start;gap:0">Importa backup<span class="muted small">Con controllo del file</span></button>
      </div>
      <input type="file" id="importFile" accept=".json,application/json" class="hidden">
      <p class="muted small" style="margin:16px 4px">Il nome del file contiene data e ora dell'export. Il menu di condivisione ti fa scegliere dove salvarlo (File, iCloud Drive, posta…).</p>
    </div>`;
  }

  function importHtml() {
    const r = ui.imp;
    if (!r) return backupHtml();
    const dotOf = c => c.ok === true ? 'ok' : c.ok === false ? 'bad' : 'off';
    const checks = `<div class="panel checks">${r.checks.map(c => `<div class="${c.ok === false ? 'fail' : ''}"><span class="dot ${dotOf(c)}"></span>${c.label}</div>`).join('')}</div>`;
    let body;
    if (r.error) {
      body = `<div class="errors">${esc(r.error)}</div>
        <p class="muted">I dati attuali non sono stati modificati.</p>
        <button class="btn" data-act="closeImport">Chiudi</button>`;
    } else {
      const when = r.snap.exportedAt ? new Date(r.snap.exportedAt) : null;
      const whenTxt = when && !isNaN(when) ? ' · export del ' + when.toLocaleDateString('it-IT') + ' ' + when.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '';
      body = `<p>${plural(r.snap.count, 'parola', 'parole')}${whenTxt}</p>
        <p class="muted small">Importando, tutti i dati attuali (parole, progressi e impostazioni) vengono sostituiti da quelli del file. Prima puoi esportarli.</p>
        <div class="stack">
          <button class="btn" data-act="exportJson">Esporta prima i dati attuali</button>
          <div class="row2"><button class="btn" data-act="closeImport">Annulla</button><button class="btn primary" data-act="doImport">Importa</button></div>
        </div>`;
    }
    return `<div class="screen">
      <div class="subhead"><button class="backlink" data-act="closeImport">‹ Indietro</button><h1>Importa backup</h1><span></span></div>
      <div class="panel file-name">${esc(r.name)}</div>${checks}${body}</div>`;
  }

  async function doExport(kind) {
    const f = kind === 'json' ? B.jsonFile(db) : B.csvFile(db);
    try {
      const r = await B.share(f);
      if (r === 'cancelled') return;
      if (kind === 'json') { await ST.setMeta('lastBackup', new Date().toISOString()); render(); }
      toast(kind === 'json' ? 'Backup esportato' : 'Progressi esportati');
    } catch (err) {
      toast('Export non riuscito: ' + (err && err.message ? err.message : err));
    }
  }

  async function readImport(file) {
    const text = await file.text();
    const res = B.validate(text);
    ui.imp = Object.assign({ name: file.name }, res);
    go('import');
  }

  async function doImport() {
    const r = ui.imp;
    if (!r || r.error) return;
    try {
      await ST.replaceAll(r.snap);
      ui.imp = null; ui.study = null;
      PT.app.applyTheme();
      toast('Import completato');
      go('home');
    } catch (err) {
      toast('Import non riuscito: ' + (err && err.message ? err.message : err));
    }
  }

  const SCREENS = {
    home: homeHtml, study: studyHtml, end: endHtml, theme: themeHtml, words: wordsHtml,
    form: formHtml, stats: statsHtml, settings: settingsHtml, backup: backupHtml, import: importHtml
  };

  // ---------- Azioni ----------
  const ACTIONS = {
    tab(el) {
      const t = el.dataset.tab;
      go({ study: 'home', words: 'words', stats: 'stats', settings: 'settings' }[t]);
    },
    go(el) { closeSheet(); go(el.dataset.s); },
    closeSheet,
    update() { PT.app.update(); },
    daily() { closeSheet(); startDaily(); },
    review() { closeSheet(); startReview(); },
    startTheme,
    pickTheme(el) { ui.theme.theme = el.dataset.v; render(); },
    pickFilter(el) { ui.theme.filter = el.dataset.v; render(); },

    card() {
      if (ui.screen !== 'study') return;
      if (writeMode()) writeTap(); else flipSelf();
    },
    next() { if (writeMode()) writeTap(); },
    dontknow() { if (!ui.study.res) evaluate(true); },
    speak() { speakCurrent(); },
    grade(el) {
      if (!ui.study.seenBack) return;
      commit(el.dataset.g);
      nextCard();
    },
    toggleMode() {
      if (ui.study && ui.study.res) return; // a risposta valutata si cambia dalla carta successiva
      const m = writeMode() ? 'self' : 'write';
      ST.setMeta('settings', Object.assign({}, S(), { answerMode: m }));
      ui.study.flipped = false; ui.study.seenBack = false; ui.study.spoken = false;
      render();
      if (m === 'write') { const i = $('#answer'); if (i) i.focus(); }
    },

    wfAll() { ui.words.type = ''; ui.words.theme = ''; ui.words.level = ''; render(); },
    wfType() {
      sheet(`<div class="title">Tipo</div><button class="btn" data-act="wfSetType" data-v="">Tutti i tipi</button>` +
        Object.entries(D.TYPES).map(([k, l]) => `<button class="btn" data-act="wfSetType" data-v="${k}">${l}</button>`).join(''));
    },
    wfSetType(el) { ui.words.type = el.dataset.v; closeSheet(); render(); },
    wfTheme() {
      sheet(`<div class="title">Tema</div><button class="btn" data-act="wfSetTheme" data-v="">Tutti i temi</button>` +
        allThemes().map(th => `<button class="btn" data-act="wfSetTheme" data-v="${esc(th)}">${esc(th)}</button>`).join(''));
    },
    wfSetTheme(el) { ui.words.theme = el.dataset.v; closeSheet(); render(); },
    wfLevel() {
      sheet(`<div class="title">Livello</div><button class="btn" data-act="wfSetLevel" data-v="">Tutti i livelli</button>` +
        D.LEVELS.map(l => `<button class="btn" data-act="wfSetLevel" data-v="${l}">${l}<span class="muted small">${plural(levelCount(l), 'parola', 'parole')}</span></button>`).join(''));
    },
    wfSetLevel(el) { ui.words.level = el.dataset.v; closeSheet(); render(); },
    wordMenu(el) { wordMenu(el.dataset.id); },
    newWord() { ui.form = emptyForm(); go('form'); },
    editWord(el) { closeSheet(); ui.form = formFromWord(db.words.get(el.dataset.id)); go('form'); },
    toggleWord(el) {
      const w = Object.assign({}, db.words.get(el.dataset.id));
      w.active = w.active === false;
      ST.saveWord(w); closeSheet(); render();
      toast(w.active ? 'Parola riattivata' : 'Parola disattivata');
    },
    askDelete(el) {
      const w = db.words.get(el.dataset.id);
      sheet(`<div class="title">Eliminare «${esc(deText(w))}»?</div>
        <div class="text">La parola e i suoi progressi vengono cancellati del tutto. Non tornerà con gli aggiornamenti del mazzo.</div>
        <button class="btn danger" data-act="doDelete" data-id="${esc(w.id)}">Elimina</button>
        <button class="btn" data-act="closeSheet">Annulla</button>`);
    },
    askReset(el) {
      const all = el.dataset.v === 'all';
      sheet(`<div class="title">${all ? 'Cancellare tutto?' : 'Azzerare i progressi?'}</div>
        <div class="text">${all
          ? 'Spariscono progressi, statistiche, parole aggiunte, modifiche ed eliminazioni. Le impostazioni tornano quelle iniziali.'
          : 'Tutte le parole tornano nuove; statistiche, giorni di fila e sessione di oggi ripartono da zero. Le impostazioni e le parole che hai aggiunto, modificato o eliminato restano come sono.'}
          Non si può annullare: se vuoi una copia, fai prima un backup.</div>
        <button class="btn danger" data-act="doReset" data-v="${el.dataset.v}">${all ? 'Cancella tutto' : 'Azzera i progressi'}</button>
        <button class="btn" data-act="go" data-s="backup">Fai prima un backup</button>
        <button class="btn" data-act="closeSheet">Annulla</button>`);
    },
    async doReset(el) {
      const all = el.dataset.v === 'all';
      closeSheet();
      try {
        if (all) await ST.resetAll(); else await ST.resetProgress();
        ui.study = null; ui.form = null; ui.imp = null;
        PT.app.applyTheme();
        go('home');
        toast(all ? 'Cancellato tutto' : 'Progressi azzerati');
      } catch (err) {
        toast('Operazione non riuscita: ' + (err && err.message ? err.message : err));
      }
    },
    doDelete(el) { ST.deleteWord(el.dataset.id); closeSheet(); render(); toast('Parola eliminata'); },

    fType(el) { ui.form.type = el.dataset.v; render(); },
    fArt(el) { ui.form.art = el.dataset.v; render(); },
    fLevel(el) { ui.form.level = el.dataset.v; render(); },
    fAux(el) { ui.form.aux = ui.form.aux === el.dataset.v ? '' : el.dataset.v; render(); },
    fAddTr() {
      ui.form.it.push(''); render();
      const ins = document.querySelectorAll('[data-f="it"]'); ins[ins.length - 1].focus();
    },
    fDelTr(el) { ui.form.it.splice(Number(el.dataset.i), 1); render(); },
    saveWord: saveForm,

    statSort(el) {
      const o = ui.stats;
      if (o.sort === el.dataset.v) o.dir = o.dir === 'desc' ? 'asc' : 'desc';
      else { o.sort = el.dataset.v; o.dir = 'desc'; }
      render();
    },
    statUnseen() { ui.stats.unseen = !ui.stats.unseen; render(); },

    step(el) {
      const k = el.dataset.k, [min, max, step] = LIMITS[k];
      const v = Math.min(max, Math.max(min, S()[k] + Number(el.dataset.d) * step));
      ST.setMeta('settings', Object.assign({}, S(), { [k]: v })); render();
    },
    setOpt(el) {
      ST.setMeta('settings', Object.assign({}, S(), { [el.dataset.k]: el.dataset.v }));
      if (el.dataset.k === 'theme') PT.app.applyTheme();
      render();
    },
    toggleLevel(el) {
      const l = el.dataset.v, cur = S().levels || [];
      const on = cur.includes(l);
      if (on && cur.length === 1) return toast('Serve almeno un livello');
      const levels = D.LEVELS.filter(x => x === l ? !on : cur.includes(x));
      ST.setMeta('settings', Object.assign({}, S(), { levels })); render();
    },
    toggleSpeak() { ST.setMeta('settings', Object.assign({}, S(), { autoSpeak: !S().autoSpeak })); render(); },

    exportJson() { doExport('json'); },
    exportCsv() { doExport('csv'); },
    pickImport() { const i = $('#importFile'); i.value = ''; i.click(); },
    closeImport() { ui.imp = null; go('backup'); },
    doImport
  };

  // ---------- Eventi ----------
  function onClick(ev) {
    const el = ev.target.closest('[data-act]');
    if (!el) { if (ev.target.id === 'overlay') closeSheet(); return; }
    const fn = ACTIONS[el.dataset.act];
    if (fn) fn(el, ev);
  }

  function onInput(ev) {
    const t = ev.target;
    if (t.id === 'q') { ui.words.q = t.value; $('#wlist').innerHTML = wordRows(); return; }
    if (ui.screen === 'form' && t.dataset.f) {
      const f = t.dataset.f;
      if (t.dataset.i !== undefined) ui.form[f][Number(t.dataset.i)] = t.value;
      else ui.form[f] = t.value;
    }
  }

  function onKey(ev) {
    if (ev.key !== 'Enter') return;
    if (ev.target.id === 'answer') { ev.preventDefault(); writeTap(true); }
    else if (ev.target.id === 'q') { ev.target.blur(); }
  }

  function bind() {
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', ev => {
      if (ev.target.id === 'importFile' && ev.target.files[0]) readImport(ev.target.files[0]);
      if (ev.target.tagName === 'SELECT') onInput(ev);
    });
    document.addEventListener('keydown', onKey);
    document.addEventListener('toggle', ev => { if (ev.target.id === 'conjForm' && ui.form) ui.form.open = ev.target.open; }, true);
    // In scrittura il tocco sulla carta o su "Non la so" non deve togliere il focus al campo (computer)
    document.addEventListener('mousedown', ev => {
      if (ui.screen === 'study' && writeMode() && ui.study && !ui.study.res && ev.target.closest('#card, [data-act="dontknow"]')) ev.preventDefault();
    });
    // Barra in basso nascosta mentre la tastiera è aperta
    document.addEventListener('focusin', ev => { if (ev.target.matches('input:not([type=file]), textarea, select')) document.body.classList.add('kb'); });
    document.addEventListener('focusout', () => setTimeout(() => {
      const a = document.activeElement;
      if (!a || !a.matches('input, textarea, select')) document.body.classList.remove('kb');
    }, 50));
  }

  function resumeIfNeeded() {
    const key = db.meta.resume;
    if (!key) return false;
    const s = db.meta[key];
    if (!s || s.finished || s.date !== today()) { ST.setMeta('resume', null); return false; }
    SE.prune(s, db);
    if (s.finished) return false;
    ui.study = { key, flipped: false, seenBack: false, res: null, evalAt: 0, input: '', spoken: false };
    ui.screen = 'study';
    render();
    return true;
  }

  function onVisible() {
    if (ui.screen === 'home') render();
  }

  PT.ui = { ui, render, go, bind, renderTabbar, resumeIfNeeded, toast, onVisible,
    setUpdating(b) { ui.updating = b; if (['home', 'settings'].includes(ui.screen)) render(); },
    setNewVersion(v) { ui.newVersion = v; if (['home', 'settings'].includes(ui.screen)) render(); } };
})(window);
