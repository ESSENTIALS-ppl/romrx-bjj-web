/* Shared mobile menu for ROMRx +BJJ public pages. */
(function () {
  function init() {
    var header = document.querySelector('.pub-header');
    if (!header) return;
    var button = header.querySelector('.pub-menu');
    var links = header.querySelector('.pub-links');
    if (!button || !links) return;
    function setOpen(open) {
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
      button.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      links.classList.toggle('is-open', open);
    }
    button.addEventListener('click', function () { setOpen(button.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') { setOpen(false); button.focus(); }
    });
    document.addEventListener('click', function (e) { if (!header.contains(e.target)) setOpen(false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
