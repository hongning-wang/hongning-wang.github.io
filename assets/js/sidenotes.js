(() => {
  const MIN_VIEWPORT_WIDTH = 1200;
  const GAP_PX = 36;
  const RIGHT_MARGIN_PX = 24;
  const MIN_SIDENOTE_WIDTH = 180;
  const MAX_SIDENOTE_WIDTH = 280;
  const MIN_VERTICAL_GAP = 16;

  function initProse(prose) {
    const footnotesRoot = prose.querySelector('.footnotes');
    if (!footnotesRoot) return;

    const footnoteMap = new Map();
    for (const li of footnotesRoot.querySelectorAll('ol > li[id]')) {
      footnoteMap.set(li.id, li);
    }
    if (footnoteMap.size === 0) return;

    const refs = Array.from(prose.querySelectorAll('a.footnote[href^="#"]'));
    if (refs.length === 0) return;

    const layer = document.createElement('div');
    layer.className = 'sidenotes-layer';
    layer.setAttribute('aria-label', 'Sidenotes');

    const items = [];
    let pinnedItem = null;

    function setActive(item, active) {
      item.aside.classList.toggle('is-active', active);
      item.sup.classList.toggle('is-active', active);
    }

    function clearPinned() {
      if (!pinnedItem) return;
      setActive(pinnedItem, false);
      pinnedItem = null;
    }

    for (const link of refs) {
      const targetId = decodeURIComponent(link.getAttribute('href').slice(1));
      const sourceLi = footnoteMap.get(targetId);
      if (!sourceLi) continue;

      const sup = link.closest('sup') || link;
      const label = (link.textContent || '').trim();

      const aside = document.createElement('aside');
      aside.className = 'sidenote';
      aside.setAttribute('role', 'note');
      if (label) {
        aside.setAttribute('aria-label', `Footnote ${label}`);
      }

      const clone = sourceLi.cloneNode(true);
      clone.removeAttribute('id');
      for (const el of clone.querySelectorAll('[id]')) {
        el.removeAttribute('id');
      }
      for (const backlink of clone.querySelectorAll('a.reversefootnote')) {
        const prev = backlink.previousSibling;
        if (prev && prev.nodeType === Node.TEXT_NODE) {
          prev.textContent = prev.textContent.replace(/[\s\u00a0]+$/, '');
        }
        backlink.remove();
      }

      while (clone.firstChild) {
        aside.appendChild(clone.firstChild);
      }

      if (label) {
        const num = document.createElement('span');
        num.className = 'sidenote-number';
        num.setAttribute('aria-hidden', 'true');
        num.textContent = label;

        const firstParagraph = aside.querySelector('p');
        if (firstParagraph) {
          firstParagraph.prepend(num);
        } else {
          aside.prepend(num);
        }
      }

      layer.appendChild(aside);

      const item = { link, sup, aside };
      items.push(item);

      const onEnter = () => {
        if (pinnedItem && pinnedItem !== item) setActive(pinnedItem, false);
        setActive(item, true);
      };
      const onLeave = () => {
        if (pinnedItem !== item) setActive(item, false);
        if (pinnedItem) setActive(pinnedItem, true);
      };

      sup.addEventListener('mouseenter', onEnter);
      sup.addEventListener('mouseleave', onLeave);
      aside.addEventListener('mouseenter', onEnter);
      aside.addEventListener('mouseleave', onLeave);

      link.addEventListener('click', (event) => {
        if (!prose.classList.contains('sidenotes-visible')) return;
        event.preventDefault();
        if (pinnedItem === item) {
          clearPinned();
          return;
        }
        clearPinned();
        pinnedItem = item;
        setActive(item, true);

        const rect = aside.getBoundingClientRect();
        if (rect.top < 16 || rect.bottom > window.innerHeight - 16) {
          aside.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    }

    if (items.length === 0) return;

    document.addEventListener('click', (event) => {
      if (!pinnedItem) return;
      if (pinnedItem.sup.contains(event.target) || pinnedItem.aside.contains(event.target)) {
        return;
      }
      clearPinned();
    });

    prose.classList.add('has-sidenotes');
    prose.appendChild(layer);

    let rafId = 0;

    function layout() {
      rafId = 0;
      const viewportWidth = document.documentElement.clientWidth;
      const proseRect = prose.getBoundingClientRect();
      const available = viewportWidth - proseRect.right - GAP_PX - RIGHT_MARGIN_PX;

      if (viewportWidth < MIN_VIEWPORT_WIDTH || available < MIN_SIDENOTE_WIDTH) {
        prose.classList.remove('sidenotes-visible');
        if (prose.style.minHeight) prose.style.minHeight = '';
        clearPinned();
        return;
      }

      const width = Math.min(MAX_SIDENOTE_WIDTH, Math.floor(available));
      layer.style.left = `${Math.round(proseRect.width + GAP_PX)}px`;
      layer.style.width = `${width}px`;
      prose.classList.add('sidenotes-visible');

      let cursor = 0;
      for (const item of items) {
        const refRect = item.sup.getBoundingClientRect();
        const desiredTop = Math.max(0, refRect.top - proseRect.top);
        const top = Math.max(desiredTop, cursor);
        item.aside.style.top = `${Math.round(top)}px`;
        cursor = top + item.aside.offsetHeight + MIN_VERTICAL_GAP;
      }

      const lastContent = Array.from(prose.children)
        .reverse()
        .find((el) => el !== layer);
      const naturalHeight = lastContent
        ? lastContent.getBoundingClientRect().bottom - proseRect.top
        : proseRect.height;
      const neededHeight = cursor > 0 ? cursor - MIN_VERTICAL_GAP : 0;
      const nextMinHeight = neededHeight > naturalHeight ? `${Math.ceil(neededHeight)}px` : '';
      if (prose.style.minHeight !== nextMinHeight) {
        prose.style.minHeight = nextMinHeight;
      }
    }

    function scheduleLayout() {
      if (rafId) return;
      rafId = window.requestAnimationFrame(layout);
    }

    function bindMathJax() {
      if (window.MathJax && window.MathJax.startup && window.MathJax.startup.promise) {
        window.MathJax.startup.promise.then(scheduleLayout);
      }
    }

    layout();
    window.addEventListener('resize', scheduleLayout, { passive: true });
    window.addEventListener('load', () => {
      scheduleLayout();
      bindMathJax();
    });

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(scheduleLayout);
      ro.observe(prose);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(scheduleLayout);
    }

    bindMathJax();
  }

  function init() {
    for (const prose of document.querySelectorAll('.prose')) {
      initProse(prose);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
