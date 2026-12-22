/* Pillole di tedesco – voce tedesca dell'iPhone (sintesi vocale del sistema) */
(function (root) {
  'use strict';
  const PT = (root.PT = root.PT || {});
  let voice = null;

  function pickVoice() {
    if (!('speechSynthesis' in root)) return;
    const voices = root.speechSynthesis.getVoices().filter(v => /^de(-|_|$)/i.test(v.lang));
    voice = voices.find(v => /de[-_]DE/i.test(v.lang) && /anna|helena|petra|markus/i.test(v.name)) ||
      voices.find(v => /de[-_]DE/i.test(v.lang)) || voices[0] || null;
  }

  function available() { return 'speechSynthesis' in root; }

  function speak(text) {
    if (!available() || !text) return;
    const s = root.speechSynthesis;
    if (!voice) pickVoice();
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : 'de-DE';
    if (voice) u.voice = voice;
    u.rate = 0.9;
    s.speak(u);
  }

  if (available()) {
    pickVoice();
    if (root.speechSynthesis.addEventListener) root.speechSynthesis.addEventListener('voiceschanged', pickVoice);
  }

  PT.speech = { speak, available };
})(typeof window !== 'undefined' ? window : globalThis);
