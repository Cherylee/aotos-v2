(function () {
  if (window.__aotosSupHubInit) return;
  window.__aotosSupHubInit = true;

  function norm(s) {
    return String(s || '').toLowerCase().trim();
  }

  function escHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function initSupportHub() {
    var scope = document.getElementById('MainContent') || document;
    var rootCheck = scope.querySelector('.sup-v1');
    if (!rootCheck) return;

    function buildIndex() {
      var manuals = [];
      scope.querySelectorAll('[data-manual-model]').forEach(function (card) {
        var titleEl = card.querySelector('.sup-v1__manual-info strong');
        var metaEl = card.querySelector('.sup-v1__manual-meta');
        manuals.push({
          id: card.id,
          model: card.dataset.manualModel || '',
          title: card.dataset.searchTitle || (titleEl ? titleEl.textContent.trim() : ''),
          meta: card.dataset.searchMeta || (metaEl ? metaEl.textContent.trim() : ''),
          href: card.getAttribute('href') || '#',
          type: 'manual'
        });
      });

      var battery = [];
      scope.querySelectorAll('[data-bat-card]').forEach(function (card) {
        var h3 = card.querySelector('h3');
        var ul = card.querySelector('ul');
        battery.push({
          id: card.id,
          title: h3 ? h3.textContent.trim() : '',
          meta: card.dataset.searchMeta || 'Battery & Charging',
          snippet: ul ? ul.textContent.trim() : '',
          type: 'battery'
        });
      });

      var errors = [];
      scope.querySelectorAll('[data-err-item]').forEach(function (card) {
        var codeEl = card.querySelector('.sup-v1__code');
        var nameEl = card.querySelector('.sup-v1__err-name');
        var fixEl = card.querySelector('.sup-v1__err-fix');
        var code = codeEl ? codeEl.textContent.trim() : '';
        var name = nameEl ? nameEl.textContent.trim() : '';
        errors.push({
          id: card.id,
          code: code,
          cat: card.dataset.errCat || '',
          title: code && name ? code + ' — ' + name : name || code,
          meta: card.dataset.errCatLabel || '',
          snippet: fixEl ? fixEl.textContent.trim() : '',
          type: 'error'
        });
      });

      var faqs = [];
      scope.querySelectorAll('[data-faq-item]').forEach(function (item) {
        var sumEl = item.querySelector('summary');
        var bodyEl = item.querySelector('.sup-v1__faq-body');
        faqs.push({
          id: item.id,
          cat: item.dataset.faqCat || '',
          title: sumEl ? sumEl.textContent.trim() : '',
          meta: item.dataset.faqCatLabel || '',
          snippet: bodyEl ? bodyEl.textContent.trim() : '',
          type: 'faq'
        });
      });

      return { manuals: manuals, battery: battery, errors: errors, faqs: faqs };
    }

    function flashHighlight(el) {
      if (!el) return;
      el.classList.remove('is-search-hit');
      void el.offsetWidth;
      el.classList.add('is-search-hit');
      setTimeout(function () {
        el.classList.remove('is-search-hit');
      }, 1800);
    }

    function scrollRailItemIntoView(el) {
      if (!el || !el.parentElement) return;
      var rail = el.parentElement;
      if (rail.scrollWidth <= rail.clientWidth + 2) return;
      var targetLeft = el.offsetLeft - (rail.clientWidth - el.offsetWidth) / 2;
      rail.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }

    // 1. Model filter (syncs Manuals + Maintenance contextual note)
    function applyModel(modelId) {
      var modelBtns = scope.querySelectorAll('[data-model-btn]');
      var manualCards = scope.querySelectorAll('[data-manual-model]');
      var manualCountEl = scope.querySelector('[data-manual-count]');
      var contextNote = scope.querySelector('[data-ebike-context-note]');
      var contextText = scope.querySelector('[data-ebike-context-text]');
      var contextManualLink = scope.querySelector('[data-ebike-context-manual]');

      var selectedBtn = null;
      modelBtns.forEach(function (b) {
        var active = b.dataset.modelBtn === modelId;
        if (active) selectedBtn = b;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      var visibleCount = 0;
      var matchedCard = null;
      manualCards.forEach(function (card) {
        var show = modelId === 'all' || card.dataset.manualModel === modelId;
        card.hidden = !show;
        if (show) {
          visibleCount++;
          if (card.dataset.manualModel === modelId) matchedCard = card;
        }
      });

      if (manualCountEl) {
        manualCountEl.textContent =
          visibleCount === manualCards.length
            ? visibleCount + ' manuals'
            : visibleCount + ' of ' + manualCards.length + ' manuals';
      }

      if (contextNote && selectedBtn) {
        var modelCat = selectedBtn.dataset.modelCat || 'all';
        var isNonEbike = modelCat !== 'all' && modelCat !== 'ebike';
        contextNote.hidden = !isNonEbike;
        if (isNonEbike && contextText && contextManualLink) {
          var fullName = selectedBtn.dataset.modelFull || selectedBtn.textContent.trim();
          var shortName = selectedBtn.dataset.modelShort || fullName;
          var tpl =
            contextNote.dataset.contextTemplate ||
            'The Battery & E01–E29 guide below applies to FLUX T26 / X26 e-bikes. Viewing {model}.';
          contextText.textContent = tpl.replace('{model}', fullName);

          if (matchedCard && matchedCard.getAttribute('href')) {
            contextManualLink.href = matchedCard.getAttribute('href');
            contextManualLink.textContent = 'Open ' + shortName + ' PDF';
            contextManualLink.hidden = false;
          } else {
            contextManualLink.hidden = true;
          }
        }
      }
    }

    // 2. Maintenance Tabs
    function switchMtTab(tabId) {
      var mtTabs = scope.querySelectorAll('[data-mt-tab]');
      var mtPanels = scope.querySelectorAll('[data-mt-panel]');
      mtTabs.forEach(function (t) {
        var active = t.dataset.mtTab === tabId;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      mtPanels.forEach(function (p) {
        p.hidden = p.dataset.mtPanel !== tabId;
      });
    }

    // 3. Error Codes filter & live search
    var errCat = 'all';
    function filterErrors() {
      var errSearch = scope.querySelector('[data-err-search]');
      var errItems = scope.querySelectorAll('[data-err-item]');
      var errEmpty = scope.querySelector('[data-err-empty]');
      var q = errSearch ? norm(errSearch.value) : '';
      var shown = 0;

      errItems.forEach(function (el) {
        var matchCat = errCat === 'all' || el.dataset.errCat === errCat;
        var matchQ = !q || norm(el.textContent).indexOf(q) !== -1;
        el.hidden = !(matchCat && matchQ);
        if (!el.hidden) shown++;
      });

      if (errEmpty) errEmpty.hidden = shown > 0;
    }

    // 4. FAQ Category filter & Expand/Collapse All
    function syncToggleAllState() {
      var toggleAllBtn = scope.querySelector('[data-sup-toggle-all]');
      var faqAccordion = document.getElementById('sup-faq-accordion');
      if (!toggleAllBtn || !faqAccordion) return;
      var visible = Array.prototype.filter.call(
        faqAccordion.querySelectorAll(':scope > details'),
        function (d) {
          return !d.hidden;
        }
      );
      var allOpen = visible.length > 0 && visible.every(function (d) {
        return d.open;
      });
      toggleAllBtn.setAttribute('aria-expanded', allOpen ? 'true' : 'false');
    }

    function handleToggleAll() {
      var toggleAllBtn = scope.querySelector('[data-sup-toggle-all]');
      var faqAccordion = document.getElementById('sup-faq-accordion');
      if (!toggleAllBtn || !faqAccordion) return;
      var expand = toggleAllBtn.getAttribute('aria-expanded') !== 'true';
      faqAccordion.querySelectorAll(':scope > details').forEach(function (d) {
        if (!d.hidden) d.open = expand;
      });
      syncToggleAllState();
    }

    // 5. Search Jump
    function jumpToHit(hit) {
      var gResults = scope.querySelector('[data-global-results]');
      if (gResults) gResults.hidden = true;

      if (hit.type === 'manual') {
        applyModel('all');
        var mEl = document.getElementById(hit.id);
        if (mEl) {
          mEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          flashHighlight(mEl);
        }
      } else if (hit.type === 'battery') {
        switchMtTab('battery');
        var bEl = document.getElementById(hit.id);
        if (bEl) {
          bEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          flashHighlight(bEl);
        }
      } else if (hit.type === 'error') {
        switchMtTab('errors');
        errCat = 'all';
        scope.querySelectorAll('[data-err-cat-btn]').forEach(function (x) {
          var isAll = x.dataset.errCatBtn === 'all';
          x.classList.toggle('is-active', isAll);
          x.setAttribute('aria-pressed', isAll ? 'true' : 'false');
        });
        var errSearch = scope.querySelector('[data-err-search]');
        if (errSearch) errSearch.value = '';
        filterErrors();
        var eEl = document.getElementById(hit.id);
        if (eEl) {
          eEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          flashHighlight(eEl);
        }
      } else if (hit.type === 'faq') {
        scope.querySelectorAll('[data-faq-cat-btn]').forEach(function (x) {
          var isAll = x.dataset.faqCatBtn === 'all';
          x.classList.toggle('is-active', isAll);
          x.setAttribute('aria-pressed', isAll ? 'true' : 'false');
        });
        scope.querySelectorAll('[data-faq-item]').forEach(function (d) {
          d.hidden = false;
        });
        var fEl = document.getElementById(hit.id);
        if (fEl) {
          fEl.open = true;
          syncToggleAllState();
          fEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          flashHighlight(fEl);
        }
      }
    }

    function renderGlobalSearch() {
      var gInput = scope.querySelector('[data-global-search]');
      var gResults = scope.querySelector('[data-global-results]');
      if (!gInput || !gResults) return;

      var q = norm(gInput.value);
      if (!q) {
        gResults.hidden = true;
        gResults.innerHTML = '';
        return;
      }

      var INDEX = buildIndex();
      var hits = [];
      INDEX.errors.forEach(function (x) {
        if (norm(x.title + ' ' + x.snippet).indexOf(q) !== -1) hits.push(x);
      });
      INDEX.manuals.forEach(function (x) {
        if (norm(x.title + ' ' + x.meta).indexOf(q) !== -1) hits.push(x);
      });
      INDEX.battery.forEach(function (x) {
        if (norm(x.title + ' ' + x.snippet).indexOf(q) !== -1) hits.push(x);
      });
      INDEX.faqs.forEach(function (x) {
        if (norm(x.title + ' ' + x.snippet).indexOf(q) !== -1) hits.push(x);
      });

      if (!hits.length) {
        gResults.innerHTML =
          '<div class="sup-v1__sr-empty">No results for "' +
          escHtml(gInput.value.trim()) +
          '". Try E07, battery, warranty, or T26.</div>';
        gResults.hidden = false;
        return;
      }

      var typeTag = {
        error: 'Error Code',
        manual: 'PDF Manual',
        battery: 'Charging',
        faq: 'FAQ'
      };
      gResults.innerHTML = hits
        .slice(0, 8)
        .map(function (h, i) {
          return (
            '<button type="button" class="sup-v1__sr-item" data-sr-idx="' +
            i +
            '">' +
            '<span class="sup-v1__sr-tag sup-v1__sr-tag--' +
            h.type +
            '">' +
            typeTag[h.type] +
            '</span>' +
            '<span class="sup-v1__sr-main"><strong>' +
            escHtml(h.title) +
            '</strong><span>' +
            escHtml(h.meta) +
            '</span></span>' +
            '</button>'
          );
        })
        .join('');
      gResults.hidden = false;

      gResults.querySelectorAll('[data-sr-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          jumpToHit(hits[parseInt(btn.dataset.srIdx, 10)]);
        });
      });
    }

    // Event delegation across MainContent so Theme Editor reloads always work cleanly
    scope.addEventListener('click', function (e) {
      var modelBtn = e.target.closest('[data-model-btn]');
      if (modelBtn) {
        applyModel(modelBtn.dataset.modelBtn);
        scrollRailItemIntoView(modelBtn);
        return;
      }

      if (e.target.closest('[data-ebike-context-reset]')) {
        applyModel('all');
        return;
      }

      var mtTab = e.target.closest('[data-mt-tab]');
      if (mtTab) {
        switchMtTab(mtTab.dataset.mtTab);
        scrollRailItemIntoView(mtTab);
        return;
      }

      var jumpMt = e.target.closest('[data-jump-mt]');
      if (jumpMt && jumpMt.dataset.jumpMt) {
        switchMtTab(jumpMt.dataset.jumpMt);
        return;
      }

      var errPill = e.target.closest('[data-err-cat-btn]');
      if (errPill) {
        errCat = errPill.dataset.errCatBtn;
        scope.querySelectorAll('[data-err-cat-btn]').forEach(function (x) {
          var on = x === errPill;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        filterErrors();
        scrollRailItemIntoView(errPill);
        return;
      }

      var faqPill = e.target.closest('[data-faq-cat-btn]');
      if (faqPill) {
        var cat = faqPill.dataset.faqCatBtn;
        scope.querySelectorAll('[data-faq-cat-btn]').forEach(function (x) {
          var on = x === faqPill;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        scope.querySelectorAll('[data-faq-item]').forEach(function (d) {
          d.hidden = !(cat === 'all' || d.dataset.faqCat === cat);
        });
        syncToggleAllState();
        scrollRailItemIntoView(faqPill);
        return;
      }

      var toggleBtn = e.target.closest('[data-sup-toggle-all]');
      if (toggleBtn && !Object.hasOwn(HTMLButtonElement.prototype, 'commandForElement')) {
        handleToggleAll();
      }
    });

    scope.addEventListener('input', function (e) {
      if (e.target.matches('[data-err-search]')) {
        filterErrors();
      } else if (e.target.matches('[data-global-search]')) {
        renderGlobalSearch();
      }
    });

    scope.addEventListener('focusin', function (e) {
      if (e.target.matches('[data-global-search]') && e.target.value.trim()) {
        renderGlobalSearch();
      }
    });

    scope.addEventListener('keydown', function (e) {
      if (e.target.matches('[data-global-search]') && e.key === 'Escape') {
        var gResults = scope.querySelector('[data-global-results]');
        if (gResults) gResults.hidden = true;
        e.target.blur();
      }
    });

    document.addEventListener('click', function (e) {
      var gWrap = scope.querySelector('[data-global-search-wrap]');
      var gResults = scope.querySelector('[data-global-results]');
      if (gWrap && gResults && !gWrap.contains(e.target)) {
        gResults.hidden = true;
      }
    });

    document.addEventListener('keydown', function (e) {
      var gInput = scope.querySelector('[data-global-search]');
      if (
        gInput &&
        e.key === '/' &&
        document.activeElement !== gInput &&
        !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')
      ) {
        e.preventDefault();
        gInput.focus();
      }
    });

    document.addEventListener(
      'command',
      function (event) {
        if (event.command !== '--toggle-all') return;
        handleToggleAll();
      },
      { capture: true }
    );

    document.addEventListener(
      'toggle',
      function (event) {
        var faqAccordion = document.getElementById('sup-faq-accordion');
        if (!faqAccordion || event.target.parentElement !== faqAccordion) return;
        syncToggleAllState();
      },
      { capture: true }
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSupportHub);
  } else {
    initSupportHub();
  }
})();
