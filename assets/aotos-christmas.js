(function () {
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var toast = document.querySelector('[data-xmas-toast]');
  var toastTimer = null;
  var showToast = function (message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.classList.remove('is-visible'); }, 2200);
  };

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-xmas-copy]');
    if (!button) return;
    var code = button.getAttribute('data-xmas-copy');
    var hint = button.querySelector('[data-xmas-hint]');
    var previous = hint ? hint.textContent : '';
    var done = function () {
      if (hint) hint.textContent = '✓ Copied';
      showToast('Code ' + code + ' copied!');
      window.setTimeout(function () { if (hint) hint.textContent = previous; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done, done);
    } else {
      done();
    }
  });

  var nav = document.querySelector('[data-xmas-quick]');
  if (nav) {
    var host = nav.closest('.shopify-section') || nav;
    var wrap = nav.closest('.xmas-quick-wrap') || nav;
    var hero = document.querySelector('.xmas-hero');
    var items = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'))
      .map(function (link) { return { link: link, target: document.querySelector(link.getAttribute('href')) }; })
      .filter(function (item) { return item.target; });
    var active = items.length ? items[0].link : null;
    var ticking = false;
    var setActive = function (link) {
      if (!link || link === active) return;
      if (active) {
        active.classList.remove('is-current');
        active.removeAttribute('aria-current');
      }
      active = link;
      link.classList.add('is-current');
      link.setAttribute('aria-current', 'true');
      if (nav.scrollWidth > nav.clientWidth) {
        var left = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
        nav.scrollTo({ left: Math.max(0, left), behavior: reduced ? 'auto' : 'smooth' });
      }
    };
    var update = function () {
      ticking = false;
      wrap.classList.toggle('is-visible', !hero || hero.getBoundingClientRect().bottom <= 0);
      var line = host.getBoundingClientRect().top + wrap.offsetHeight + window.innerHeight * 0.25;
      var current = items[0];
      items.forEach(function (item) {
        if (item.target.getBoundingClientRect().top <= line) current = item;
      });
      if (current) setActive(current.link);
    };
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  var cdWrap = document.querySelector('[data-xmas-end]');
  var end = Date.parse(cdWrap ? cdWrap.getAttribute('data-xmas-end') : '');
  if (isNaN(end)) end = Date.parse('2027-01-05T23:59:00-08:00');
  var days = document.getElementById('xmasDays');
  var hours = document.getElementById('xmasHours');
  var mins = document.getElementById('xmasMins');
  var secs = document.getElementById('xmasSecs');
  var label = document.getElementById('xmasCountdownLabel');
  if (days && hours && mins && secs) {
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var timer = null;
    var tick = function () {
      var left = end - Date.now();
      if (left <= 0) {
        days.textContent = '00';
        hours.textContent = '00';
        mins.textContent = '00';
        secs.textContent = '00';
        if (label) label.textContent = (cdWrap && cdWrap.getAttribute('data-xmas-ended-label')) || 'CHRISTMAS SALE ENDED';
        window.clearInterval(timer);
        return;
      }
      var total = Math.floor(left / 1000);
      days.textContent = pad(Math.floor(total / 86400));
      hours.textContent = pad(Math.floor((total % 86400) / 3600));
      mins.textContent = pad(Math.floor((total % 3600) / 60));
      secs.textContent = pad(total % 60);
    };
    tick();
    timer = window.setInterval(tick, 1000);
  }

  var track = document.querySelector('[data-xmas-reviews]');
  if (track) {
    var step = function (dir) {
      var card = track.querySelector('.xmas-yt');
      var width = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : 360;
      track.scrollBy({ left: dir * width, behavior: reduced ? 'auto' : 'smooth' });
    };
    var prev = document.querySelector('[data-xmas-reviews-prev]');
    var next = document.querySelector('[data-xmas-reviews-next]');
    if (prev) prev.addEventListener('click', function () { step(-1); });
    if (next) next.addEventListener('click', function () { step(1); });
  }

  var dialog = document.querySelector('[data-xmas-dialog]');
  var frame = dialog ? dialog.querySelector('iframe') : null;
  if (dialog && frame) {
    document.addEventListener('click', function (event) {
      var thumb = event.target.closest('[data-xmas-yt]');
      if (!thumb) return;
      var id = thumb.getAttribute('data-xmas-yt');
      var heading = dialog.querySelector('[data-xmas-dialog-title]');
      var external = dialog.querySelector('[data-xmas-dialog-link]');
      if (heading) heading.textContent = thumb.getAttribute('data-xmas-title') || 'Rider Review';
      if (external) external.href = 'https://www.youtube.com/watch?v=' + id;
      frame.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0';
      if (typeof dialog.showModal === 'function') dialog.showModal();
    });
    var closeDialog = function () {
      frame.src = '';
      if (dialog.open) dialog.close();
    };
    var closeButton = dialog.querySelector('[data-xmas-dialog-close]');
    if (closeButton) closeButton.addEventListener('click', closeDialog);
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) closeDialog();
    });
    dialog.addEventListener('close', function () { frame.src = ''; });
  }

  var form = document.getElementById('xmasSubscribeForm');
  if (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var input = form.querySelector('input[type="email"]');
      var message = document.querySelector('[data-xmas-sub-msg]');
      var button = form.querySelector('button[type="submit"]');
      var email = input ? input.value.trim() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (message) message.textContent = 'Please enter a valid email address.';
        if (input) input.focus();
        return;
      }
      var companyId = form.getAttribute('data-klaviyo-company');
      var listId = form.getAttribute('data-klaviyo-list');
      if (button) button.disabled = true;
      if (message) message.textContent = 'Subscribing to AOTOS Xmas list...';
      fetch('https://a.klaviyo.com/client/subscriptions?company_id=' + encodeURIComponent(companyId), {
        method: 'POST',
        headers: {
          'content-type': 'application/vnd.api+json',
          revision: '2024-10-15'
        },
        body: JSON.stringify({
          data: {
            type: 'subscription',
            attributes: {
              custom_source: 'AOTOS Christmas 2026 Sale Insider',
              profile: {
                data: {
                  type: 'profile',
                  attributes: {
                    email: email,
                    properties: {
                      xmas_campaign: 'AOTOS Christmas 2026',
                      xmas_entered_at: new Date().toISOString()
                    }
                  }
                }
              }
            },
            relationships: { list: { data: { type: 'list', id: listId } } }
          }
        })
      }).then(function (res) {
        if (res.ok || res.status === 202) {
          if (message) message.textContent = form.getAttribute('data-xmas-success') || 'You’re in! Check your inbox for AOTOS Christmas Insider perks & giveaway updates.';
          if (input) input.value = '';
          showToast('Subscribed to AOTOS Xmas list!');
        } else if (message) {
          message.textContent = 'Subscription error (' + res.status + '). Please try again.';
        }
      }).catch(function () {
        if (message) message.textContent = 'Network error connecting to Klaviyo. Please try again.';
      }).finally(function () {
        if (button) button.disabled = false;
      });
    });
  }

  var l2Card = document.querySelector('[data-xmas-l2]');
  if (l2Card) {
    var l2Img = l2Card.querySelector('.xmas-l2__img, .xmas-l2__media img');
    var l2Label = l2Card.querySelector('[data-xmas-l2-label]');
    var l2Cta = l2Card.querySelector('[data-xmas-l2-cta]');
    var l2Base = l2Cta ? (l2Cta.getAttribute('data-l2-base') || l2Cta.getAttribute('href') || '') : '';
    var l2Swatches = Array.prototype.slice.call(l2Card.querySelectorAll('[data-xmas-l2-swatch]'));
    l2Swatches.forEach(function (swatch) {
      swatch.addEventListener('click', function () {
        if (swatch.disabled) return;
        l2Swatches.forEach(function (item) {
          item.setAttribute('aria-pressed', item === swatch ? 'true' : 'false');
        });
        var color = swatch.getAttribute('data-l2-color') || '';
        if (l2Label) l2Label.textContent = color;
        if (l2Img) {
          var src = swatch.getAttribute('data-src') || swatch.getAttribute('data-l2-img');
          var srcset = swatch.getAttribute('data-srcset');
          if (src) l2Img.src = src;
          if (srcset) l2Img.setAttribute('srcset', srcset);
          else l2Img.removeAttribute('srcset');
          if (color) l2Img.alt = 'AOTOS L2 Smart Rideable Suitcase in ' + color;
        }
        if (l2Cta) {
          var variantId = swatch.getAttribute('data-l2-variant');
          if (variantId && l2Base) l2Cta.href = l2Base + (l2Base.indexOf('?') >= 0 ? '&' : '?') + 'variant=' + variantId;
        }
      });
    });
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-xmas-atc]');
    if (!button) return;
    if (button.disabled || button.classList.contains('is-loading')) return;
    var variantId = Number(button.getAttribute('data-variant-id'));
    if (!variantId) return;

    var discountCode = (button.getAttribute('data-discount-code') || '').trim();
    var productTitle = button.getAttribute('data-product-title') || 'Item';
    var originalLabel = button.textContent;
    button.disabled = true;
    button.classList.add('is-loading');
    button.textContent = 'Adding...';

    var cartDrawer = document.querySelector('cart-drawer');
    var sectionsToRender = cartDrawer && typeof cartDrawer.getSectionsToRender === 'function'
      ? cartDrawer.getSectionsToRender().map(function (s) { return s.id; })
      : ['cart-drawer', 'cart-icon-bubble'];
    var sectionsParam = sectionsToRender.join(',');
    var cartUpdateBase = (window.routes && window.routes.cart_update_url) || '/cart/update';
    var cartUpdateUrl = cartUpdateBase.indexOf('.js') === -1 ? cartUpdateBase + '.js' : cartUpdateBase;
    var cartUrl = (window.routes && window.routes.cart_url) || '/cart';

    var addPayload = { id: variantId, quantity: 1 };
    if (!discountCode) {
      addPayload.sections = sectionsParam;
      addPayload.sections_url = window.location.pathname;
    }

    var fetchSectionsFallback = function () {
      return fetch(cartUrl + '?sections=' + encodeURIComponent(sectionsParam), {
        headers: { Accept: 'application/json' }
      }).then(function (r) { return r.json(); });
    };

    var applyDiscountAndSections = function (addData) {
      if (!discountCode) {
        return Promise.resolve({ sections: addData.sections || null, appliedCode: '' });
      }
      return fetch('/cart.js', { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (cart) {
          var existing = (cart.discount_codes || []).map(function (item) { return item.code; }).filter(Boolean);
          var next = existing.filter(function (item) {
            return item.toUpperCase() !== discountCode.toUpperCase();
          });
          next.push(discountCode);
          return fetch(cartUpdateUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify({
              discount: next.join(','),
              sections: sectionsParam,
              sections_url: window.location.pathname
            })
          }).then(function (r) { return r.json(); });
        })
        .then(function (updateData) {
          if (updateData && updateData.sections) {
            return { sections: updateData.sections, appliedCode: discountCode };
          }
          return fetchSectionsFallback().then(function (sections) {
            return { sections: sections, appliedCode: discountCode };
          });
        })
        .catch(function () {
          return fetchSectionsFallback().then(function (sections) {
            return { sections: sections, appliedCode: '' };
          }).catch(function () {
            return { sections: null, appliedCode: '' };
          });
        });
    };

    fetch('/cart/add.js', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify(addPayload)
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (result) {
        var addData = result.data || {};
        if (!result.ok || addData.status) {
          showToast(addData.description || addData.message || 'Could not add item to cart.');
          return null;
        }
        return applyDiscountAndSections(addData).then(function (resObj) {
          return { addData: addData, sections: resObj.sections, appliedCode: resObj.appliedCode };
        });
      })
      .then(function (finalRes) {
        if (!finalRes) return;
        if (typeof window.publish === 'function' && window.PUB_SUB_EVENTS && window.PUB_SUB_EVENTS.cartUpdate) {
          window.publish(window.PUB_SUB_EVENTS.cartUpdate, {
            source: 'xmas-atc',
            productVariantId: String(variantId),
            cartData: finalRes.addData
          });
        }
        if (cartDrawer && typeof cartDrawer.renderContents === 'function' && finalRes.sections) {
          if (typeof cartDrawer.setActiveElement === 'function') cartDrawer.setActiveElement(button);
          cartDrawer.classList.remove('is-empty');
          cartDrawer.renderContents({ id: finalRes.addData.id, sections: finalRes.sections });
          showToast(finalRes.appliedCode ? productTitle + ' added — ' + finalRes.appliedCode + ' applied!' : productTitle + ' added to cart!');
        } else {
          window.location.href = cartUrl;
        }
      })
      .catch(function () {
        showToast('Network error adding item to cart. Please try again.');
      })
      .finally(function () {
        button.disabled = false;
        button.classList.remove('is-loading');
        button.textContent = originalLabel;
      });
  });
})();
