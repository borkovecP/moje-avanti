/* Moje AVANTI TEST – napojení modulu Vánoční dárky do existující Správy modulů (#av275Manager).
   Ukládá pouze stav připojeno/odpojeno do odděleného úložiště AVANTI_TEST.
   Nikdy nemaže ani nemění data skladu ani historie návštěv. */
(function () {
  'use strict';

  const STORAGE_KEY = 'moje-avanti-modules-v1';
  const GIFTS_DATA_KEY = 'moje-avanti-warehouse-gifts-v1';

  const store = (typeof window.avTestLocal !== 'undefined' && window.avTestLocal)
    ? window.avTestLocal
    : (typeof avTestLocal !== 'undefined' ? avTestLocal : window.localStorage);

  function readState() {
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeState(next) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(next));
      return true;
    } catch (_) {
      alert('Nastavení modulu se nepodařilo uložit.');
      return false;
    }
  }

  function isEnabled(id) {
    if (id !== 'gifts') return true;
    const state = readState();
    return typeof state.gifts === 'boolean' ? state.gifts : true;
  }

  function giftsSummary() {
    try {
      const raw = store.getItem(GIFTS_DATA_KEY);
      if (!raw) return 'Zatím bez uložených položek.';
      const d = JSON.parse(raw);
      const items = Array.isArray(d?.items) ? d.items.length : 0;
      const moves = Array.isArray(d?.movements) ? d.movements.length : 0;
      return `Uloženo v zařízení: ${items} položek, ${moves} pohybů.`;
    } catch (_) {
      return 'Uložená data skladu zůstávají v bezpečí.';
    }
  }

  function applyVisibility() {
    const on = isEnabled('gifts');
    document.documentElement.setAttribute('data-mod-gifts', on ? 'on' : 'off');
    if (!on) {
      const whGifts = document.getElementById('whGifts');
      const whOverview = document.getElementById('whOverview');
      if (whGifts && !whGifts.hidden) {
        whGifts.hidden = true;
        if (whOverview) whOverview.hidden = false;
      }
      const giftPanel = document.getElementById('av210VisitGiftPanel');
      if (giftPanel) giftPanel.hidden = true;
    }
  }

  function setEnabled(id, enabled) {
    if (id !== 'gifts') return false;
    const next = readState();
    next.gifts = Boolean(enabled);
    if (!writeState(next)) return false;
    applyVisibility();
    window.dispatchEvent(new CustomEvent('av-modules-change', { detail: { id: 'gifts', enabled: next.gifts } }));
    return true;
  }

  function injectStyles() {
    if (document.getElementById('avModulesStyle')) return;
    const style = document.createElement('style');
    style.id = 'avModulesStyle';
    style.textContent = `
      html[data-mod-gifts="off"] #whOpenGifts,
      html[data-mod-gifts="off"] #whGifts,
      html[data-mod-gifts="off"] #av210VisitGiftPanel {
        display: none !important;
      }
    `;
    document.head.appendChild(style);
  }

  function updateUnit() {
    const stateEl = document.getElementById('avGiftsModuleState');
    const metaEl = document.getElementById('avGiftsModuleMeta');
    const btn = document.getElementById('avGiftsModuleToggle');
    if (!stateEl || !metaEl || !btn) return;
    const on = isEnabled('gifts');
    stateEl.textContent = on
      ? 'Připojeno — zobrazuje se ve Skladech i při nové návštěvě. Po odpojení zmizí z nabídky, ale data a historie zůstanou bezpečně uložené.'
      : 'Odpojeno — modul je schovaný ze Skladů i z nové návštěvy. Kdykoliv ho můžeš zase připojit.';
    metaEl.textContent = giftsSummary();
    btn.textContent = on ? 'Odpojit modul' : 'Připojit Vánoční dárky';
    btn.className = on ? 'secondary' : '';
    btn.style.cssText = on ? '' : 'background:#1c8550;color:#fff';
  }

  function mountIntoManager() {
    const dialog = document.getElementById('av275Manager');
    if (!dialog) return false;
    if (document.getElementById('avGiftsModuleUnit')) {
      updateUnit();
      return true;
    }

    const unit = document.createElement('div');
    unit.className = 'av275unit';
    unit.id = 'avGiftsModuleUnit';
    unit.innerHTML =
      '<h3>Vánoční dárky</h3>' +
      '<p id="avGiftsModuleState"></p>' +
      '<p id="avGiftsModuleMeta" style="font-weight:600;color:#3d4d68"></p>' +
      '<div class="av275line"><button type="button" id="avGiftsModuleToggle"></button></div>';
    dialog.append(unit);

    const btn = document.getElementById('avGiftsModuleToggle');
    btn.addEventListener('click', function () {
      const on = isEnabled('gifts');
      if (on) {
        if (!confirm('Odpojit Vánoční dárky?\n\nModul zmizí ze Skladů i z nové návštěvy. Všechny uložené položky a historie zůstanou bezpečně v zařízení pro další použití.')) return;
        setEnabled('gifts', false);
      } else {
        setEnabled('gifts', true);
      }
      updateUnit();
    });

    // Aktualizace počtu položek pokaždé při otevření Správy modulů.
    if (typeof MutationObserver !== 'undefined') {
      const obs = new MutationObserver(function () {
        if (dialog.open) updateUnit();
      });
      obs.observe(dialog, { attributes: true, attributeFilter: ['open'] });
    }

    updateUnit();
    return true;
  }

  function init() {
    injectStyles();
    applyVisibility();
    mountIntoManager();

    window.addEventListener('av-modules-change', function () {
      applyVisibility();
      updateUnit();
    });
    window.addEventListener('avanti-warehouse-change', updateUnit);
    window.addEventListener('storage', function (e) {
      if (!e.key || e.key.includes(STORAGE_KEY) || e.key.includes(GIFTS_DATA_KEY)) {
        applyVisibility();
        updateUnit();
      }
    });
  }

  // Okamžité použití stavu i před načtením stránky (bez probliknutí).
  injectStyles();
  applyVisibility();

  window.avModules = Object.freeze({
    api: 1,
    version: '1.1.0',
    isEnabled,
    setEnabled,
    refresh: () => {
      applyVisibility();
      updateUnit();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
