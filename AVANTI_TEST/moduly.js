/* Moje AVANTI TEST – samostatný modul pro správu modulů (zapínání a vypínání).
   Ukládá pouze nastavení zapnuto/vypnuto do odděleného úložiště AVANTI_TEST.
   Nikdy nemaže ani nemění data samotných modulů. */
(function () {
  'use strict';

  const STORAGE_KEY = 'moje-avanti-modules-v1';
  const GIFTS_DATA_KEY = 'moje-avanti-warehouse-gifts-v1';

  const store = (typeof window.avTestLocal !== 'undefined' && window.avTestLocal)
    ? window.avTestLocal
    : (typeof avTestLocal !== 'undefined' ? avTestLocal : window.localStorage);

  const REGISTRY = [
    {
      id: 'gifts',
      icon: '🎁',
      title: 'Vánoční dárky',
      description: 'Sklad vánočních dárků, import plánů z Excelu a výběr výdeje při nové návštěvě. Po vypnutí zmizí z nabídky i z návštěvy — uložená data a historie zůstanou v bezpečí.',
      configurable: true,
      defaultEnabled: true,
      summary() {
        try {
          const raw = store.getItem(GIFTS_DATA_KEY);
          if (!raw) return 'Zatím bez uložených položek.';
          const d = JSON.parse(raw);
          const items = Array.isArray(d?.items) ? d.items.length : 0;
          const moves = Array.isArray(d?.movements) ? d.movements.length : 0;
          return `V záloze bezpečně uloženo: ${items} položek, ${moves} pohybů.`;
        } catch (_) {
          return 'Data skladu zůstávají bezpečně uložená.';
        }
      }
    },
    {
      id: 'samples',
      icon: '▣',
      title: 'Sklad vzorků',
      description: 'Samostatný sklad vzorků (příjem, inventura, výdeje a historie).',
      configurable: false,
      defaultEnabled: true,
      badge: 'Připravujeme k vypínání'
    },
    {
      id: 'notes',
      icon: '📝',
      title: 'Poznámky',
      description: 'Samostatný modul pracovních poznámek.',
      configurable: false,
      defaultEnabled: true,
      badge: 'Připravujeme k vypínání'
    }
  ];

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
    } catch (e) {
      alert('Nastavení modulů se nepodařilo uložit.');
      return false;
    }
  }

  function isEnabled(id) {
    const def = REGISTRY.find(m => m.id === id);
    if (!def) return true;
    if (!def.configurable) return true;
    const state = readState();
    return typeof state[id] === 'boolean' ? state[id] : def.defaultEnabled;
  }

  function applyVisibility() {
    const root = document.documentElement;
    for (const def of REGISTRY) {
      if (!def.configurable) continue;
      const on = isEnabled(def.id);
      root.setAttribute('data-mod-' + def.id, on ? 'on' : 'off');
      if (def.id === 'gifts' && !on) {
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
  }

  function setEnabled(id, enabled) {
    const def = REGISTRY.find(m => m.id === id);
    if (!def || !def.configurable) return false;
    const next = readState();
    next[id] = Boolean(enabled);
    if (!writeState(next)) return false;
    applyVisibility();
    window.dispatchEvent(new CustomEvent('av-modules-change', { detail: { id, enabled: next[id] } }));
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
      .av-modules-list {
        display: grid;
        gap: 12px;
        margin-top: 10px;
      }
      .av-module-card {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px;
        padding: 14px 16px;
        border: 1px solid #d9dfe8;
        border-radius: 12px;
        background: #fff;
        transition: background .15s, border-color .15s;
      }
      .av-module-card.is-off {
        background: #f5f6f8;
        border-color: #dde1e7;
      }
      .av-module-info {
        display: flex;
        gap: 12px;
        align-items: flex-start;
        min-width: 0;
        flex: 1;
      }
      .av-module-icon {
        font-size: 24px;
        line-height: 1;
        flex: 0 0 32px;
        text-align: center;
        margin-top: 2px;
      }
      .av-module-text {
        min-width: 0;
      }
      .av-module-text strong {
        display: block;
        font-size: 16px;
        color: #1f2430;
        margin-bottom: 3px;
      }
      .av-module-card.is-off .av-module-text strong {
        color: #606773;
      }
      .av-module-desc {
        margin: 0;
        font-size: 13px;
        color: #5c6573;
        line-height: 1.45;
      }
      .av-module-meta {
        margin: 6px 0 0;
        font-size: 12px;
        font-weight: 600;
        color: #1e6b45;
      }
      .av-module-card.is-off .av-module-meta {
        color: #667080;
      }
      .av-module-badge {
        flex: 0 0 auto;
        font-size: 12px;
        font-weight: 600;
        color: #5c6573;
        background: #edf0f5;
        border: 1px solid #d7dde6;
        padding: 6px 10px;
        border-radius: 999px;
        white-space: nowrap;
        align-self: center;
      }
      .av-switch {
        position: relative;
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
        align-self: center;
        padding: 4px 0;
      }
      .av-switch input {
        position: absolute;
        opacity: 0;
        width: 1px;
        height: 1px;
        pointer-events: none;
      }
      .av-switch-track {
        position: relative;
        width: 52px;
        height: 31px;
        border-radius: 999px;
        background: #c8ced8;
        transition: background .18s ease;
        flex: 0 0 52px;
      }
      .av-switch-track::after {
        content: "";
        position: absolute;
        top: 3px;
        left: 3px;
        width: 25px;
        height: 25px;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 2px 5px rgba(0, 0, 0, .2);
        transition: transform .18s ease;
      }
      .av-switch input:checked + .av-switch-track {
        background: #1c8550;
      }
      .av-switch input:checked + .av-switch-track::after {
        transform: translateX(21px);
      }
      .av-switch input:focus-visible + .av-switch-track {
        outline: 3px solid #1758aa;
        outline-offset: 2px;
      }
      .av-switch-label {
        font-size: 13px;
        font-weight: 700;
        color: #1c8550;
        min-width: 54px;
      }
      .av-switch-label.is-off {
        color: #667080;
      }
      .av-modules-note {
        margin: 10px 0 0;
        font-size: 13px;
        color: #556070;
        line-height: 1.45;
      }
      @media (max-width: 560px) {
        .av-module-card {
          flex-wrap: wrap;
        }
        .av-switch, .av-module-badge {
          margin-left: 44px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function renderPanel(host) {
    if (!host) return;
    host.replaceChildren();

    const intro = document.createElement('p');
    intro.className = 'muted';
    intro.style.margin = '0 0 8px';
    intro.textContent = 'Zapni si jen ty moduly, které teď potřebuješ. Po vypnutí modul zmizí z obrazovky, ale jeho uložená data a historie zůstanou bezpečně schované pro další použití.';
    host.appendChild(intro);

    const list = document.createElement('div');
    list.className = 'av-modules-list';

    for (const def of REGISTRY) {
      const on = isEnabled(def.id);
      const card = document.createElement('div');
      card.className = 'av-module-card' + (on ? '' : ' is-off');
      card.dataset.moduleId = def.id;

      const info = document.createElement('div');
      info.className = 'av-module-info';

      const icon = document.createElement('span');
      icon.className = 'av-module-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = def.icon;

      const text = document.createElement('div');
      text.className = 'av-module-text';

      const title = document.createElement('strong');
      title.textContent = def.title;

      const desc = document.createElement('p');
      desc.className = 'av-module-desc';
      desc.textContent = def.description;

      text.append(title, desc);

      if (def.configurable) {
        const meta = document.createElement('p');
        meta.className = 'av-module-meta';
        meta.textContent = (on ? 'Zapnuto · ' : 'Vypnuto · ') + def.summary();
        text.appendChild(meta);
      }

      info.append(icon, text);
      card.appendChild(info);

      if (def.configurable) {
        const label = document.createElement('label');
        label.className = 'av-switch';

        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = on;
        input.setAttribute('aria-label', def.title);

        const track = document.createElement('span');
        track.className = 'av-switch-track';
        track.setAttribute('aria-hidden', 'true');

        const stateText = document.createElement('span');
        stateText.className = 'av-switch-label' + (on ? '' : ' is-off');
        stateText.textContent = on ? 'Zapnuto' : 'Vypnuto';

        input.addEventListener('change', function () {
          const ok = setEnabled(def.id, input.checked);
          if (!ok) {
            input.checked = isEnabled(def.id);
            return;
          }
          renderPanel(host);
          const status = document.getElementById('avModulesStatus');
          if (status) {
            status.textContent = input.checked
              ? `Modul „${def.title}“ je znovu zapnutý. Všechna uložená data jsou k dispozici.`
              : `Modul „${def.title}“ je vypnutý a schovaný. Data zůstala bezpečně uložená — kdykoliv ho můžeš zase zapnout.`;
          }
        });

        label.append(input, track, stateText);
        card.appendChild(label);
      } else {
        const badge = document.createElement('span');
        badge.className = 'av-module-badge';
        badge.textContent = def.badge || 'Trvale zapnuto';
        card.appendChild(badge);
      }

      list.appendChild(card);
    }

    host.appendChild(list);

    const status = document.createElement('p');
    status.id = 'avModulesStatus';
    status.className = 'av-modules-note';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    host.appendChild(status);
  }

  function updateSummaryCount() {
    const el = document.getElementById('avModulesSummaryCount');
    if (!el) return;
    const configurable = REGISTRY.filter(m => m.configurable);
    const active = configurable.filter(m => isEnabled(m.id)).length;
    el.textContent = `${active}/${configurable.length} volitelných zapnuto`;
  }

  function init() {
    injectStyles();
    applyVisibility();
    const host = document.getElementById('avModulesSettingsHost');
    renderPanel(host);
    updateSummaryCount();

    const group = document.getElementById('avModulesSettingsGroup');
    if (group) {
      group.addEventListener('toggle', function () {
        if (group.open) renderPanel(host);
      });
    }

    window.addEventListener('av-modules-change', function () {
      applyVisibility();
      updateSummaryCount();
    });
    window.addEventListener('avanti-warehouse-change', function () {
      if (group?.open) renderPanel(host);
    });
    window.addEventListener('storage', function (e) {
      if (!e.key || e.key.includes(STORAGE_KEY)) {
        applyVisibility();
        updateSummaryCount();
        if (group?.open) renderPanel(host);
      }
    });
  }

  // Okamžité použití stavu i před načtením celé stránky (bez probliknutí).
  injectStyles();
  applyVisibility();

  window.avModules = Object.freeze({
    api: 1,
    version: '1.0.0',
    isEnabled,
    setEnabled,
    list: () => REGISTRY.map(m => ({ id: m.id, title: m.title, configurable: m.configurable, enabled: isEnabled(m.id) })),
    refresh: () => {
      applyVisibility();
      updateSummaryCount();
      renderPanel(document.getElementById('avModulesSettingsHost'));
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
