if (!customElements.get('velotric-carousel')) {
      customElements.define(
        'velotric-carousel',
        class VelotricCarousel extends HTMLElement {
          connectedCallback() {
            this.track = this.querySelector('.velotric-custom-carousel__track');
            this.prevBtn = this.querySelector('.velotric-carousel-prev');
            this.nextBtn = this.querySelector('.velotric-carousel-next');
            this.zoomBtn = this.querySelector('.velotric-carousel-zoom');
            this.lightbox = this.querySelector('.velotric-image-lightbox');
            this.lightboxImg = this.querySelector('.velotric-image-lightbox__img');
            this.lightboxClose = this.querySelector('.velotric-image-lightbox__close');
            this.lightboxPrev = this.querySelector('.velotric-image-lightbox__nav--prev');
            this.lightboxNext = this.querySelector('.velotric-image-lightbox__nav--next');
            if (this.lightbox && this.lightbox.parentElement !== document.body) {
              document.body.appendChild(this.lightbox);
            }
            this.dotsContainer = this.querySelector('.velotric-custom-carousel__thumbnails');
            this.dots = Array.from(this.querySelectorAll('.velotric-carousel-dot'));
            if (!this.track) return;
            this.init();
            if (typeof subscribe !== 'undefined' && typeof PUB_SUB_EVENTS !== 'undefined') {
              this.unsubscribeVariantChange = subscribe(PUB_SUB_EVENTS.variantChange, (event) =>
                this.onVariantChange(event)
              );
            }
          }
          disconnectedCallback() {
            this.closeLightbox();
            if (this._scrollRaf) cancelAnimationFrame(this._scrollRaf);
            if (this._onResizeAlign) window.removeEventListener('resize', this._onResizeAlign);
            document.removeEventListener('keydown', this._onLightboxKeydown);
            this.lightbox?.removeEventListener('touchstart', this._onLightboxTouchStart);
            this.lightbox?.removeEventListener('touchmove', this._onLightboxTouchMove);
            this.lightbox?.removeEventListener('touchend', this._onLightboxTouchEnd);
            this.lightbox?.removeEventListener('touchcancel', this._onLightboxTouchCancel);
            if (this.lightbox?.parentElement === document.body) {
              this.lightbox.remove();
            }
            if (this.unsubscribeVariantChange) this.unsubscribeVariantChange();
          }
          onVariantChange(event) {
            const data = event.data || event;
            if (!data || !data.variant || !data.html) return;
            const html = data.html;
            const sectionId = data.sectionId;
            if (sectionId && this.closest('product-info')) {
              const mySectionId = this.closest('product-info').dataset.section;
              if (mySectionId && !sectionId.toString().includes(mySectionId)) return;
            }

            // Lock height before update to prevent collapse on mobile
            const isMobile = window.innerWidth <= 768;
            if (isMobile && this.track) {
              const currentHeight = this.track.offsetHeight;
              this.track.style.minHeight = `${currentHeight}px`;
            }

            // Only update track from AJAX if it has video/special media not in the instant map
            const newTrack = html.querySelector('.velotric-custom-carousel__track');
            if (newTrack && this.track) {
              const hasSpecialMedia = !!newTrack.querySelector('video, model-viewer');
              if (hasSpecialMedia || this.track.innerHTML.trim() === '') {
                this.track.innerHTML = newTrack.innerHTML;
                this.track.scrollLeft = 0;
              }
            }

            const newDots = html.querySelector('.velotric-custom-carousel__thumbnails');
            if (newDots && this.dotsContainer) {
              // Only update dots if they are different
              if (this.dotsContainer.innerHTML.trim() !== newDots.innerHTML.trim()) {
                this.dotsContainer.innerHTML = newDots.innerHTML;
                this.dots = Array.from(this.querySelectorAll('.velotric-carousel-dot'));
                this.bindDotEvents();
              }
            }

            // Unlock height after content update
            if (isMobile && this.track) {
              requestAnimationFrame(() => {
                setTimeout(() => {
                  this.track.style.minHeight = '';
                }, 100);
              });
            }
          }
          init() {
            this.bindEvents();
          }
          updateDotActive(index) {
            this.dots?.forEach((dot, i) => {
              dot.classList.toggle('is-active', i === index);
            });
          }
          // 璁╅€変腑鐨勭缉鐣ュ浘(鍒嗛〉鍣?鍦ㄧ缉鐣ュ浘瀹瑰櫒鍐呭眳涓粦鍔紝鏂逛究鏌ョ湅鍓嶅悗椤电爜
          centerThumbnail(index) {
            const container = this.dotsContainer;
            const item = this.dots?.[index];
            if (!container || !item) return;
            const target = item.offsetLeft - container.clientWidth / 2 + item.clientWidth / 2;
            const maxScroll = container.scrollWidth - container.clientWidth;
            const left = Math.max(0, Math.min(target, maxScroll));
            container.scrollTo({
              left,
              behavior: window.matchMedia('(prefers-reduced-motion: no-preference)').matches ? 'smooth' : 'auto',
            });
          }
          easeOutQuart(t) {
            return 1 - --t * t * t * t;
          }
          getSlideLeft(index) {
            const slides = this.getSlides();
            const slide = slides[index];
            if (!slide || !this.track) return 0;
            if (index === 0) return 0;
            const trackRect = this.track.getBoundingClientRect();
            const slideRect = slide.getBoundingClientRect();
            if (trackRect.width > 0) {
              return slideRect.left - trackRect.left + this.track.scrollLeft;
            }
            return slide.offsetLeft;
          }
          getClosestIndex() {
            const slides = this.getSlides();
            if (!slides.length || !this.track) return 0;
            const scrollLeft = this.track.scrollLeft;
            let best = 0;
            let minDiff = Infinity;
            for (let i = 0; i < slides.length; i++) {
              const diff = Math.abs(slides[i].offsetLeft - scrollLeft);
              if (diff < minDiff) {
                minDiff = diff;
                best = i;
              }
            }
            return best;
          }
          scrollToSlide(index, duration = 400) {
            if (!this.track) return;
            const slides = this.getSlides();
            if (!slides.length) return;
            const clamped = Math.max(0, Math.min(index, slides.length - 1));
            this._activeSlideIndex = clamped;
            if (this._scrollRaf) {
              cancelAnimationFrame(this._scrollRaf);
              this._scrollRaf = null;
            }
            const target = this.getSlideLeft(clamped);
            const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (reducedMotion || duration <= 0 || Math.abs(target - this.track.scrollLeft) < 1) {
              this.track.style.scrollSnapType = '';
              this.track.scrollLeft = target;
              return;
            }
            const start = this.track.scrollLeft;
            let startTime = null;
            this.track.style.scrollSnapType = 'none';
            const animateScroll = (currentTime) => {
              if (startTime === null) startTime = currentTime;
              const timeElapsed = currentTime - startTime;
              const progress = Math.min(timeElapsed / duration, 1);
              const latestTarget = this.getSlideLeft(clamped);
              if (progress < 1) {
                this.track.scrollLeft = start + (latestTarget - start) * this.easeOutQuart(progress);
                this._scrollRaf = requestAnimationFrame(animateScroll);
              } else {
                this._scrollRaf = null;
                this.track.scrollLeft = latestTarget;
                this.track.style.scrollSnapType = '';
              }
            };
            this._scrollRaf = requestAnimationFrame(animateScroll);
          }
          smoothScroll(target, duration = 400) {
            if (!this.track) return;
            if (this._scrollRaf) cancelAnimationFrame(this._scrollRaf);
            const start = this.track.scrollLeft;
            const change = target - start;
            let startTime = null;
            this.track.style.scrollSnapType = 'none';
            const animateScroll = (currentTime) => {
              if (startTime === null) startTime = currentTime;
              const timeElapsed = currentTime - startTime;
              const progress = Math.min(timeElapsed / duration, 1);
              if (progress < 1) {
                this.track.scrollLeft = start + change * this.easeOutQuart(progress);
                this._scrollRaf = requestAnimationFrame(animateScroll);
              } else {
                this._scrollRaf = null;
                this.track.scrollLeft = target;
                this.track.style.scrollSnapType = '';
              }
            };
            this._scrollRaf = requestAnimationFrame(animateScroll);
          }
          normalizeImageData(image) {
            const data = typeof image === 'string' ? { src: image } : image || {};
            const width = Number(data.width) > 0 ? Number(data.width) : 1200;
            const height = Number(data.height) > 0 ? Number(data.height) : width;
            return {
              src: data.src || '',
              zoomSrc: data.zoom_src || data.src || '',
              width,
              height,
              alt: data.alt || '',
            };
          }
          withImageWidth(src, width) {
            if (!src) return '';
            try {
              const url = new URL(src, window.location.origin);
              url.searchParams.set('width', width);
              return url.toString();
            } catch (error) {
              const separator = src.includes('?') ? '&' : '?';
              return `${src}${separator}width=${width}`;
            }
          }
          escapeAttribute(value) {
            return String(value || '')
              .replaceAll('&', '&amp;')
              .replaceAll('"', '&quot;')
              .replaceAll('<', '&lt;')
              .replaceAll('>', '&gt;');
          }
          renderInstantSlides(images) {
            if (!this.track || !images || !images.length) return;

            // Prevent redundant rendering if same images
            const currentImages = Array.from(this.track.querySelectorAll('img')).map((img) => {
              try {
                return new URL(img.src).pathname + new URL(img.src).search;
              } catch (e) {
                return img.src;
              }
            });
            const newImages = images.map((image) => {
              const data = this.normalizeImageData(image);
              try {
                return new URL(data.src).pathname + new URL(data.src).search;
              } catch (e) {
                return data.src;
              }
            });

            if (JSON.stringify(currentImages) === JSON.stringify(newImages)) return;

            let slidesHtml = '';
            let dotsHtml = '';

            images.forEach((image, index) => {
              const data = this.normalizeImageData(image);
              const src400 = this.withImageWidth(data.src, 400);
              const src540 = this.withImageWidth(data.src, 540);
              const src720 = this.withImageWidth(data.src, 720);
              const thumbSrc = this.withImageWidth(data.src, 80);
              const zoomSrc = this.escapeAttribute(data.zoomSrc);
              const alt = this.escapeAttribute(data.alt);
              const srcset = this.escapeAttribute(`${src400} 400w, ${src540} 540w, ${src720} 720w`);
              slidesHtml += `
                <div class="velotric-custom-carousel__slide" data-index="${index + 1}" data-zoom-src="${zoomSrc}">
                  <img
                    src="${this.escapeAttribute(src540)}"
                    srcset="${srcset}"
                    sizes="(max-width: 768px) 92vw, 520px"
                    alt="${alt}"
                    loading="${index === 0 ? 'eager' : 'lazy'}"
                    fetchpriority="${index === 0 ? 'high' : 'auto'}"
                    width="720"
                    height="720"
                    class="velotric-carousel-img"
                  >
                </div>
              `;
              dotsHtml += `
                <button type="button" 
                  class="velotric-carousel-dot${index === 0 ? ' is-active' : ''}" 
                  data-index="${index}" 
                  aria-label="Go to slide ${index + 1}">
                  <img src="${this.escapeAttribute(thumbSrc)}" alt="" loading="lazy" width="48" height="48" sizes="48px">
                </button>
              `;
            });

            this.track.innerHTML = slidesHtml;
            if (this.dotsContainer) {
              this.dotsContainer.innerHTML = dotsHtml;
              this.dots = Array.from(this.querySelectorAll('.velotric-carousel-dot'));
              this.bindDotEvents();
            }

            // Lock/Unlock height for instant rendering as well
            const isMobile = window.innerWidth <= 768;
            if (isMobile && this.track) {
              const currentHeight = this.track.offsetHeight;
              this.track.style.minHeight = `${currentHeight}px`;
              setTimeout(() => {
                this.track.style.minHeight = '';
              }, 300);
            }

            this._activeSlideIndex = 0;
            this.track.scrollLeft = 0;
            this.updateDotActive(0);
            this.updateZoomButton();
          }
          bindDotEvents() {
            this.dots?.forEach((dot) => {
              dot.removeEventListener('click', dot._clickHandler);
              dot._clickHandler = (e) => {
                const index = parseInt(dot.dataset.index, 10);
                this.scrollToSlide(index);
                this.centerThumbnail(index);
              };
              dot.addEventListener('click', dot._clickHandler);
            });
          }
          bindEvents() {
            if (this.track) {
              this.track.addEventListener(
                'scroll',
                () => {
                  if (!this.track.clientWidth) return;
                  const index = this.getClosestIndex();
                  if (!this._scrollRaf) this._activeSlideIndex = index;
                  this.updateDotActive(index);
                  this.updateZoomButton();
                },
                { passive: true }
              );
              this._onResizeAlign = () => {
                if (!this.track || this._scrollRaf) return;
                const idx = typeof this._activeSlideIndex === 'number' ? this._activeSlideIndex : this.getClosestIndex();
                this.track.scrollLeft = this.getSlideLeft(idx);
              };
              window.addEventListener('resize', this._onResizeAlign, { passive: true });
            }
            this.bindDotEvents();
            this.prevBtn?.addEventListener('click', (e) => {
              e.preventDefault();
              const current = typeof this._activeSlideIndex === 'number' && this._scrollRaf ? this._activeSlideIndex : this.getClosestIndex();
              const target = Math.max(0, current - 1);
              this.scrollToSlide(target);
              this.centerThumbnail(target);
            });
            this.nextBtn?.addEventListener('click', (e) => {
              e.preventDefault();
              const lastIndex = Math.max(0, this.getSlides().length - 1);
              const current = typeof this._activeSlideIndex === 'number' && this._scrollRaf ? this._activeSlideIndex : this.getClosestIndex();
              const target = Math.min(lastIndex, current + 1);
              this.scrollToSlide(target);
              this.centerThumbnail(target);
            });
            this.bindZoom();
          }
          getSlides() {
            return Array.from(this.track?.querySelectorAll('.velotric-custom-carousel__slide') || []);
          }
          getCurrentSlide() {
            const slides = this.getSlides();
            if (!slides.length) return null;
            if (!this.track || !this.track.clientWidth) return slides[0];
            return slides[this.getClosestIndex()] || slides[0];
          }
          getCurrentSlideIndex() {
            const slides = this.getSlides();
            const current = this.getCurrentSlide();
            const index = slides.indexOf(current);
            return index < 0 ? 0 : index;
          }
          getZoomSrc(slide) {
            if (!slide) return '';
            if (slide.dataset.zoomSrc) return slide.dataset.zoomSrc;
            const img = slide.querySelector('img');
            return img?.currentSrc || img?.src || '';
          }
          countZoomableSlides() {
            return this.getSlides().filter((slide) => this.getZoomSrc(slide)).length;
          }
          updateZoomButton() {
            if (!this.zoomBtn) return;
            const src = this.getZoomSrc(this.getCurrentSlide());
            this.zoomBtn.hidden = !src;
          }
          updateLightboxNav() {
            const show = this.countZoomableSlides() > 1;
            if (this.lightboxPrev) this.lightboxPrev.hidden = !show;
            if (this.lightboxNext) this.lightboxNext.hidden = !show;
          }
          syncCarouselToIndex(index) {
            if (!this.track) return;
            this.scrollToSlide(index);
            this.centerThumbnail(index);
            this.updateDotActive(index);
            this.updateZoomButton();
          }
          showLightboxSlide(index) {
            const slides = this.getSlides();
            if (!slides.length || !this.lightbox || !this.lightboxImg) return;
            const slide = slides[index];
            const src = this.getZoomSrc(slide);
            if (!src) return;
            this.lightboxIndex = index;
            this.lightboxImg.src = src;
            const slideImage = slide.querySelector('img');
            const sourceWidth = Number(slideImage?.getAttribute('width')) || 1200;
            const sourceHeight = Number(slideImage?.getAttribute('height')) || sourceWidth;
            this.lightboxImg.width = 2400;
            this.lightboxImg.height = Math.round((2400 * sourceHeight) / sourceWidth);
            this.lightboxImg.alt = slideImage?.alt || '';
            this.lightbox.hidden = false;
            document.body.classList.add('velotric-lightbox-open');
            this.updateLightboxNav();
            this.syncCarouselToIndex(index);
          }
          stepLightbox(dir) {
            const slides = this.getSlides();
            const len = slides.length;
            if (!len) return;
            let i = this.lightboxIndex ?? this.getCurrentSlideIndex();
            for (let n = 0; n < len; n++) {
              i = (i + dir + len) % len;
              if (this.getZoomSrc(slides[i])) {
                this.showLightboxSlide(i);
                return;
              }
            }
          }
          openLightbox() {
            const slides = this.getSlides();
            let index = this.getCurrentSlideIndex();
            if (!this.getZoomSrc(slides[index])) {
              const next = slides.findIndex((slide) => this.getZoomSrc(slide));
              if (next < 0) return;
              index = next;
            }
            this.showLightboxSlide(index);
            this.lightboxClose?.focus();
          }
          closeLightbox() {
            if (!this.lightbox || this.lightbox.hidden) return;
            this.lightbox.hidden = true;
            this.lightboxImg?.removeAttribute('src');
            document.body.classList.remove('velotric-lightbox-open');
            this.zoomBtn?.focus();
          }
          bindZoom() {
            if (!this.zoomBtn) return;
            this._onLightboxKeydown = (event) => {
              if (!this.lightbox || this.lightbox.hidden) return;
              if (event.key === 'Escape') this.closeLightbox();
              if (event.key === 'ArrowLeft') {
                event.preventDefault();
                this.stepLightbox(-1);
              }
              if (event.key === 'ArrowRight') {
                event.preventDefault();
                this.stepLightbox(1);
              }
            };
            this.zoomBtn.addEventListener('click', (event) => {
              event.preventDefault();
              event.stopPropagation();
              this.openLightbox();
            });
            this.lightboxClose?.addEventListener('click', (event) => {
              event.preventDefault();
              event.stopPropagation();
              this.closeLightbox();
            });
            this.lightboxPrev?.addEventListener('click', (event) => {
              event.preventDefault();
              event.stopPropagation();
              this.stepLightbox(-1);
            });
            this.lightboxNext?.addEventListener('click', (event) => {
              event.preventDefault();
              event.stopPropagation();
              this.stepLightbox(1);
            });
            this.lightbox?.addEventListener('click', (event) => {
              if (event.target === this.lightbox) this.closeLightbox();
            });
            this.lightboxImg?.addEventListener('click', (event) => event.stopPropagation());
            document.addEventListener('keydown', this._onLightboxKeydown);
            this.bindLightboxSwipe();
            this.updateZoomButton();
          }
          bindLightboxSwipe() {
            if (!this.lightbox) return;
            this._onLightboxTouchStart = (event) => {
              if (this.lightbox.hidden || this.countZoomableSlides() <= 1) return;
              const touch = event.changedTouches?.[0];
              if (!touch) return;
              this._lbSwipeX = touch.clientX;
              this._lbSwipeY = touch.clientY;
              this._lbSwipeDx = 0;
              this._lbSwiping = true;
              this._lbSwipeAxis = null;
            };
            this._onLightboxTouchMove = (event) => {
              if (!this._lbSwiping || this.lightbox.hidden) return;
              const touch = event.touches?.[0];
              if (!touch) return;
              const dx = touch.clientX - this._lbSwipeX;
              const dy = touch.clientY - this._lbSwipeY;
              if (!this._lbSwipeAxis) {
                if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
                this._lbSwipeAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
              }
              if (this._lbSwipeAxis !== 'x') return;
              event.preventDefault();
              this._lbSwipeDx = dx;
            };
            this._onLightboxTouchEnd = () => {
              if (!this._lbSwiping) return;
              this._lbSwiping = false;
              if (this._lbSwipeAxis !== 'x') {
                this._lbSwipeAxis = null;
                return;
              }
              this._lbSwipeAxis = null;
              const threshold = Math.min(56, window.innerWidth * 0.14);
              if (Math.abs(this._lbSwipeDx) < threshold) return;
              this.stepLightbox(this._lbSwipeDx < 0 ? 1 : -1);
            };
            this._onLightboxTouchCancel = () => {
              this._lbSwiping = false;
              this._lbSwipeAxis = null;
              this._lbSwipeDx = 0;
            };
            this.lightbox.addEventListener('touchstart', this._onLightboxTouchStart, { passive: true });
            this.lightbox.addEventListener('touchmove', this._onLightboxTouchMove, { passive: false });
            this.lightbox.addEventListener('touchend', this._onLightboxTouchEnd, { passive: true });
            this.lightbox.addEventListener('touchcancel', this._onLightboxTouchCancel, { passive: true });
          }
        }
      );
    }

function fluxDiscountRoot() {
  return document.querySelector('[data-discount-code]');
}

function fluxDiscountCode() {
  const root = fluxDiscountRoot();
  return root ? (root.dataset.code || '').trim() : '';
}

function fluxDiscountWanted() {
  const root = fluxDiscountRoot();
  if (!root || root.hidden) return false;
  if (typeof root._discountRequested === 'undefined') {
    root._discountRequested = root.dataset.defaultChecked === 'true';
  }
  return !!root._discountRequested;
}

function fluxFormatCents(cents) {
  const sample = document.querySelector('.aotos-flux-price__regular');
  const template = sample && sample.textContent ? sample.textContent.trim() : '';
  const amount = (Math.max(0, cents) / 100).toFixed(2);
  const intPart = parseInt(amount.split('.')[0], 10);
  const formatted = `${intPart.toLocaleString('en-US')}.${amount.split('.')[1]}`;
  if (template.charAt(0) === '$') return `$${formatted}`;
  if (template.charAt(0) === '€') return `€${formatted}`;
  return `$${formatted}`;
}

function fluxBikeCentsFromDom() {
  const row = document.querySelector('[id^="price-"] .aotos-flux-price__row');
  if (!row) return 0;
  const applied = fluxDiscountWanted();
  const priceStr = applied && row.dataset.offPrice ? row.dataset.offPrice : row.dataset.rawPrice;
  if (!priceStr) return 0;
  const numeric = priceStr.replace(/[^0-9.]/g, '');
  return Math.round(parseFloat(numeric) * 100) || 0;
}

function fluxBikeCents(variant) {
  if (variant) {
    if (fluxDiscountWanted() && variant.discount_cents > 0) {
      return Math.max(0, variant.price - variant.discount_cents);
    }
    return variant.price;
  }
  return fluxBikeCentsFromDom();
}

function fluxSelectedAddonCents() {
  let sum = 0;
  document.querySelectorAll('[data-addon-btn][aria-pressed="true"]').forEach((btn) => {
    sum += parseInt(btn.dataset.addonPrice, 10) || 0;
  });
  return sum;
}

function getFluxAddonItems() {
  return Array.from(document.querySelectorAll('[data-addon-btn][aria-pressed="true"]'))
    .map((btn) => ({
      id: parseInt(btn.dataset.addonVariantId, 10),
      quantity: 1
    }))
    .filter((item) => item.id > 0);
}

function updateFluxAddonSummary() {
  const status = document.querySelector('[data-addon-summary]');
  if (!status) return;
  const selected = document.querySelectorAll('[data-addon-btn][aria-pressed="true"]');
  const emptyLabel = status.dataset.emptyLabel || 'Optional';
  if (!selected.length) {
    status.textContent = emptyLabel;
    status.classList.remove('has-items');
    return;
  }
  let sum = 0;
  selected.forEach((btn) => {
    sum += parseInt(btn.dataset.addonPrice, 10) || 0;
  });
  status.textContent = `+${selected.length} (+${fluxFormatCents(sum)})`;
  status.classList.add('has-items');
}

function updateFluxCtaLabel(variant) {
  const activeVariant = variant || fluxCurrentVariant();
  const total = fluxBikeCents(activeVariant) + fluxSelectedAddonCents();
  const formattedTotal = fluxFormatCents(total);
  document.querySelectorAll('[data-flux-cta-label][data-show-total-price]').forEach((el) => {
    const button = el.closest('button');
    if (button && (button.disabled || button.hasAttribute('disabled'))) return;
    if (!el.dataset.addBaseLabel) {
      el.dataset.addBaseLabel = window.variantStrings?.addToCart || 'Add to Cart';
    }
    el.textContent = `${el.dataset.addBaseLabel} — ${formattedTotal}`;
  });
  document.querySelectorAll('[data-flux-buybar-price]').forEach((el) => {
    if (total > 0) el.textContent = formattedTotal;
  });
}

function fluxPaintDiscountSave(root, variant) {
  const save = root.querySelector('.velotric-discount-code__save');
  if (!save || !variant) return;
  const hasDiscount = variant.discount_cents > 0;
  const showChip = root.dataset.showCodeChip !== 'false';
  const code = (root.dataset.code || '').trim();
  if (!hasDiscount) {
    save.textContent = '';
    return;
  }
  if (showChip && code) {
    save.innerHTML = `Save ${variant.discount_formatted} <em class="aotos-code-chip"></em>`;
    const chip = save.querySelector('.aotos-code-chip');
    if (chip) chip.textContent = code;
  } else {
    save.textContent = `Save ${variant.discount_formatted}`;
  }
}

function fluxCurrentVariant() {
  const container = document.querySelector('variant-selects');
  const mapScript = container && container.querySelector('[data-variants-map]');
  if (!mapScript) return null;
  let variantsMap;
  try { variantsMap = JSON.parse(mapScript.textContent); } catch (e) { return null; }
  const selected = new URL(window.location.href).searchParams.get('variant');
  if (selected && variantsMap[selected]) return variantsMap[selected];
  const selectedOptions = Array.from(container.querySelectorAll('fieldset input:checked')).map((input) => input.value);
  return Object.values(variantsMap).find((item) =>
    item.options.length === selectedOptions.length && item.options.every((opt) => selectedOptions.includes(opt))
  ) || Object.values(variantsMap)[0] || null;
}

function paintFluxPrices(variant) {
  const applied = fluxDiscountWanted();
  const row = document.querySelector('[id^="price-"] .aotos-flux-price__row');
  let priceText = '';
  let compareText = '';
  let saveText = '';
  let onSale = false;
  if (variant && variant.price_formatted) {
    const useDiscount = applied && variant.discount_cents > 0;
    priceText = useDiscount && variant.discount_price_formatted ? variant.discount_price_formatted : variant.price_formatted;
    onSale = useDiscount ? Boolean(variant.discount_save_formatted) : variant.compare_at_price > variant.price;
    compareText = useDiscount
      ? (onSale ? variant.discount_compare_formatted : '')
      : (onSale ? variant.compare_at_price_formatted : '');
    saveText = useDiscount
      ? (variant.discount_save_formatted ? `SAVE ${variant.discount_save_formatted}` : '')
      : (onSale && variant.save_formatted ? `SAVE ${variant.save_formatted}` : '');
  } else if (row) {
    priceText = applied && row.dataset.offPrice ? row.dataset.offPrice : row.dataset.rawPrice;
    compareText = applied ? (row.dataset.offCompare || '') : (row.dataset.rawCompare || '');
    const saveAmount = applied ? row.dataset.offSave : row.dataset.rawSave;
    onSale = Boolean(saveAmount);
    saveText = saveAmount ? `SAVE ${saveAmount}` : '';
  } else {
    return;
  }
  document.querySelectorAll('[id^="price-"]').forEach((priceBox) => {
    const regularPrice = priceBox.querySelector('.aotos-flux-price__regular');
    if (regularPrice) regularPrice.textContent = priceText;
    const comparePrice = priceBox.querySelector('.aotos-flux-price__compare-value');
    if (comparePrice) comparePrice.textContent = compareText || '';
    const saveBadge = priceBox.querySelector('.aotos-flux-price__save');
    if (saveBadge) saveBadge.textContent = saveText;
    const wrapper = priceBox.querySelector('.aotos-flux-price__row');
    if (wrapper) wrapper.classList.toggle('is-sale', onSale);
  });
  document.querySelectorAll('[data-flux-buybar]').forEach((bar) => {
    const price = bar.querySelector('[data-flux-buybar-price]');
    if (price) price.textContent = priceText;
    const compare = bar.querySelector('[data-flux-buybar-compare]');
    if (compare) compare.textContent = compareText || '';
    const saveEl = bar.querySelector('[data-flux-buybar-save]');
    if (saveEl) saveEl.textContent = saveText || '';
    const barProduct = bar.querySelector('.aotos-flux-buybar__product');
    if (barProduct) barProduct.classList.toggle('is-sale', onSale);
  });
}

let fluxDiscountChain = Promise.resolve();

function fluxCartUpdateUrl() {
  const url = (window.routes && window.routes.cart_update_url) || '/cart/update';
  return url.indexOf('.js') === -1 ? `${url}.js` : url;
}

function fluxCurrentDiscountCookie() {
  const match = document.cookie.match(/(?:^|;\s*)discount_code=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function syncFluxDiscountCookie(code, want) {
  const current = fluxCurrentDiscountCookie();
  if (want && code) {
    if (current.toUpperCase() === code.toUpperCase()) return Promise.resolve();
    const root = (window.routes && window.routes.root_url) || '/';
    const prefix = root.endsWith('/') ? root : `${root}/`;
    return fetch(`${prefix}discount/${encodeURIComponent(code)}`, {
      credentials: 'include',
      keepalive: true
    }).catch(() => {});
  }
  if (!want && code && current.toUpperCase() === code.toUpperCase()) {
    document.cookie = 'discount_code=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  }
  return Promise.resolve();
}

function pushFluxDiscount(force) {
  const code = fluxDiscountCode();
  if (!code) return Promise.resolve(null);
  const want = fluxDiscountWanted();
  const run = fluxDiscountChain.catch(() => null).then(async () => {
    await syncFluxDiscountCookie(code, want);
    const cart = await fetch('/cart.js', { headers: { Accept: 'application/json' } }).then((response) => response.json());
    const existing = (cart.discount_codes || []).map((item) => item.code).filter(Boolean);
    const next = existing.filter((item) => item.toUpperCase() !== code.toUpperCase());
    if (want) next.push(code);
    if (!force && next.join(',').toUpperCase() === existing.join(',').toUpperCase()) return cart;
    return fetch(fluxCartUpdateUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ discount: next.join(',') }),
      keepalive: true
    }).then((response) => response.json());
  });
  fluxDiscountChain = run;
  return run;
}

function refreshFluxCart(open) {
  const drawer = document.querySelector('cart-drawer');
  if (!drawer || typeof drawer.getSectionsToRender !== 'function') return Promise.resolve();
  const ids = drawer.getSectionsToRender().map((section) => section.id).join(',');
  const cartUrl = (window.routes && window.routes.cart_url) || '/cart';
  return fetch(`${cartUrl}?sections=${encodeURIComponent(ids)}`)
    .then((response) => response.json())
    .then((sections) => {
      if (open && typeof drawer.renderContents === 'function') {
        drawer.renderContents({ sections });
        return;
      }
      drawer.getSectionsToRender().forEach((section) => {
        const sectionElement = section.selector
          ? document.querySelector(section.selector)
          : document.getElementById(section.id);
        if (!sectionElement || !sections[section.id]) return;
        sectionElement.innerHTML = drawer.getSectionInnerHTML(sections[section.id], section.selector);
      });
      const overlay = drawer.querySelector('#CartDrawer-Overlay');
      if (overlay && typeof drawer.close === 'function') overlay.addEventListener('click', drawer.close.bind(drawer));
    })
    .catch(() => {});
}

document.addEventListener('change', (event) => {
  const target = event.target;
  if (!target || target.type !== 'radio') return;
  const container = target.closest('variant-selects');
  if (!container) return;
  const mapScript = container.querySelector('[data-variants-map]');
  if (!mapScript) return;
  let variantsMap;
  try { variantsMap = JSON.parse(mapScript.textContent); } catch (e) { return; }
  const selectedOptions = Array.from(container.querySelectorAll('fieldset input:checked')).map((input) => input.value);
  const variant = Object.values(variantsMap).find((item) =>
    item.options.length === selectedOptions.length && item.options.every((opt) => selectedOptions.includes(opt))
  );
  if (!variant) return;
  const url = new URL(window.location.href);
  url.searchParams.set('variant', variant.id);
  window.history.replaceState({}, '', url.href);
  document.querySelectorAll('[data-discount-code]').forEach((root) => {
    const checkbox = root.querySelector('[data-discount-checkbox]');
    const hasDiscount = variant.discount_cents > 0;
    if (typeof root._discountRequested === 'undefined') {
      root._discountRequested = root.dataset.defaultChecked === 'true';
    }
    root.hidden = !hasDiscount;
    fluxPaintDiscountSave(root, variant);
    const applied = hasDiscount && root._discountRequested;
    if (checkbox) checkbox.checked = applied;
    document.body.classList.toggle('discount-applied', applied);
  });
  paintFluxPrices(variant);
  pushFluxDiscount().then((cart) => {
    if (cart && cart.item_count > 0) refreshFluxCart(false);
  });
  document.querySelectorAll('[id^="ProductSubmitButton-"]').forEach((btn) => {
    const span = btn.querySelector('[data-flux-cta-label]') || btn.querySelector('span');
    if (variant.available) {
      btn.removeAttribute('disabled');
      if (span && span.hasAttribute('data-show-total-price')) {
        updateFluxCtaLabel(variant);
      } else if (span) {
        span.textContent = window.variantStrings ? window.variantStrings.addToCart : 'Add to Cart';
      }
    } else {
      btn.setAttribute('disabled', 'disabled');
      if (span) span.textContent = window.variantStrings ? window.variantStrings.soldOut : 'Sold out';
    }
  });
  document.querySelectorAll('[data-flux-buybar]').forEach((bar) => {
    const img = bar.querySelector('[data-flux-buybar-img]');
    if (img && variant.featured_image && variant.featured_image.src) {
      img.src = variant.featured_image.src;
      img.srcset = `${variant.featured_image.src} 640w`;
    }
    const atc = bar.querySelector('[data-flux-buybar-atc]');
    const buy = bar.querySelector('[data-flux-buybar-buy]');
    const label = variant.available
      ? (window.variantStrings ? window.variantStrings.addToCart : 'Add to Cart')
      : (window.variantStrings ? window.variantStrings.soldOut : 'Sold out');
    if (atc) {
      atc.disabled = !variant.available;
      atc.textContent = label;
    }
    if (buy) buy.disabled = !variant.available;
  });
  document.querySelectorAll('product-form input.product-variant-id, product-form input[name="id"]').forEach((input) => {
    input.value = variant.id;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const carousel = document.querySelector('velotric-carousel');
  if (carousel && typeof carousel.renderInstantSlides === 'function' && variant.images) {
    carousel.renderInstantSlides(variant.images);
  }
  document.querySelectorAll('[data-product-spec-values]').forEach((element) => {
    try {
      const values = JSON.parse(element.dataset.productSpecValues);
      if (values[variant.id] != null) element.textContent = values[variant.id];
    } catch (err) {}
  });
  if (typeof publish !== 'undefined' && typeof PUB_SUB_EVENTS !== 'undefined') {
    publish(PUB_SUB_EVENTS.variantChange, {
      data: { variant, sectionId: container.dataset.section, html: document.documentElement }
    });
  }
});

document.addEventListener('click', (event) => {
  const toggle = event.target.closest('.velotric-discount-code, .aotos-unified-discount');
  if (!toggle || toggle.hidden) return;
  const area = toggle.closest('[data-discount-code]');
  if (!area || area.hidden) return;
  const checkbox = area.querySelector('[data-discount-checkbox]');
  if (!checkbox) return;
  area._discountRequested = !checkbox.checked;
  checkbox.checked = area._discountRequested;
  document.body.classList.toggle('discount-applied', area._discountRequested);
  const current = fluxCurrentVariant();
  paintFluxPrices(current);
  updateFluxCtaLabel(current);
  pushFluxDiscount().then((cart) => {
    if (cart && cart.item_count > 0) refreshFluxCart(false);
  });
});

document.addEventListener('click', (event) => {
  const tile = event.target.closest('[data-addon-btn]');
  if (tile && tile.closest('.aotos-flux')) {
    const next = tile.getAttribute('aria-pressed') !== 'true';
    tile.setAttribute('aria-pressed', next ? 'true' : 'false');
    const plus = tile.querySelector('.aotos-addon-tile__plus');
    if (plus) plus.textContent = next ? '✓' : '+';
    updateFluxAddonSummary();
    updateFluxCtaLabel(fluxCurrentVariant());
    return;
  }
  const toggle = event.target.closest('[data-perk-popover-toggle]');
  if (toggle) {
    event.preventDefault();
    const item = toggle.closest('.aotos-flux-perks__item');
    if (!item) return;
    const open = !item.classList.contains('is-open');
    document.querySelectorAll('.aotos-flux-perks__item.is-open').forEach((el) => {
      if (el !== item) {
        el.classList.remove('is-open');
        el.querySelector('[data-perk-popover-toggle]')?.setAttribute('aria-expanded', 'false');
      }
    });
    item.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (!open) toggle.blur();
    return;
  }
  if (!event.target.closest('.aotos-flux-perks__item')) {
    document.querySelectorAll('.aotos-flux-perks__item.is-open').forEach((el) => {
      el.classList.remove('is-open');
      el.querySelector('[data-perk-popover-toggle]')?.setAttribute('aria-expanded', 'false');
    });
  }
});

if (!customElements.get('size-fit-drawer')) {
  customElements.define(
    'size-fit-drawer',
    class SizeFitDrawer extends HTMLElement {
      connectedCallback() {
        if (this.dataset.initialized === 'true') return;
        this.dataset.initialized = 'true';
        this.trigger = this.querySelector('[data-size-fit-open]');
        this.panel = this.querySelector('[data-size-fit-panel]');
        this.closeButtons = this.querySelectorAll('[data-size-fit-close]');
        this.tabs = Array.from(this.querySelectorAll('[data-size-fit-tab]'));
        this.images = Array.from(this.querySelectorAll('[data-size-fit-image]'));
        this.handleKeydown = this.handleKeydown.bind(this);
        this.show = this.show.bind(this);
        this.hide = this.hide.bind(this);
        this.trigger?.addEventListener('click', (event) => {
          event.preventDefault();
          this.show();
        });
        this.closeButtons.forEach((button) =>
          button.addEventListener('click', (event) => {
            event.preventDefault();
            this.hide();
          })
        );
        this.tabs.forEach((tab) => {
          tab.addEventListener('click', () => this.activateVariant(tab.dataset.sizeFitTab));
        });
      }
      disconnectedCallback() {
        document.removeEventListener('keydown', this.handleKeydown);
        document.body.classList.remove('size-fit-drawer-open');
      }
      show() {
        const urlVariant = new URL(window.location.href).searchParams.get('variant');
        this.activateVariant(urlVariant || this.dataset.initialVariant);
        this.setAttribute('open', '');
        this.trigger?.setAttribute('aria-expanded', 'true');
        this.panel?.setAttribute('aria-hidden', 'false');
        document.body.classList.add('size-fit-drawer-open');
        document.addEventListener('keydown', this.handleKeydown);
        requestAnimationFrame(() => this.panel?.focus());
      }
      hide() {
        this.removeAttribute('open');
        this.trigger?.setAttribute('aria-expanded', 'false');
        this.panel?.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('size-fit-drawer-open');
        document.removeEventListener('keydown', this.handleKeydown);
        this.trigger?.focus();
      }
      activateVariant(variantId) {
        const activeTab = this.tabs.find((tab) => tab.dataset.sizeFitTab === String(variantId)) || this.tabs[0];
        if (!activeTab) return;
        this.tabs.forEach((tab) => {
          const isActive = tab === activeTab;
          tab.setAttribute('aria-selected', String(isActive));
          tab.tabIndex = isActive ? 0 : -1;
        });
        this.images.forEach((image) => {
          image.setAttribute('aria-hidden', String(image.dataset.sizeFitImage !== activeTab.dataset.sizeFitTab));
        });
      }
      handleKeydown(event) {
        if (event.key === 'Escape') this.hide();
      }
    }
  );
}

const relocateSpecs = () => {
  document.querySelectorAll('.aotos-flux').forEach((root) => {
    const specs = root.querySelector('[data-product-specs]');
    const desktop = root.querySelector('[data-product-specs-desktop]');
    const mobile = root.querySelector('[data-product-specs-mobile]');
    if (!specs || !desktop || !mobile) return;
    if (window.matchMedia('(max-width: 768px)').matches) {
      if (specs.parentElement !== mobile) mobile.appendChild(specs);
    } else if (specs.parentElement !== desktop) {
      desktop.appendChild(specs);
    }
  });
};
relocateSpecs();
window.addEventListener('resize', relocateSpecs, { passive: true });

document.querySelectorAll('.product-rating').forEach((root) => {
  const badge = root.querySelector('.product-rating__badge');
  const placeholder = root.querySelector('.product-rating__placeholder');
  if (!badge || !placeholder) return;
  const reveal = () => {
    const badgeRoot = badge.querySelector('.jdgm-prev-badge');
    const count = parseInt(badgeRoot?.getAttribute('data-number-of-reviews') || '0', 10);
    if (!badgeRoot || count < 1) return false;
    const countEl = root.querySelector('.product-rating__count');
    if (countEl) {
      const label = countEl.textContent.replace(/^\s*\d+\s*/, '').trim() || 'reviews';
      countEl.textContent = `${count} ${label}`;
    }
    root.classList.add('is-rating-ready');
    badge.removeAttribute('aria-hidden');
    placeholder.setAttribute('aria-hidden', 'true');
    observer.disconnect();
    return true;
  };
  const observer = new MutationObserver(reveal);
  if (!reveal()) observer.observe(badge, { childList: true, subtree: true, characterData: true });
});

document.querySelectorAll('[data-flux-buybar]').forEach((bar) => {
  const watch = document.getElementById(bar.getAttribute('data-watch'));
  const atc = bar.querySelector('[data-flux-buybar-atc]');
  const buy = bar.querySelector('[data-flux-buybar-buy]');
  if (!watch || !atc || !buy) return;
  const setVisible = (desktopShow, mobileShow) => {
    bar.classList.toggle('is-visible', desktopShow);
    bar.classList.toggle('is-mobile-visible', mobileShow);
    const active = desktopShow || mobileShow;
    bar.setAttribute('aria-hidden', active ? 'false' : 'true');
  };
  if ('IntersectionObserver' in window) {
    const footer = document.querySelector('.shopify-section-group-footer-group') || document.querySelector('footer.aotos-footer');
    let footerInView = false;
    let ctaInView = false;
    let ticking = false;
    const sync = () => {
      const isMobile = window.matchMedia('(max-width: 768px)').matches;
      const rect = watch.getBoundingClientRect();
      if (isMobile) {
        setVisible(false, !ctaInView && !footerInView);
      } else {
        setVisible(rect.bottom <= 0 && !footerInView, false);
      }
    };
    const requestSync = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        sync();
      });
    };
    const ctaIo = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === watch) ctaInView = entry.isIntersecting;
      });
      requestSync();
    }, { threshold: 0.15 });
    ctaIo.observe(watch);
    if (footer) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.target === footer) footerInView = entry.isIntersecting;
        });
        requestSync();
      }, { threshold: 0 });
      io.observe(footer);
    }
    window.addEventListener('scroll', requestSync, { passive: true });
    window.addEventListener('resize', requestSync, { passive: true });
    sync();
  }
  atc.addEventListener('click', () => {
    if (!atc.disabled) watch.click();
  });
  buy.addEventListener('click', () => {
    const form = watch.closest('form');
    if (!form || buy.disabled || watch.disabled) return;
    buy.disabled = true;
    const config = {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/javascript' },
      body: new FormData(form)
    };
    const addUrl = (window.routes && window.routes.cart_add_url) || '/cart/add';
    pushFluxDiscount()
      .then(() => fetch(addUrl, config))
      .then((response) => response.json())
      .then((data) => {
        if (data && data.status) {
          buy.disabled = false;
          return;
        }
        return pushFluxDiscount(true).then(() => {
          window.location.href = bar.getAttribute('data-checkout') || '/checkout';
        });
      })
      .catch(() => {
        buy.disabled = false;
      });
  });
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (!form || form.tagName !== 'FORM' || form.getAttribute('data-type') !== 'add-to-cart-form') return;
  if (!form.closest('.aotos-flux')) return;
  const addonItems = getFluxAddonItems();
  const hasDiscount = fluxDiscountCode();
  if (!hasDiscount && !addonItems.length) return;
  event.preventDefault();
  event.stopPropagation();
  const productForm = form.closest('product-form');
  const button = form.querySelector('[type="submit"]');
  if (button) {
    button.setAttribute('aria-disabled', 'true');
    button.classList.add('loading');
  }
  const spinner = productForm && productForm.querySelector('.loading__spinner');
  if (spinner) spinner.classList.remove('hidden');
  const cart = document.querySelector('cart-drawer') || document.querySelector('cart-notification');
  const finish = () => {
    if (button) {
      button.classList.remove('loading');
      if (!button.hasAttribute('disabled')) button.removeAttribute('aria-disabled');
    }
    if (spinner) spinner.classList.add('hidden');
    if (cart && cart.classList.contains('is-empty')) cart.classList.remove('is-empty');
  };
  pushFluxDiscount()
    .then(() => {
      const addUrl = (window.routes && window.routes.cart_add_url) || '/cart/add';
      if (addonItems.length) {
        const mainId = parseInt(form.querySelector('[name="id"]')?.value, 10);
        const items = [];
        if (mainId > 0) items.push({ id: mainId, quantity: 1 });
        addonItems.forEach((item) => items.push(item));
        const payload = { items };
        if (cart && typeof cart.getSectionsToRender === 'function') {
          payload.sections = cart.getSectionsToRender().map((section) => section.id);
          payload.sections_url = window.location.pathname;
          if (typeof cart.setActiveElement === 'function') cart.setActiveElement(document.activeElement);
        }
        return fetch(addUrl.indexOf('.js') === -1 ? `${addUrl}.js` : addUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload)
        }).then((response) => response.json());
      }
      const config = {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/javascript' }
      };
      const formData = new FormData(form);
      if (cart && typeof cart.getSectionsToRender === 'function') {
        formData.append('sections', cart.getSectionsToRender().map((section) => section.id));
        formData.append('sections_url', window.location.pathname);
        if (typeof cart.setActiveElement === 'function') cart.setActiveElement(document.activeElement);
      }
      config.body = formData;
      return fetch(addUrl, config).then((response) => response.json());
    })
    .then((data) => {
      if (!data) return null;
      if (data.status) {
        const message = data.description || data.message || '';
        const wrapper = productForm && productForm.querySelector('.product-form__error-message-wrapper');
        const messageEl = wrapper && wrapper.querySelector('.product-form__error-message');
        if (wrapper && messageEl && message) {
          wrapper.hidden = false;
          messageEl.textContent = message;
        }
        return null;
      }
      return pushFluxDiscount(true).then(() => refreshFluxCart(true));
    })
    .catch(() => {})
    .finally(finish);
}, true);

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (!form || form.id !== 'CartDrawer-Form') return;
  if (!fluxDiscountCode()) return;
  const submitter = event.submitter;
  if (!submitter || submitter.name !== 'checkout') return;
  if (form.dataset.fluxCheckoutReady === '1') {
    delete form.dataset.fluxCheckoutReady;
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  pushFluxDiscount(true).finally(() => {
    form.dataset.fluxCheckoutReady = '1';
    if (submitter && typeof form.requestSubmit === 'function') form.requestSubmit(submitter);
    else form.submit();
  });
}, true);

if (fluxDiscountCode()) {
  pushFluxDiscount(!fluxDiscountWanted()).then((cart) => {
    if (cart && cart.item_count > 0) refreshFluxCart(false);
  });
}
