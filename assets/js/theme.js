(() => {
  const STORAGE_KEY = 'theme';
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');

  function currentTheme() {
    const attr = root.dataset.theme;
    if (attr === 'dark' || attr === 'light') return attr;
    return media.matches ? 'dark' : 'light';
  }

  function updateButton(btn) {
    if (!btn) return;
    const isDark = currentTheme() === 'dark';
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  }

  function init() {
    const btn = document.querySelector('.theme-toggle');
    if (!btn) return;

    updateButton(btn);

    btn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (_) {}
      updateButton(btn);
    });

    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', () => updateButton(btn));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
