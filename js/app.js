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

  async function update() {
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
    } catch (e) { /* si ricarica comunque */ }
    location.reload();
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
