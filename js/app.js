/* Pillole di tedesco – avvio, tema, funzionamento offline e controllo di versione */
(function (root) {
  'use strict';
  const PT = root.PT;
  const ST = PT.store;

  function applyTheme() {
    const t = (ST.db.meta.settings && ST.db.meta.settings.theme) || 'auto';
    document.documentElement.dataset.theme = t;
  }

  // Altezza visibile reale (tastiera dell'iPhone compresa) per la schermata di studio
  function trackViewport() {
    const set = () => {
      const v = root.visualViewport;
      const h = v ? v.height : root.innerHeight;
      document.documentElement.style.setProperty('--vvh', h + 'px');
      document.documentElement.style.setProperty('--vvtop', (v ? v.offsetTop : 0) + 'px');
    };
    set();
    if (root.visualViewport) {
      root.visualViewport.addEventListener('resize', set);
      root.visualViewport.addEventListener('scroll', set);
    }
    root.addEventListener('resize', set);
  }

  // ---- Controllo di versione: version.json sull'hosting contro la versione in uso ----
  let checking = false;
  async function checkVersion() {
    if (checking || !navigator.onLine || location.protocol === 'file:') return;
    checking = true;
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const { version } = await r.json();
        if (version && version !== root.APP_VERSION) PT.ui.setNewVersion(version);
      }
    } catch (e) { /* offline o hosting non raggiungibile: si riprova alla prossima apertura */ }
    checking = false;
  }

  // Passa alla versione nuova: aspetta che sia scaricata per intero, la attiva e solo allora ricarica.
  // Finché non è pronta l'app resta usabile; se qualcosa va storto resta la versione attuale.
  let updating = false;
  async function update() {
    if (updating) return;
    const sw = navigator.serviceWorker;
    const reg = sw && await sw.getRegistration().catch(() => null);
    if (!reg) { location.reload(); return; }
    updating = true;
    PT.ui.setUpdating(true);
    const stop = () => {
      if (!updating) return;
      updating = false;
      PT.ui.setUpdating(false);
      PT.ui.toast('Aggiornamento non riuscito: riprova tra poco');
    };
    const timer = setTimeout(stop, 60000);
    sw.addEventListener('controllerchange', () => { if (updating) { clearTimeout(timer); location.reload(); } });
    try {
      if (!reg.waiting) await reg.update();
      const next = reg.waiting || reg.installing;
      if (!next) { clearTimeout(timer); location.reload(); return; } // la versione nuova è già attiva
      const go = () => {
        if (next.state === 'installed') next.postMessage('attiva');
        else if (next.state === 'redundant') { clearTimeout(timer); stop(); }
      };
      next.addEventListener('statechange', go);
      go();
    } catch (e) { clearTimeout(timer); stop(); }
  }

  function registerSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker non registrato', err));
  }

  async function start() {
    trackViewport();
    PT.ui.renderTabbar();
    PT.ui.bind();
    PT.onSaveError = () => PT.ui.toast('Attenzione: salvataggio non riuscito');
    try {
      await ST.load();
    } catch (err) {
      document.getElementById('app').innerHTML =
        '<div class="screen"><h1>Pillole di tedesco</h1><div class="errors">Non riesco ad aprire l\u2019archivio del telefono: ' +
        PT.util.escapeHtml(err && err.message ? err.message : String(err)) + '</div></div>';
      return;
    }
    applyTheme();
    ST.askPersistence();
    if (!PT.ui.resumeIfNeeded()) PT.ui.go('home');
    registerSW();
    checkVersion();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { checkVersion(); PT.ui.onVisible(); }
    });
  }

  PT.app = { applyTheme, update, checkVersion };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(window);
