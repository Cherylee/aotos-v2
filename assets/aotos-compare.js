(function () {
  if (customElements.get('aotos-compare')) return;

  const MOBILE = window.matchMedia('(max-width: 768px)');
  const parseIds = (value) =>
    String(value || '')
      .split(',')
      .map((v) => parseInt(v, 10))
      .filter((v) => !Number.isNaN(v));

  class AotosCompare extends HTMLElement {
    connectedCallback() {
      this.total = parseInt(this.dataset.total, 10) || 0;
      this.selected = parseIds(this.dataset.selected);
      this.activePreset = this.querySelector('.acp-tab[aria-pressed="true"]');
      this.announcer = this.querySelector('[data-acp-live]');
      this.competitors = new Set(
        Array.from(this.querySelectorAll('.acp-model[data-competitor="true"]'))
          .map((el) => parseInt(el.dataset.bike, 10))
          .filter((n) => !Number.isNaN(n))
      );

      this.onClick = this.onClick.bind(this);
      this.onChange = this.onChange.bind(this);
      this.onMedia = () => this.arrange();
      this.addEventListener('click', this.onClick);
      this.addEventListener('change', this.onChange);
      MOBILE.addEventListener('change', this.onMedia);

      this.arrange();
      this.initSticky();
    }

    disconnectedCallback() {
      this.removeEventListener('click', this.onClick);
      this.removeEventListener('change', this.onChange);
      MOBILE.removeEventListener('change', this.onMedia);
      if (this.stickyObserver) this.stickyObserver.disconnect();
    }

    announce(text) {
      if (this.announcer && text) this.announcer.textContent = text;
    }

    onClick(event) {
      const tab = event.target.closest('.acp-tab');
      if (tab) {
        const ids = parseIds(tab.dataset.bikes).filter((id) => id < this.total);
        if (ids.length < 2) return;
        this.selected = Array.from(new Set(ids)).slice(0, 3);
        this.activePreset = tab;
        this.arrange();
        this.announce(tab.textContent.trim());
        return;
      }

      const unit = event.target.closest('[data-acp-unit]');
      if (unit) {
        this.classList.toggle('is-metric', unit.dataset.acpUnit === 'metric');
        this.arrange();
        return;
      }

      const cols = event.target.closest('[data-acp-cols]');
      if (cols) {
        const next = parseInt(cols.dataset.acpCols, 10);
        if (next === this.selected.length) return;
        if (next < this.selected.length) {
          this.selected = this.selected.slice(0, next);
        } else {
          for (let id = 0; id < this.total && this.selected.length < next; id += 1) {
            if (!this.selected.includes(id)) this.selected.push(id);
          }
        }
        this.activePreset = null;
        this.arrange();
        return;
      }

      const expand = event.target.closest('[data-acp-expand]');
      if (expand) {
        const open = !this.classList.contains('is-all');
        this.classList.toggle('is-all', open);
        expand.setAttribute('aria-expanded', String(open));
        const label = expand.querySelector('[data-acp-expand-label]');
        if (label) label.textContent = open ? expand.dataset.less : expand.dataset.more;
      }
    }

    onChange(event) {
      const select = event.target.closest('.acp-select');
      if (select) {
        const column = select.closest('[data-slot]');
        if (!column) return;
        const slot = parseInt(column.dataset.slot, 10);
        const next = parseInt(select.value, 10);
        const existing = this.selected.indexOf(next);
        if (existing > -1) this.selected[existing] = this.selected[slot];
        this.selected[slot] = next;
        this.activePreset = null;
        this.arrange();
        const moved = this.querySelector(`.acp-select[data-acp-bike="${next}"]`);
        if (moved) moved.focus({ preventScroll: true });
        return;
      }

      if (event.target.matches('[data-acp-diff]')) {
        this.classList.toggle('is-diff', event.target.checked);
      }
    }

    arrange() {
      const count = this.selected.length;
      const visible = MOBILE.matches ? Math.min(2, count) : count;
      const shownCheck = this.selected.slice(0, visible);
      const hasRival = this.competitors ? shownCheck.some((id) => this.competitors.has(id)) : false;
      this.classList.toggle('has-rival', hasRival);
      let featured = this.selected[visible === 3 ? 1 : 0];
      if (hasRival) {
        const aotosFirst = shownCheck.find((id) => !this.competitors.has(id));
        featured = aotosFirst !== undefined ? aotosFirst : shownCheck[0];
      }
      const metric = this.classList.contains('is-metric');

      this.style.setProperty('--acp-cols', String(count));

      this.querySelectorAll('[data-acp-slots]').forEach((container) => {
        container.querySelectorAll(':scope > [data-bike]').forEach((item) => {
          item.removeAttribute('data-slot');
          item.classList.remove('is-hl');
        });
        this.selected.forEach((id, slot) => {
          const item = container.querySelector(`:scope > [data-bike="${id}"]`);
          if (!item) return;
          item.dataset.slot = String(slot);
          item.style.order = String(slot + 1);
          item.classList.toggle('is-hl', id === featured);
          container.appendChild(item);
        });
      });

      this.querySelectorAll('.acp-select').forEach((select) => {
        select.value = select.dataset.acpBike;
      });

      const shown = this.selected.slice(0, visible);
      this.querySelectorAll('.acp-spec').forEach((row) => {
        const values = shown.map((id) => {
          const cell = row.querySelector(`[data-bike="${id}"]`);
          return cell ? (metric ? cell.dataset.m : cell.dataset.us) : '';
        });
        row.classList.toggle('is-same', new Set(values).size <= 1);
      });

      this.querySelectorAll('.acp-tab').forEach((tab) => {
        tab.setAttribute('aria-pressed', String(tab === this.activePreset));
      });
      this.querySelectorAll('[data-acp-cols]').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(parseInt(btn.dataset.acpCols, 10) === count));
      });
      this.querySelectorAll('[data-acp-unit]').forEach((btn) => {
        btn.setAttribute('aria-pressed', String((btn.dataset.acpUnit === 'metric') === metric));
      });
    }

    initSticky() {
      const bar = this.querySelector('[data-acp-sticky]');
      const stage = this.querySelector('[data-acp-stage]');
      const table = this.querySelector('[data-acp-table]');
      if (!bar || !stage || !table || !('IntersectionObserver' in window)) return;

      let stageAbove = false;
      let tableBelow = true;
      const update = () => {
        const show = stageAbove && tableBelow;
        bar.classList.toggle('is-visible', show);
        bar.setAttribute('aria-hidden', String(!show));
      };

      this.stickyObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.target === stage) {
              stageAbove = !entry.isIntersecting && entry.boundingClientRect.top < 0;
            } else {
              tableBelow = entry.isIntersecting || entry.boundingClientRect.top > 0;
            }
          });
          update();
        },
        { rootMargin: '-120px 0px 0px 0px' }
      );
      this.stickyObserver.observe(stage);
      this.stickyObserver.observe(table);
    }
  }

  customElements.define('aotos-compare', AotosCompare);
})();
