(function initThemeSystem() {
  const THEMES = [
    { id: 'light', label: 'Light Studio', color: '#F97316' },
    { id: 'dark', label: 'Dark Obsidian', color: '#22D3EE' },
    { id: 'ocean', label: 'Cool Glacier', color: '#2563EB' },
    { id: 'mint', label: 'Mint Breeze', color: '#0D9488' },
    { id: 'lavender', label: 'Lavender Mist', color: '#7C3AED' },
  ];

  const STORAGE_KEY = 'portfolio_theme';

  function applyTheme(themeId) {
    const valid = THEMES.some((t) => t.id === themeId) ? themeId : 'light';
    if (valid === 'light') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', valid);
    }
    try {
      localStorage.setItem(STORAGE_KEY, valid);
    } catch {
      // Ignore storage errors
    }
    document.querySelectorAll('.theme-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeId === valid);
    });
  }

  // Apply saved theme immediately before DOMContentLoaded
  let saved = 'light';
  try {
    saved = localStorage.getItem(STORAGE_KEY) || 'light';
  } catch {
    saved = 'light';
  }
  applyTheme(saved);

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('theme-switcher-btn');
    const popover = document.getElementById('theme-popover');
    if (!btn || !popover) return;

    popover.innerHTML = '';
    THEMES.forEach((t) => {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'theme-option';
      opt.dataset.themeId = t.id;

      const dot = document.createElement('span');
      dot.className = 'theme-option-dot';
      dot.style.background = t.color;

      const label = document.createElement('span');
      label.textContent = t.label;

      opt.append(dot, label);
      opt.addEventListener('click', () => {
        applyTheme(t.id);
        popover.classList.add('hidden');
      });
      popover.appendChild(opt);
    });

    applyTheme(saved);

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      popover.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!popover.contains(e.target) && e.target !== btn) {
        popover.classList.add('hidden');
      }
    });
  });
})();
