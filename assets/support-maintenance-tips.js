(function () {
  function init(root) {
    if (!root || root.dataset.smtipsBound === '1') return;
    root.dataset.smtipsBound = '1';

    var tabs = root.querySelectorAll('[data-smtips-tab]');
    var panels = {
      battery: root.querySelector('[data-smtips-panel="battery"]'),
      errors: root.querySelector('[data-smtips-panel="errors"]')
    };

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-smtips-tab');
        tabs.forEach(function (t) {
          var active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        Object.keys(panels).forEach(function (key) {
          if (panels[key]) panels[key].hidden = key !== target;
        });
      });
    });

    var errCatPills = root.querySelectorAll('[data-err-cat].smtips__pill');
    var errCards = root.querySelectorAll('.smtips__err-card');
    var errSearch = root.querySelector('[data-smtips-search]');
    var errEmpty = root.querySelector('[data-smtips-empty]');
    var currentCat = 'all';

    function filterErrors() {
      var q = (errSearch ? errSearch.value : '').trim().toLowerCase();
      var visible = 0;
      errCards.forEach(function (card) {
        var matchCat = currentCat === 'all' || card.getAttribute('data-err-cat') === currentCat;
        var matchText = !q || card.textContent.toLowerCase().indexOf(q) !== -1;
        var show = matchCat && matchText;
        card.hidden = !show;
        if (show) visible += 1;
      });
      if (errEmpty) errEmpty.hidden = visible > 0;
    }

    errCatPills.forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentCat = btn.getAttribute('data-err-cat');
        errCatPills.forEach(function (p) {
          p.classList.toggle('is-active', p === btn);
        });
        filterErrors();
      });
    });

    if (errSearch) errSearch.addEventListener('input', filterErrors);
  }

  function boot() {
    document.querySelectorAll('[data-smtips-root]').forEach(init);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  document.addEventListener('shopify:section:load', function (event) {
    var root = event.target && event.target.querySelector('[data-smtips-root]');
    if (root) {
      root.dataset.smtipsBound = '';
      init(root);
    }
  });
})();
