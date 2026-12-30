/* LABStudio Interactive ‹ › Scrollable Tabs Enhancer (FiscoIA AR / ES / BR) */
(function () {
  'use strict';
  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) { document.documentElement.classList.add('lab-is-standalone'); }

  function boot() {
    const tabs = document.querySelector('.tabs');
    if (!tabs || tabs.dataset.labScrollInit) return;
    tabs.dataset.labScrollInit = '1';

    const shell = document.createElement('div');
    shell.className = 'lab-tabs-shell';
    tabs.parentNode.insertBefore(shell, tabs);
    shell.appendChild(tabs);

    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'lab-tab-arrow lab-tab-prev';
    prev.setAttribute('aria-label', 'Desplazar menú hacia la izquierda');
    prev.innerHTML = '&#8249;';

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'lab-tab-arrow lab-tab-next';
    next.setAttribute('aria-label', 'Desplazar menú hacia la derecha');
    next.innerHTML = '&#8250;';

    shell.insertBefore(prev, tabs);
    shell.appendChild(next);

    function updateArrows() {
      const maxScroll = tabs.scrollWidth - tabs.clientWidth;
      shell.classList.toggle('can-left', tabs.scrollLeft > 4);
      shell.classList.toggle('can-right', maxScroll > 4 && tabs.scrollLeft < maxScroll - 4);
    }

    prev.addEventListener('click', () => tabs.scrollBy({ left: -210, behavior: 'smooth' }));
    next.addEventListener('click', () => tabs.scrollBy({ left: 210, behavior: 'smooth' }));
    tabs.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(updateArrows).observe(tabs);

    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('button.tab');
      if (btn && tabs.contains(btn)) {
        setTimeout(() => {
          btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          setTimeout(updateArrows, 280);
        }, 20);
      }
    });

    updateArrows();
    setTimeout(updateArrows, 350);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
