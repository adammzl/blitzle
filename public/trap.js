// Classic script loaded BEFORE the game module. If the game script is blocked, fails to load or throws while starting,
// say so on the loading screen instead of sitting silently at "Starting".
(function () {
  var shown = false;
  function say(msg) {
    shown = true;
    var s = document.getElementById('lstat'), tip = document.getElementById('ltip');
    if (s) { s.textContent = msg; s.style.color = '#ff7a5a'; }
    if (tip) tip.textContent = 'Please send me this message (or a screenshot of this screen).';
  }
  window.addEventListener('error', function (e) {
    if (window.__booted) return;
    var t = e.target;
    say('ERROR: ' + (t && t !== window && (t.src || t.href) ? 'failed to load ' + (t.src || t.href) : (e.message || 'script error')));
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    if (window.__booted) return;
    say('ERROR: ' + ((e.reason && e.reason.message) || e.reason || 'unhandled rejection'));
  });
  setTimeout(function () {
    if (!window.__mainStarted && !shown) say('The game script did not start (blocked or failed to load).');
  }, 6000);
})();
