/* ============================================================
   LSTE – Main JavaScript (vanilla, no dependencies)
   Nav is now static HTML (built at build time — see
   scripts/inject-partials.mjs), so this file only handles
   interaction: menu, forms, reveal, countdown, tabs, lightbox.
   ============================================================ */
(function () {
  'use strict';

  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function trapFocus(container, onEscape) {
    let lastFocused = document.activeElement;
    function handleKeydown(e) {
      if (e.key === 'Escape') { onEscape(); return; }
      if (e.key !== 'Tab') return;
      const focusables = Array.from(container.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', handleKeydown);
    return function release() {
      document.removeEventListener('keydown', handleKeydown);
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    };
  }

  /* ── Sticky header ─────────────────────────────────────────── */
  function initHeader() {
    const header = document.getElementById('site-header');
    if (!header) return;
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ── Announcement bar ─────────────────────────────────────── */
  function initAnnouncement() {
    const bar = document.getElementById('announcement-bar');
    if (!bar) return;
    function setHeight() {
      document.documentElement.style.setProperty('--ann-h', bar.offsetHeight + 'px');
    }
    setHeight();
    window.addEventListener('resize', setHeight);
    const closeBtn = bar.querySelector('.announcement-bar__close');
    closeBtn && closeBtn.addEventListener('click', () => {
      bar.remove();
      document.documentElement.style.setProperty('--ann-h', '0px');
    });
  }

  /* ── Mobile nav ────────────────────────────────────────────── */
  function initMobileMenu() {
    const toggle = document.getElementById('nav-toggle');
    const panel = document.getElementById('mobile-nav-panel');
    if (!toggle || !panel) return;

    let releaseFocus = null;

    function close() {
      panel.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open menu');
      document.body.style.overflow = '';
      if (releaseFocus) { releaseFocus(); releaseFocus = null; }
    }

    function open() {
      panel.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Close menu');
      document.body.style.overflow = 'hidden';
      const firstLink = panel.querySelector('a');
      firstLink && firstLink.focus();
      releaseFocus = trapFocus(panel, close);
    }

    toggle.addEventListener('click', () => {
      panel.classList.contains('is-open') ? close() : open();
    });

    panel.addEventListener('click', (e) => {
      if (e.target.closest('a')) close();
    });
  }

  /* ── Desktop nav dropdowns ("Edition 2026", "More") ─────────────
     Every .main-nav-item--dropdown holds a trigger button and its menu
     (aria-controls). Opening one closes the others. */
  function initNavDropdown() {
    const items = [...document.querySelectorAll('.main-nav-item--dropdown')]
      .map((item) => {
        const trigger = item.querySelector('.main-nav-link--dropdown');
        const menu = trigger && document.getElementById(trigger.getAttribute('aria-controls'));
        return trigger && menu ? { item, trigger, menu } : null;
      })
      .filter(Boolean);
    if (!items.length) return;

    function close(d) {
      d.menu.hidden = true;
      d.trigger.setAttribute('aria-expanded', 'false');
    }
    function open(d) {
      items.forEach((o) => { if (o !== d) close(o); });
      d.menu.hidden = false;
      d.trigger.setAttribute('aria-expanded', 'true');
    }

    items.forEach((d) => {
      d.trigger.addEventListener('click', () => {
        d.menu.hidden ? open(d) : close(d);
      });
      // Nothing unloads the page when the target is an in-page anchor on the
      // current page (e.g. /#sponsors once initSamePageAnchors has rewritten
      // it), so the menu has to close itself.
      d.menu.addEventListener('click', (e) => {
        if (e.target.closest('a')) close(d);
      });
      d.trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !d.menu.hidden) close(d);
      });
      d.menu.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { close(d); d.trigger.focus(); }
      });
    });
    document.addEventListener('click', (e) => {
      items.forEach((d) => { if (!d.menu.hidden && !d.item.contains(e.target)) close(d); });
    });
    document.addEventListener('focusout', (e) => {
      const next = e.relatedTarget;
      items.forEach((d) => { if (!d.menu.hidden && (!next || !d.item.contains(next))) close(d); });
    });
  }

  /* ── Animated stat counters ───────────────────────────────── */
  function initCounters() {
    const els = document.querySelectorAll('.stat-value, .stats-row__value');
    if (!els.length) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function animate(el) {
      // The number lives in the element's leading text node; a trailing
      // "+"/"%"/"th" suffix is its own colored <span> sibling. Only the
      // text node gets mutated during the count-up — previously this set
      // el.textContent wholesale, which flattened out and destroyed that
      // suffix span's own color on every animation run.
      const numNode = el.childNodes[0];
      if (!numNode || numNode.nodeType !== Node.TEXT_NODE) return;
      const numText = numNode.textContent.trim();
      if (!/^[\d,]+$/.test(numText)) return;

      const target = parseInt(numText.replace(/,/g, ''), 10);
      const hasComma = numText.includes(',');
      const suffix = el.textContent.trim().slice(numText.length);
      const looksLikeYear = suffix === '' && numText.length === 4 && target > 1900 && target < 2100;
      // Ordinals (e.g. "8th") aren't a quantity to count up to — animating
      // the numeral alone produces grammatically wrong intermediates like
      // "1th, 2th, 3th" before landing on the real suffix.
      const looksLikeOrdinal = /^(st|nd|rd|th)$/i.test(suffix.trim());
      if (reduceMotion || !target || looksLikeYear || looksLikeOrdinal) return;

      const duration = 1100;
      const start = performance.now();
      function tick(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const value = Math.round(target * eased);
        numNode.textContent = hasComma ? value.toLocaleString('en-US') : String(value);
        if (progress < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }

    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animate(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });
    els.forEach((el) => observer.observe(el));
  }

  /* ── Reveal on scroll ──────────────────────────────────────── */
  function initReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    // threshold: 0 (not a fraction like 0.12) — a reveal target that wraps a
    // tall multi-item grid/masonry can be many viewport-heights tall, so its
    // visible fraction never reaches a percentage-based threshold and it
    // never fires. Firing on any intersection at all works for both a small
    // card and a long grid.
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });
    els.forEach((el) => observer.observe(el));
  }

  /* ── Back to top ───────────────────────────────────────────── */
  function initBackToTop() {
    const btn = document.getElementById('back-to-top');
    if (!btn) return;
    window.addEventListener('scroll', () => {
      btn.classList.toggle('is-visible', window.scrollY > 480);
    }, { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* ── Smooth in-page anchors ────────────────────────────────── */
  /* ── Nav links pointing at the current page ───────────────────
     The nav is authored with site-root paths ("/#sponsors") and
     scripts/localize-paths.mjs rewrites them into real relative URLs
     ("./index.html#sponsors") so every page also works over file://. On
     the very page a link points at, that full URL makes the browser
     reload rather than move down the page. Reducing those links to their
     bare hash lets initSmoothScroll below treat them as the in-page jumps
     they are. Runs before it, since it queries the DOM once at init. */
  function initSamePageAnchors() {
    const samePage = (a, b) => a.replace(/index\.html$/, '') === b.replace(/index\.html$/, '');
    document.querySelectorAll('.main-nav a[href*="#"], .mobile-nav-list a[href*="#"]').forEach((link) => {
      const url = new URL(link.href, location.href);
      if (!url.hash || !samePage(url.pathname, location.pathname)) return;
      link.setAttribute('href', url.hash);
    });
  }

  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href').slice(1);
        if (!id) return;
        const target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        const headerH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 76;
        const top = target.getBoundingClientRect().top + window.scrollY - headerH - 16;
        window.scrollTo({ top, behavior: 'smooth' });
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      });
    });
  }

  /* ── Tabs ──────────────────────────────────────────────────── */
  function initTabs() {
    document.querySelectorAll('[data-tabs]').forEach((component) => {
      const tabs = Array.from(component.querySelectorAll('[role="tab"]'));
      const panels = Array.from(component.querySelectorAll('[role="tabpanel"]'));
      if (!tabs.length) return;

      function activate(index, focus) {
        tabs.forEach((tab, i) => {
          const active = i === index;
          tab.setAttribute('aria-selected', String(active));
          tab.tabIndex = active ? 0 : -1;
          if (panels[i]) panels[i].hidden = !active;
        });
        if (focus) tabs[index].focus();
      }

      tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => activate(i, false));
        tab.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); activate((i + 1) % tabs.length, true); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); activate((i - 1 + tabs.length) % tabs.length, true); }
        });
      });

      activate(0, false);
    });

    // A link elsewhere on the page can pre-select a tab: <a href="#section"
    // data-open-tab="tab-id">. The href still scrolls natively.
    document.querySelectorAll('a[data-open-tab]').forEach((link) => {
      link.addEventListener('click', () => {
        const tab = document.getElementById(link.dataset.openTab);
        if (tab) tab.click();
      });
    });
  }

  /* ── Gallery lightbox ──────────────────────────────────────── */
  function initGallery() {
    const grids = document.querySelectorAll('.gallery-grid');
    const lightbox = document.querySelector('.lightbox');
    if (!grids.length || !lightbox) return;

    const imgEl = lightbox.querySelector('.lightbox__img');
    const closeBtn = lightbox.querySelector('.lightbox__close');
    const prevBtn = lightbox.querySelector('.lightbox__prev');
    const nextBtn = lightbox.querySelector('.lightbox__next');

    const items = [];
    let current = 0;
    let releaseFocus = null;

    function show() {
      imgEl.src = items[current].src;
      imgEl.alt = items[current].alt || '';
    }
    function open(idx) {
      current = idx;
      show();
      lightbox.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      closeBtn && closeBtn.focus();
      releaseFocus = trapFocus(lightbox, close);
    }
    function close() {
      lightbox.classList.remove('is-open');
      document.body.style.overflow = '';
      if (releaseFocus) { releaseFocus(); releaseFocus = null; }
    }
    function prev() { current = (current - 1 + items.length) % items.length; show(); }
    function next() { current = (current + 1) % items.length; show(); }

    grids.forEach((grid) => {
      grid.querySelectorAll('.gallery-item').forEach((item) => {
        const img = item.querySelector('img');
        if (!img) return;
        const idx = items.length;
        items.push({ src: img.dataset.full || img.src, alt: img.alt });
        item.addEventListener('click', () => open(idx));
      });
    });

    closeBtn && closeBtn.addEventListener('click', close);
    prevBtn && prevBtn.addEventListener('click', prev);
    nextBtn && nextBtn.addEventListener('click', next);
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) close(); });
    lightbox.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    });
  }

  /* ── Auto-scroll carousels: clone each .js-auto-scroll's item set once
     and animate a slow translateX loop, so it reads as a continuous
     ticker rather than an obvious jump-cut. Direction (right-to-left by
     default) is just which keyframe the [data-direction="reverse"] CSS
     selects — same clone-and-measure logic either way, so a future
     reversed carousel is a one-line data attribute, not new JS. Skipped
     entirely (leaving the plain scrollable row from the CSS base state)
     under reduced motion or on narrow viewports, where an auto-scrolling
     row is harder to read and fights with touch
     scrolling. ─────────────────────────────────────────────────────── */
  function initAutoScrollCarousels() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return; // plain scrollable row instead

    document.querySelectorAll('.js-auto-scroll').forEach((carousel) => {
      // Narrow screens keep a plain scrollable row, unless the carousel
      // opts in with data-mobile="auto" (the homepage speakers preview).
      if (window.innerWidth < 768 && carousel.dataset.mobile !== 'auto') return;
      const track = carousel.querySelector('.js-auto-scroll__track');
      if (!track) return;
      const items = Array.from(track.children);
      if (items.length < 2) return;

      items.forEach((item) => {
        const clone = item.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));
        track.appendChild(clone);
      });

      const pxPerSecond = Number(carousel.dataset.speed) || 40; // slow, deliberate pace
      const halfWidth = track.scrollWidth / 2;
      track.style.setProperty('--auto-scroll-duration', halfWidth / pxPerSecond + 's');
      carousel.classList.add('is-animated');
    });
  }

  /* ── Forms (Contact / Newsletter — Formspree) ─────────────── */
  function initForms() {
    document.querySelectorAll('form[data-async]').forEach((form) => {
      const msg = form.querySelector('.form-msg');
      const btn = form.querySelector('[type="submit"]');
      const btnLabel = btn ? btn.textContent : '';

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const hp = form.querySelector('.hp-field');
        if (hp && hp.value) return;

        if (btn) { btn.disabled = true; btn.textContent = form.dataset.sendingLabel || 'Sending…'; }
        if (msg) { msg.textContent = ''; msg.className = 'form-msg'; }

        try {
          const res = await fetch(form.action, {
            method: 'POST',
            body: new FormData(form),
            headers: { Accept: 'application/json' },
          });
          if (!res.ok) throw new Error('Server error');
          if (msg) {
            msg.textContent = form.dataset.successMessage || 'Thank you, we will be in touch soon.';
            msg.className = 'form-msg form-msg--success';
          }
          form.reset();
        } catch {
          if (msg) {
            msg.textContent = form.dataset.errorMessage || 'Something went wrong. Please email hello@lste.lu directly.';
            msg.className = 'form-msg form-msg--error';
          }
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = btnLabel; }
        }
      });
    });
  }

  /* ── Awards countdown (/awards/) ───────────────────────────── */
  // [data-countdown] holds the deadline as an ISO date; its
  // [data-unit] children get days/hours/minutes/seconds. Stays hidden
  // without JS and hides itself again once the deadline has passed.
  function initAwardsCountdown() {
    const el = document.querySelector('[data-countdown]');
    if (!el) return;
    const end = new Date(el.dataset.countdown).getTime();
    if (Number.isNaN(end) || end <= Date.now()) return;

    const units = { days: 86400000, hours: 3600000, minutes: 60000, seconds: 1000 };
    let timer;
    function tick() {
      let left = end - Date.now();
      if (left <= 0) {
        el.hidden = true;
        clearInterval(timer);
        return;
      }
      for (const [unit, ms] of Object.entries(units)) {
        const value = Math.floor(left / ms);
        left -= value * ms;
        const out = el.querySelector(`[data-unit="${unit}"]`);
        if (out) out.textContent = String(value).padStart(2, '0');
      }
    }
    tick();
    el.hidden = false;
    timer = setInterval(tick, 1000);
  }

  /* ── Awards categories: judging criteria in a dialog (/awards/) ──
     Each card's "Judging criteria" button names a <template> holding
     that category's details; the dialog is filled from it on open.
     The buttons stay hidden without JS (the Enter links still work). */
  function initAwardModal() {
    const modal = document.getElementById('award-modal');
    if (!modal) return;
    const dialog = modal.querySelector('.award-modal');
    const body = document.getElementById('award-modal-body');
    const triggers = document.querySelectorAll('.award-card__more[data-award]');
    triggers.forEach((trigger) => {
      trigger.hidden = false;
      trigger.setAttribute('aria-haspopup', 'dialog');
    });

    // Page scroll is locked while the dialog is open; the scrollbar's
    // width is padded back so the page doesn't shift sideways.
    const root = document.documentElement;
    function lockScroll() {
      const gap = window.innerWidth - root.clientWidth;
      root.style.overflow = 'hidden';
      if (gap > 0) document.body.style.paddingRight = gap + 'px';
    }
    function unlockScroll() {
      root.style.overflow = '';
      document.body.style.paddingRight = '';
    }

    initSimpleModal({
      triggers,
      modal,
      closeBtn: document.getElementById('award-modal-close'),
      onOpen: (trigger) => {
        const tpl = document.getElementById(trigger.dataset.award);
        if (!tpl) return;
        body.replaceChildren(tpl.content.cloneNode(true));
        dialog.dataset.accent = tpl.dataset.accent || '';
        const scroller = body.querySelector('.award-modal__body');
        if (scroller) scroller.scrollTop = 0;
        lockScroll();
      },
      onClose: unlockScroll,
    });
  }

  /* ── Footer year ───────────────────────────────────────────── */
  function initFooterYear() {
    // Deliberately static content — a build-time year avoids a client
    // render just for text and keeps output cacheable/deterministic.
  }

  /* ── Shared simple modal: backdrop + dialog, focus trap, Escape and
     backdrop-click to close. Used by the "no archive" QA joke and the
     LinkedIn post player below — both just supply what happens on open
     (onOpen) and, optionally, on close (onClose). ──────────────────── */
  function initSimpleModal({ triggers, modal, closeBtn, onOpen, onClose }) {
    if (!triggers.length || !modal) return;
    let releaseFocus = null;

    function close() {
      modal.hidden = true;
      if (onClose) onClose();
      if (releaseFocus) { releaseFocus(); releaseFocus = null; }
    }

    triggers.forEach((trigger) => {
      trigger.addEventListener('click', () => {
        if (onOpen) onOpen(trigger);
        modal.hidden = false;
        releaseFocus = trapFocus(modal, close);
        closeBtn.focus();
      });
    });

    closeBtn && closeBtn.addEventListener('click', close);
    modal.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  }

  /* ── QA-themed empty state for editions with no archive ───────── */
  function initEmptyEditionModal() {
    const messageEl = document.getElementById('empty-edition-message');
    const JOKES = [
      'Looks like this edition escaped our regression tests.',
      "Even our testers couldn't find any archives for this one.",
      "404: recap not found. We've logged a bug and moved on.",
      'This edition shipped to production, but the archives never made it past QA.',
      'We searched high and low; this recap is still stuck in a "pending review" state.',
    ];
    initSimpleModal({
      triggers: document.querySelectorAll('.js-empty-edition'),
      modal: document.getElementById('empty-edition-modal'),
      closeBtn: document.getElementById('empty-edition-close'),
      onOpen: (trigger) => {
        const year = trigger.dataset.edition || 'this edition';
        const joke = JOKES[Math.floor(Math.random() * JOKES.length)];
        messageEl.textContent = joke + ' (LSTE ' + year + ')';
      },
    });
  }

  /* ── LinkedIn post cards: open the real embed in a lazy modal ──── */
  function initLinkedInModal() {
    const iframe = document.getElementById('linkedin-modal-iframe');
    if (!iframe) return;
    initSimpleModal({
      triggers: document.querySelectorAll('.linkedin-card[data-activity]'),
      modal: document.getElementById('linkedin-modal'),
      closeBtn: document.getElementById('linkedin-modal-close'),
      onOpen: (card) => {
        iframe.src = 'https://www.linkedin.com/embed/feed/update/urn:li:activity:' + card.dataset.activity;
      },
      onClose: () => { iframe.src = ''; }, // stop any playing video
    });
  }

  /* ── Sponsor logos: show the sponsor's own pitch in the shared modal ──
     Progressive enhancement, deliberately. Each tile stays a real
     <a href> to the sponsor's site, so the outbound link is still there
     for crawlers and the tile still works with JS off or broken; the
     click is only intercepted for sponsors that actually have a pitch to
     show (data-pitch). A sponsor whose pitch we haven't received yet
     simply keeps the plain link — nothing to hide, no empty dialog.

     Pitches live in data-pitch, matching how data-activity/data-edition
     already drive the other two modals. Use '||' to split a pitch into
     paragraphs; the text is written with textContent, never innerHTML,
     so an apostrophe or angle bracket in a sponsor's copy can't break
     anything. ─────────────────────────────────────────────────────── */
  function initSponsorModal() {
    const modal = document.getElementById('sponsor-modal');
    if (!modal) return;
    const logoEl = document.getElementById('sponsor-modal-logo');
    const tierEl = document.getElementById('sponsor-modal-tier');
    const nameEl = document.getElementById('sponsor-modal-name');
    const pitchEl = document.getElementById('sponsor-modal-pitch');
    const linkEl = document.getElementById('sponsor-modal-link');
    const triggers = document.querySelectorAll('.sponsor-strip a[data-pitch]');
    if (!triggers.length) return;

    triggers.forEach((trigger) => {
      // Only now that the handler exists does the tile behave as a dialog
      // trigger, so the ARIA hint is set here rather than in the markup.
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.addEventListener('click', (e) => e.preventDefault());
    });

    initSimpleModal({
      triggers,
      modal,
      closeBtn: document.getElementById('sponsor-modal-close'),
      onOpen: (trigger) => {
        const img = trigger.querySelector('img');
        const name = trigger.dataset.sponsor || (img && img.alt) || '';
        if (img) {
          logoEl.src = img.getAttribute('src');
          logoEl.alt = img.getAttribute('alt') || name;
        }
        nameEl.textContent = name;
        tierEl.textContent = trigger.dataset.tier || '';
        tierEl.hidden = !trigger.dataset.tier;
        pitchEl.textContent = '';
        trigger.dataset.pitch.split('||').forEach((para) => {
          const text = para.trim();
          if (!text) return;
          const p = document.createElement('p');
          p.textContent = text;
          pitchEl.appendChild(p);
        });
        linkEl.href = trigger.getAttribute('href');
        linkEl.setAttribute('aria-label', 'Visit ' + name + "'s website");
      },
    });
  }

  /* ── Speaker cards: biography in a dialog, like the sponsor tiles ──
     Each card is a <details>, so it works as an accordion without JS.
     Here the summary becomes the dialog trigger instead: the details
     never opens, and the dialog is filled from the card's own markup —
     the bio lives once, in the HTML. ─────────────────────────────── */
  function initSpeakerModal() {
    const modal = document.getElementById('speaker-modal');
    const grid = document.querySelector('.speaker-grid');
    if (!modal || !grid) return;
    const plateEl = document.getElementById('speaker-modal-plate');
    const logoEl = document.getElementById('speaker-modal-logo');
    const roleEl = document.getElementById('speaker-modal-role');
    const nameEl = document.getElementById('speaker-modal-name');
    const bioEl = document.getElementById('speaker-modal-bio');
    const triggers = grid.querySelectorAll('.speaker-card > summary');
    if (!triggers.length) return;

    grid.classList.add('js-speaker-modal');
    triggers.forEach((trigger) => {
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.addEventListener('click', (e) => e.preventDefault());
    });

    initSimpleModal({
      triggers,
      modal,
      closeBtn: document.getElementById('speaker-modal-close'),
      onOpen: (trigger) => {
        const card = trigger.parentElement;
        const text = (sel) => (card.querySelector(sel) || {}).textContent || '';
        nameEl.textContent = text('.speaker-card__name');
        roleEl.textContent = [text('.role'), text('.speaker-card__company')].filter(Boolean).join(' · ');
        plateEl.hidden = !card.dataset.logo;
        if (card.dataset.logo) {
          logoEl.src = card.dataset.logo;
          logoEl.alt = card.dataset.logoAlt || '';
        }
        bioEl.textContent = '';
        const bio = card.querySelector('.speaker-card__bio');
        if (bio) Array.from(bio.children).forEach((el) => bioEl.appendChild(el.cloneNode(true)));
      },
    });
  }

  /* ── Programme data — shared by the programme grid (homepage and
     /schedule/, initSchedule) and the workshop picker on /register/
     (initWorkshopPicker). One list, so a changed slot shows the same
     everywhere. ─────────────────────────────────────────────────── */
  // Rooms as named in the client's "LSTE2026 Draft Program" (second
  // draft, received 2026-09-29): three rooms, the exhibitor area and
  // the cocktail sharing Salle Pétrusse. The cocktail is no longer a
  // column of its own — it starts once the talks are over, so it is a
  // cross-track banner like the coffee breaks.
  const TRACKS = [
    { id: 'keynote', label: 'Auditorium', room: 'Salle Marie-Thérèse' },
    { id: 'workshop', label: 'Hands-on Workshops', room: 'Salle Vauban' },
    { id: 'exhibition', label: 'Exhibitor area', room: 'Salle Pétrusse' },
  ];

  // Times, slots, speakers and companies come straight from that draft;
  // the page says times may change up until the day. Slots the draft
  // marks "[Title TBC]" / "Content to come" read "to be announced"
  // rather than "TBC" (the client asked for no "TBC" on the page).
  // description supports multiple paragraphs via '||', same convention
  // as the sponsor pitch dialog (initSponsorModal above). On general
  // markers, `place` is a trailing "· where" note and `accent` gives the
  // banner the draft's filled purple (unused since 2026-09-30). `finale`
  // (the cocktail only) draws the day's last marker as a full-width
  // destination block instead: icon, time, title, room on its own line
  // and the optional `note`, at the client's request (2026-09-30).
  // Workshops also carry `partner` (the company running it, shown on
  // /register/) and `booking`: the Odoo registration link of that
  // workshop's own event (one Odoo event per workshop, 20 seats each,
  // events 25–31, created 2026-09-29). An empty `booking` makes the card
  // on /register/ say booking opens soon instead of linking anywhere.
  // Odoo resolves the event by the trailing id, so a later rename of the
  // event doesn't break these links.
  const WORKSHOP_SEATS = 20; // per workshop, as set on each Odoo event
  // Workshop seat booking, closed on 2026-10-09 until every workshop was set
  // up, reopened 2026-11-09 (Workshops 1–6 aligned with Odoo events 25–30;
  // Workshop 7 was dropped from the programme on 2026-11-10). While false,
  // no "Book a seat" badge or link appears and the cards say booking opens
  // soon; the /register/ #workshops section then needs its `hidden`
  // attribute back.
  const WORKSHOP_BOOKING_OPEN = true;
  // LSTE 2026 is over (post-event mode since 2026-12-01): the grid is an
  // archive, so no "Book a seat" badge, no Odoo link and no "booking opens
  // soon" note either. Set back to false once the 2027 programme is in.
  const PROGRAMME_IS_ARCHIVE = true;
  const bookingOf = (session) => (WORKSHOP_BOOKING_OPEN && !PROGRAMME_IS_ARCHIVE ? session.booking : '');
  const TBA = 'Details coming soon';
  const TALK = '20-minute talk followed by 10 minutes of Q&A.';
  // Programme v4 (client, 2026-11-10): opening 13:30-13:45 and closing
  // 18:20-18:30 as full-width rows (Auditorium + Workshops for the opening,
  // since the exhibitor area is one block open 13:00-18:20), Olivier Denoo
  // 13:45-14:00, 30-minute keynotes, breaks 15:30 and 17:00, workshops from
  // 13:45 (Q-Bot shortened to 15:05-15:30 so the first break is shared; Q-Guard
  // runs 10 minutes into the second, so the workshop room's starts at 17:10), cocktail
  // from 18:30. Older comments below describe earlier slot moves.
  const SESSIONS = [
    { id: 'doors-open', track: 'general', columns: ['keynote', 'workshop'], start: '13:00', end: '13:30', title: 'Doors open & registration' },

    { id: 'opening', track: 'general', columns: ['keynote', 'workshop'], accent: true, start: '13:30', end: '13:45', title: 'Opening', place: 'Avanti Sharma, Master of Ceremonies' },
    {
      id: 'keynote-denoo', track: 'keynote', start: '13:45', end: '14:00', type: 'Keynote',
      title: 'Fast & Furious – The Tester in 5 Years: AI Perspectives',
      speaker: 'Olivier Denoo, President of the Comité Français des tests logiciels (CFTL) and Vice-President of the ISTQB',
      description: [
        'This presentation explores the challenges of AI from a tester’s perspective, with Olivier’s signature touch of humor and offbeat style.',
        'What are the challenges, risks, and opportunities for reinventing ourselves in the era of augmented computing and this relentless race for speed? It raises some key questions, drawing on nearly 30 years of experience in software quality assurance.',
        'Opening keynote, 15 minutes.',
      ].join('||'),
    },
    {
      id: 'keynote-riou-du-cosquer', track: 'keynote', start: '14:00', end: '14:30', type: 'Keynote',
      title: 'AI for Business Analysts: From Requirements to Better Solutions',
      speaker: 'Eric Riou du Cosquer, ISTQB Foundation Level Working Group Chair, CFTL Treasurer, TMMi Lead Assessor (Certilog)',
      // Title and abstract from the client (2026-11-10), replacing the TMMi talk.
      description: [
        'Business Analysis plays a critical role in the success of IT projects, often starting long before software development and testing activities begin. Understanding business needs, identifying stakeholders, defining and managing requirements, and ensuring alignment with business objectives are essential activities for delivering successful solutions.',
        'But mastering Business Analysis techniques is no longer enough. Artificial Intelligence is transforming the way Business Analysts work, offering new opportunities to improve efficiency, quality, and collaboration.',
        'In this presentation, we will explore why Business Analysis matters more than ever, how AI can support Business Analysts throughout their activities, and why human expertise remains essential.',
        'Through practical examples and demonstrations, we will illustrate how AI can help identify and refine requirements, analyze business processes, detect ambiguities and inconsistencies, generate user stories and acceptance criteria, and support requirements validation.',
      ].join('||'),
    },
    // Dominique Righetto (Thales) cancelled (2026-11-20): his slot moves to 17:30
    // Replaced (client, 2026-11-21) by OpenText's second keynote; title,
    // abstract, speaker and bio from the client.
    {
      id: 'keynote-opentext-2', track: 'keynote', start: '17:30', end: '18:00', type: 'Keynote',
      title: 'Your Functional Tests Are Green. Your Users Are Still Waiting...',
      speaker: 'Jerry Saelemakers, Principal Solutions Consultant at OpenText',
      description: [
        'Functional testing has evolved from something carried out near the end of the delivery cycle into a continuous discipline embedded across development, automation and CI/CD. Yet performance testing has not always made the same transition.',
        'Drawing on decades of experience in performance engineering, we will explore what it takes to make performance engineering continuous and accessible to developers, testers and specialists alike, and how AI can accelerate that transformation by assisting with test creation, understanding complex results, identifying likely bottlenecks and guiding engineers toward the next action.',
        'From intelligent assistance to increasingly agentic workflows, let’s have a look at what the next generation of performance engineering could look like.',
      ].join('||'),
    },
    {
      id: 'octoperf-ai-performance', track: 'workshop', partner: 'OctoPerf', start: '13:45', end: '14:25', booking: 'https://q-leap.odoo.com/en_GB/event/lste-2026-workshop-1-octoperf-25/register', type: 'Workshop 1',
      title: 'AI & Performance Testing — How to Run an End-to-End Performance Testing Campaign in Natural Language with Your Favorite LLM and OctoPerf. From Scripting to Analysis.',
      speaker: 'Ouamar Nedil, Support and Performance Engineering Director at OctoPerf',
      description: [
        'Discover how OctoPerf, powered by its AI capabilities through the MCP Server, enables you to run a complete performance testing campaign in just a few minutes using nothing but natural language and the LLM of your choice.',
        'During this workshop you will learn how to create realistic test scenarios with advanced user journeys, execute performance tests, and analyse the results. From scenario creation to in-depth performance analysis, your AI agent guides you through every step in the language of your choice.',
        'What to bring: a laptop with an internet connection, to get the most out of the workshop.',
      ].join('||'),
    },
    {
      id: 'workshop-xray', track: 'workshop', partner: 'Xray', start: '14:25', end: '15:05', booking: 'https://q-leap.odoo.com/en_GB/event/lste-2026-workshop-2-xray-26/register', type: 'Workshop 2',
      title: 'AI Meets Test Management: Unlock Faster, Smarter QA with Xray',
      speaker: 'Cristiano Cunha, Solution Architect at Xray',
      description: [
        'Discover how Artificial Intelligence is transforming the QA ecosystem. In this session, we will explore the five live AI experiences available in Xray designed to accelerate test creation, optimization, and planning.',
        'Additionally, we will dive into how the Xray Model Context Protocol (MCP) amplifies these capabilities, by bringing tests as context for a faster, smarter approach to quality assurance.',
      ].join('||'),
    },
    {
      id: 'exhibitors', track: 'exhibition', start: '13:00', end: '18:20',
      title: 'Exhibitors',
      speaker: 'Xray, TestRail, OctoPerf, OpenText, Q-Leap, Q-Guard, Q-Bot, GASQ, LNDS, Agilitest',
      description: 'The exhibitor area in Salle Pétrusse is open from 13:00: meet the sponsors and see their tools and platforms between sessions.',
    },

    { id: 'coffee-break-1', track: 'general', columns: ['keynote', 'workshop'], start: '15:30', end: '16:00', title: 'Coffee break & networking', place: 'booth area' },

    {
      id: 'keynote-agilitest', track: 'keynote', start: '14:30', end: '15:00', type: 'Keynote',
      title: 'From User Stories to AI-Generated Automated Tests: Keeping Business Users in Control',
      speaker: 'Christophe Cressend, CEO and Co-founder of Agilitest',
      description: [
        'AI can generate executable automated tests from user stories without human intervention during creation. But how can teams verify that those tests reflect the intended business behavior? Agilitest presents readable functional steps that business users and testers can review, complete and approve.',
        'This keynote explores how AI generation, human recording, manual correction and AI self-healing help teams build a trusted, maintainable test repository for deterministic replay, rather than accumulate disposable AI-generated tests.',
      ].join('||'),
    },
    { id: 'keynote-bianculli', track: 'keynote', start: '15:00', end: '15:30', type: 'Keynote', title: 'Mining What Your Users Really Do for Better Software Testing', speaker: 'Domenico Bianculli & Seung Yeob Shin, University of Luxembourg · Ritabrata Banerjee, Q-Leap',
      description: [
        'Every tester, whether designing acceptance tests, automating regression suites or working with AI agents, relies on knowing how an application is actually used. On existing applications, that knowledge is often missing: specifications have drifted, and real business flows live in users’ habits. Code analysis and autonomous exploration reveal what an application can do, not what its users actually do with it. Capturing real usage closes this gap, but extracting recurring flows from captured sessions is hard: users rarely follow the same path twice, and the same task appears with many variations.',
        'This talk presents BlastWeb, an approach developed through a research partnership between the Software Verification and Validation Group at SnT, University of Luxembourg, and Q-LEAP. BlastWeb applies sequence analysis techniques to captured user sessions to automatically and efficiently discover recurring interaction patterns while accommodating variations in user behavior. We will discuss the industrial challenges that motivated this work, the concepts underlying the approach, and the results of an empirical evaluation on real-world applications.',
        'BlastWeb builds on Q-Guard, Q-LEAP’s toolset for capturing real web application usage and generating test scripts, which provided the industrial setting for this research. Beyond analysis, the discovered patterns offer an empirical, usage-based description of an application that every tester can build on, whether testing manually, automating, or working with AI.',
      ].join('||'),
    },
    { id: 'workshop-agilitest', track: 'workshop', partner: 'Agilitest', start: '16:00', end: '16:40', booking: 'https://q-leap.odoo.com/en_GB/event/lste-2026-workshop-3-agilitest-27/register', type: 'Workshop 3',
      title: 'From User Story to Automated Test: A Live Demonstration of AI Generation, Human Recording, Manual Correction and Self-Healing with Agilitest',
      speaker: 'Maxime Goanvic, Agilitest consultant & Christophe Cressend, CEO and Co-founder of Agilitest',
      description: [
        'Watch AI turn a user story into an executable automated test by interacting with a real application through Agilitest’s REPL connection. We will review the generated functional steps, extend the scenario through human recording and manual correction, and approve it for the test repository. We will then replay the test, introduce an interface change and demonstrate AI self-healing. Participants will see how to inspect the execution report and retain the correction in the maintained test.',
        'The demonstration covers four processes:',
        'AI generation: create a test from a user story without manually writing or recording its steps.',
        'Human recording: capture additional actions to extend the scenario.',
        'Manual correction: adjust functional steps and add missing assertions.',
        'AI self-healing: recover from a changed locator during execution, review the repair and apply it to the test repository.',
      ].join('||'),
    },
    { id: 'workshop-qguard', track: 'workshop', partner: 'Q-Guard by Q-Leap', start: '16:40', end: '17:10', booking: 'https://q-leap.odoo.com/en_GB/event/lste-2026-workshop-4-q-guard-by-q-leap-28/register', type: 'Workshop 4',
      title: 'Same Starting Point for Testers and AI: Q-Guard Knows How Your Application Is Really Used',
      speaker: 'Julien Desmulier, Q-Leap',
      // Title from the client (2026-10-12); abstract updated by the client 2026-11-25.
      description: [
        'In this 30-minute live demonstration, participants will discover a practical method for recovering knowledge of an existing application before testing it, and why observed usage is the missing input for all testing, whether manual, automated or AI-assisted.',
        'Every testing effort, from manual acceptance testing to AI-driven automation, starts (or should start) with the same question: what does this application do, and how is it really used? For existing applications, the answer is rarely in the documentation. Testers reverse-engineer it by hand, acceptance scenarios are written from assumptions, and AI assistants guess from code or screens, often covering paths nobody uses while missing the critical ones.',
        'We start from a web application with no usable documentation. Participants will see how Q-Guard can be used to capture real usage sessions and structure them into user flows and recurring interaction patterns. From these, it produces a redocumentation of the application: the business flows actually performed, their variants, and the screens and data involved. We also see what an interface must show for AI to understand it, and how usage statistics can contradict the experts\' assumptions.',
        'Through short live polls, participants share their own expectations, which are then compared with real measurements taken on two testers working on the same use case of the application, with and without AI. We conclude with what this same source can feed for three audiences: an acceptance tester deriving scenarios from real business flows, a test automation engineer building a regression suite on the paths that matter, and an AI assistant working from real context instead of guesses.',
      ].join('||'),
    },
    { id: 'workshop-qbot', track: 'workshop', partner: 'Q-Bot', start: '15:05', end: '15:30', booking: 'https://q-leap.odoo.com/en_GB/event/lste-2026-workshop-5-q-bot-29/register', type: 'Workshop 5',
      title: 'Breaking the 2FA Testing Barrier with Q-Bot',
      speaker: 'Sylvain Perez, CEO of Q-Leap · CTO & Product Manager, Q-BOT, with Nikola Krstic (Q-Leap) and João Português (POST Luxembourg)',
      description: [
        'Automating end-to-end tests becomes challenging when strong authentication and mobile 2FA enter the picture. In this hands-on workshop, we will demonstrate how Q-Bot can automate real interactions with a physical smartphone and integrate them into an existing test pipeline.',
        'Through a live scenario, participants will see how a test blocked by mobile authentication can become fully automated, repeatable, and CI-ready—without disabling or mocking the 2FA process.',
        'What to bring: this is a practical workshop with a live demo. Participants are encouraged to bring their laptop to follow along and take part in the exercises.',
      ].join('||'),
    },

    // Second break at 17:20 for everyone (client, 2026-11-10) so Q-Bot
    // (16:50-17:20) runs to its end; the auditorium keeps 10 minutes of slack
    // after OpenText (17:10-17:20) and the closing is 10 minutes.
    { id: 'coffee-break-2', track: 'general', columns: ['keynote'], start: '17:00', end: '17:30', title: 'Coffee break', place: 'booth area' },
    { id: 'coffee-break-2w', track: 'general', columns: ['workshop'], start: '17:10', end: '17:30', title: 'Coffee break' },

    // Speaker named by the client (2026-10-27): an independent consultant
    // speaking for OpenText. Abstract from the client (2026-10-30), title
    // changed by the client (2026-11-09); their earlier subtitle "The
    // Real-World Transition from Jira to OpenText Octane" is left out.
    {
      id: 'keynote-opentext', track: 'keynote', start: '16:30', end: '17:00', type: 'Keynote',
      title: 'Beyond Jira: Where Testing Meets Continuous Delivery',
      speaker: 'Gerd Fladrich, Fladrich Consulting, for OpenText',
      description: [
        'Many organisations manage requirements, defects and tests across disconnected tools. Jira may provide visibility into individual tickets – but it does not automatically create an integrated software delivery process.',
        'Drawing on real customer projects, Gerd Fladrich explores the transition from Jira to OpenText Octane: from analysing existing processes and mapping data to adapting workflows, roles and reporting.',
        'The keynote highlights typical challenges, practical lessons and the changes teams experience when moving from ticket-focused work to an integrated delivery platform – where development, quality and release become part of one transparent flow.',
        'No marketing theory – just honest insights from real-world transformations.',
      ].join('||'),
    },
    // Program change (client, 2026-10-12): OpenText at 16:30, LNDS moved to
    // 17:30 and Eric Riou du Cosquer to the closing 18:00 slot.
    // Program change (client, 2026-11-10): round table dropped, its extra
    // 10 minutes go to the opening (Avanti 13:30-13:40, Olivier Denoo 30 min
    // from 13:40), Eric Riou du Cosquer takes the University of Luxembourg
    // slot, which moves to the round table's place after the break, Thales
    // and Agilitest swap. 30-minute slots from there, so the breaks move to
    // 15:10 and 17:10 and the day still ends at 18:30. Workshop 7 dropped.
    {
      id: 'keynote-lnds', track: 'keynote', start: '16:00', end: '16:30', type: 'Keynote',
      title: 'I Told the AI to Write My Tests. It Did. Now What?',
      speaker: 'Emiliana Pali & Alessandro Merola, LNDS',
      // Title and abstract from the client (2026-10-28).
      description: [
        'Writing end-to-end tests with Playwright is a common task for developers working on UI development. With the help of AI, Playwright has become even more powerful, enabling developers to generate and run tests automatically with less manual effort.',
        'In this presentation, we will explore:',
        'Playwright before AI: how developers traditionally wrote and executed end-to-end tests.',
        'MCP and AI integration: what an MCP server is and how it connects Playwright with AI.',
        'Live demo: a demonstration of this new approach to testing in action.',
        'Pros and cons: the benefits, limitations, and challenges of AI-powered testing.',
        'To make the presentation engaging and fun, we will use a realistic scenario featuring two developers working on a new UI feature, showing how they can use AI and Playwright to test it.',
      ].join('||'),
    },
    {
      // TestRail replaces the Sembi slot (sponsor email, 2026-11-09): same Odoo event (30), renamed;
      // the old …-sembi-30 address redirects here.
      id: 'workshop-testrail', track: 'workshop', partner: 'TestRail', start: '17:30', end: '18:10', booking: 'https://q-leap.odoo.com/en_GB/event/lste-2026-workshop-6-testrail-30/register', type: 'Workshop 6',
      title: 'Test Management in the Age of AI: From Basics to MCP',
      speaker: 'Patricia Mateus, TestRail',
      description: [
        'A practical walkthrough of the testing lifecycle in TestRail, from test planning and execution to reporting. We\'ll also explore how AI capabilities and MCP fit into modern QA workflows and support everyday testing activities.',
        'Format: walkthrough session. Nothing is required from the participants.',
      ].join('||'),
    },

    { id: 'closing', track: 'general', accent: true, start: '18:20', end: '18:30', title: 'Closing', place: 'Atreyam (Leo) Sharma, Workshop4Me' },
    { id: 'cocktail', track: 'general', start: '18:30', end: '21:00', openEnded: true, finale: true, title: 'Cocktail & Networking', place: 'Salle Pétrusse', note: 'Wrap up the day with drinks, conversations and networking.' },
  ];

  /* ── Programme: data-driven grid ───────────────────────────────────
     Lives in the homepage's #programme section since 2026-09-29
     (/schedule/ now redirects there, like /speakers/ → #speakers).
     Everything (desktop grid, mobile list, track filters, "Now" line,
     detail modal) is built from SESSIONS below. Until that array is
     populated, #schedule-empty stays the only thing shown — see
     index.html and src/css/pages/schedule.css for the two states this
     toggles. `track: 'general'` is a non-column value for day-wide
     events (doors open, coffee breaks, closing, cocktail) that don't
     belong to one room — it spans every track column instead of one,
     isn't a filter target, and isn't a modal trigger. ─────────────── */
  function initSchedule() {
    const emptyEl = document.getElementById('schedule-empty'); // optional: the homepage has none
    const appEl = document.getElementById('schedule-app');
    if (!appEl) return;
    // /schedule/ is the hidden LSTE 2027 page (2026-12-07): its grid is
    // tagged data-edition="2027" and stays on the "coming soon" state until
    // the 2027 sessions exist. SESSIONS below is the 2026 programme, now
    // shown on /previous-editions/edition-2026/#programme.
    const gridTag = document.getElementById('schedule-grid');
    if (gridTag && gridTag.dataset.edition === '2027') return;

    const EVENT_DATE = '2026-11-26'; // yyyy-mm-dd, for the "Now" line only
    const DAY_START = '13:00';
    // The day runs to 21:00, but after 18:30 there is only the cocktail:
    // the grid stops at 19:15 and the cocktail block reads "From 18:30"
    // instead of drawing two and a half empty hours in every column. The
    // extra quarter hour past 19:00 gives the finale block room to breathe.
    const GRID_END = '19:15';
    const SLOT_MIN = 5; // grid resolution, in minutes


    if (!SESSIONS.length) return; // keep showing the "coming soon" empty state

    const toolbar = document.getElementById('schedule-toolbar');
    const gridEl = document.getElementById('schedule-grid');
    const mobileEl = document.getElementById('schedule-mobile');
    const nowBtn = document.getElementById('schedule-now-btn');

    if (emptyEl) emptyEl.hidden = true;
    appEl.hidden = false;
    if (toolbar) toolbar.hidden = false;

    function toMinutes(hm) {
      const [h, m] = hm.split(':').map(Number);
      return h * 60 + m;
    }
    function formatRange(start, end) {
      return end ? start + '–' + end : start;
    }
    function sessionTime(session) {
      return session.openEnded ? 'From ' + session.start : formatRange(session.start, session.end);
    }
    function markerTitle(session) {
      return session.place ? session.title + ' · ' + session.place : session.title;
    }
    function el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    }
    // Content of the cocktail's "final destination" block, shared by the
    // desktop grid and the mobile list.
    function fillFinale(card, session) {
      card.classList.add('schedule-finale');
      const icon = el('span', 'schedule-finale__icon');
      icon.setAttribute('aria-hidden', 'true');
      icon.appendChild(el('i', 'fa-solid fa-users'));
      card.appendChild(icon);
      const body = el('span', 'schedule-finale__body');
      body.appendChild(el('span', 'schedule-finale__time', sessionTime(session)));
      body.appendChild(el('span', 'schedule-finale__title', session.title));
      if (session.place) body.appendChild(el('span', 'schedule-finale__place', session.place));
      if (session.note) body.appendChild(el('span', 'schedule-finale__note', session.note));
      card.appendChild(body);
    }

    const dayStartMin = toMinutes(DAY_START);
    const gridEndMin = toMinutes(GRID_END);
    const totalRows = Math.round((gridEndMin - dayStartMin) / SLOT_MIN);

    /* ── Desktop grid ──────────────────────────────────────────────── */
    function buildGrid() {
      gridEl.innerHTML = '';
      gridEl.style.gridTemplateColumns = '84px repeat(' + TRACKS.length + ', 1fr)';
      gridEl.style.gridTemplateRows = 'auto repeat(' + totalRows + ', var(--slot-h))';

      gridEl.appendChild(el('div', 'schedule-grid__head-cell schedule-grid__head-cell--corner'));

      TRACKS.forEach((track, i) => {
        const head = el('div', 'schedule-grid__head-cell');
        head.style.gridColumn = String(i + 2);
        head.appendChild(el('span', 'badge badge--' + track.id, track.label));
        if (track.room) head.appendChild(el('span', 'schedule-grid__room', track.room));
        gridEl.appendChild(head);
      });

      // Half-hour labels, plus a quarter-hour one where a session starts
      // there (Olivier Denoo at 13:45 since 2026-11-10).
      const quarterStarts = new Set(SESSIONS.map((s) => toMinutes(s.start)).filter((m) => m % 30 === 15));
      const marks = [];
      for (let m = dayStartMin; m < gridEndMin; m += 30) {
        marks.push(m);
        if (quarterStarts.has(m + 15)) marks.push(m + 15);
      }
      marks.forEach((m, i) => {
        const next = i + 1 < marks.length ? marks[i + 1] : gridEndMin;
        const isHour = m % 60 === 0;
        const label = el('div', 'schedule-grid__time' + (isHour ? ' schedule-grid__time--hour' : ''), minutesToHm(m));
        const row = 2 + Math.round((m - dayStartMin) / SLOT_MIN);
        label.style.gridRow = row + ' / span ' + Math.round((next - m) / SLOT_MIN);
        gridEl.appendChild(label);
      });

      SESSIONS.forEach((session) => {
        const isGeneral = session.track === 'general';
        const trackIndex = isGeneral ? -1 : TRACKS.findIndex((t) => t.id === session.track);
        if (!isGeneral && trackIndex === -1) return;
        const start = toMinutes(session.start);
        const end = Math.min(session.end ? toMinutes(session.end) : start + 30, gridEndMin);
        const rowStart = 2 + Math.round((start - dayStartMin) / SLOT_MIN);
        const rowEnd = 2 + Math.round((end - dayStartMin) / SLOT_MIN);

        const card = document.createElement(isGeneral ? 'div' : 'button');
        if (!isGeneral) card.type = 'button';
        card.className = isGeneral ? 'schedule-marker' : 'session-card session-card--' + session.track;
        if (isGeneral && session.accent) card.classList.add('schedule-marker--accent');
        if (isGeneral && end - start <= 5) card.classList.add('schedule-marker--tiny');
        // Up to 10 minutes (the opening and the closing since 2026-11-10): one line,
        // title and speaker side by side; two stacked lines don't fit.
        if (!isGeneral && end - start <= 10) card.classList.add('session-card--tiny');
        // Up to 15 minutes (Olivier Denoo 13:45-14:00): tighter spacing, speaker cut to 2 lines.
        else if (!isGeneral && end - start <= 15) card.classList.add('session-card--short');
        else if (!isGeneral && end - start <= 30) card.classList.add('session-card--mid');
        card.style.gridRow = rowStart + ' / ' + rowEnd;
        if (isGeneral && session.finale) {
          card.style.gridColumn = '2 / span ' + TRACKS.length;
          fillFinale(card, session);
        } else if (isGeneral && session.columns) {
          const cols = session.columns.map((id) => TRACKS.findIndex((t) => t.id === id) + 2).sort((x, y) => x - y);
          card.style.gridColumn = cols[0] + ' / ' + (cols[cols.length - 1] + 1);
          card.appendChild(el('span', 'schedule-marker__time', sessionTime(session)));
          card.appendChild(el('span', 'schedule-marker__title', markerTitle(session)));
        } else if (isGeneral) {
          card.style.gridColumn = '2 / span ' + TRACKS.length;
          card.appendChild(el('span', 'schedule-marker__time', sessionTime(session)));
          card.appendChild(el('span', 'schedule-marker__title', markerTitle(session)));
        } else {
          card.dataset.sessionId = session.id;
          card.dataset.track = session.track;
          card.style.gridColumn = String(trackIndex + 2);
          card.setAttribute('aria-haspopup', 'dialog');
          const time = el('span', 'session-card__time', formatRange(session.start, session.end));
          if (bookingOf(session)) time.appendChild(el('span', 'session-card__book', 'Book a seat'));
          card.appendChild(time);
          card.appendChild(el('span', 'session-card__title', session.title));
          if (session.speaker) card.appendChild(el('span', 'session-card__speaker', session.speaker));
        }
        gridEl.appendChild(card);
      });
    }

    function minutesToHm(m) {
      const h = Math.floor(m / 60);
      const mm = m % 60;
      return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    }

    /* ── Mobile list — grouped by start time, not a squeezed grid ────── */
    function buildMobile() {
      mobileEl.innerHTML = '';
      const sorted = SESSIONS.slice().sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
      const groups = [];
      sorted.forEach((session) => {
        const last = groups[groups.length - 1];
        if (last && last.start === session.start) last.items.push(session);
        else groups.push({ start: session.start, items: [session] });
      });

      groups.forEach((group) => {
        const groupEl = el('div', 'schedule-mobile__group');
        const realSessions = group.items.filter((s) => s.track !== 'general').length;
        const timeLabel = realSessions > 1
          ? group.start + ' — ' + realSessions + ' sessions in parallel'
          : group.start;
        groupEl.appendChild(el('p', 'schedule-mobile__group-time', timeLabel));

        const list = el('div', 'schedule-mobile__list');
        group.items.forEach((session) => {
          const isGeneral = session.track === 'general';
          const track = TRACKS.find((t) => t.id === session.track);
          const card = document.createElement(isGeneral ? 'div' : 'button');
          if (isGeneral && session.finale) {
            fillFinale(card, session);
          } else if (isGeneral) {
            card.className = 'schedule-mobile-marker';
            if (session.accent) card.classList.add('schedule-mobile-marker--accent');
            card.appendChild(el('span', 'schedule-mobile-marker__meta', sessionTime(session)));
            card.appendChild(el('span', 'schedule-mobile-marker__title', markerTitle(session)));
          } else {
            card.type = 'button';
            card.className = 'schedule-mobile-card schedule-mobile-card--' + session.track;
            card.dataset.sessionId = session.id;
            card.dataset.track = session.track;
            card.setAttribute('aria-haspopup', 'dialog');
            const meta = el('span', 'schedule-mobile-card__meta', formatRange(session.start, session.end) + (track ? ' · ' + track.label : ''));
            if (bookingOf(session)) meta.appendChild(el('span', 'session-card__book', 'Book a seat'));
            card.appendChild(meta);
            card.appendChild(el('span', 'schedule-mobile-card__title', session.title));
            if (session.speaker) card.appendChild(el('span', 'schedule-mobile-card__speaker', session.speaker));
          }
          list.appendChild(card);
        });
        groupEl.appendChild(list);
        mobileEl.appendChild(groupEl);
      });
    }

    /* ── Track filters (All / Auditorium / Workshops / Exhibitor area) ──
       Cross-track markers have no data-track, so they're untouched by
       any filter — a coffee break matters no matter which track you
       picked. */
    function initFilters() {
      const buttons = document.querySelectorAll('.schedule-filter');
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
          const filter = btn.dataset.filter;
          appEl.querySelectorAll('[data-track]').forEach((card) => {
            card.classList.toggle('is-dimmed', filter !== 'all' && card.dataset.track !== filter);
          });
        });
      });
    }

    /* ── "Now" line — only during the event itself ────────────────────── */
    function updateNowLine() {
      const existing = gridEl.querySelector('.schedule-now-line');
      if (existing) existing.remove();

      const now = new Date();
      const todayStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
      const minutes = now.getHours() * 60 + now.getMinutes();
      if (todayStr !== EVENT_DATE || minutes < dayStartMin || minutes >= gridEndMin) {
        if (nowBtn) nowBtn.hidden = true;
        return;
      }

      const row = 2 + Math.round((minutes - dayStartMin) / SLOT_MIN);
      const line = el('div', 'schedule-now-line');
      line.style.gridRow = String(row);
      gridEl.appendChild(line);
      if (nowBtn) nowBtn.hidden = false;
    }

    /* ── Session detail modal ─────────────────────────────────────────── */
    function initModal() {
      const byId = new Map(SESSIONS.map((s) => [s.id, s]));
      initSimpleModal({
        triggers: appEl.querySelectorAll('.session-card, .schedule-mobile-card'),
        modal: document.getElementById('session-modal'),
        closeBtn: document.getElementById('session-modal-close'),
        onOpen: (trigger) => {
          const session = byId.get(trigger.dataset.sessionId);
          if (!session) return;
          const track = TRACKS.find((t) => t.id === session.track);
          const trackEl = document.getElementById('session-modal-track');
          trackEl.textContent = [track && track.label, session.type].filter(Boolean).join(' · ');
          trackEl.className = 'badge badge--' + session.track;
          document.getElementById('session-modal-time').textContent = [formatRange(session.start, session.end), track && track.room].filter(Boolean).join(' · ');
          document.getElementById('session-modal-title').textContent = session.title;
          document.getElementById('session-modal-speaker').textContent = session.speaker || '';
          const descEl = document.getElementById('session-modal-desc');
          descEl.textContent = '';
          (session.description || '').split('||').forEach((para) => {
            const text = para.trim();
            if (!text) return;
            // **…** marks a bold run (e.g. the round table's three tensions).
            const p = el('p');
            text.split('**').forEach((part, i) => {
              if (part) p.appendChild(i % 2 ? el('strong', null, part) : document.createTextNode(part));
            });
            descEl.appendChild(p);
          });
          // Workshops: book the seat right from the programme.
          const ctaEl = document.getElementById('session-modal-cta');
          if (ctaEl) {
            ctaEl.hidden = session.track !== 'workshop' || PROGRAMME_IS_ARCHIVE;
            ctaEl.textContent = '';
            if (session.track === 'workshop') {
              if (bookingOf(session)) {
                const a = el('a', 'btn btn--primary', 'Reserve my seat ');
                a.href = bookingOf(session);
                a.target = '_blank';
                a.rel = 'noopener';
                a.appendChild(el('i', 'fa-solid fa-arrow-up-right-from-square'));
                ctaEl.appendChild(a);
                ctaEl.appendChild(el('span', 'session-modal__cta-note', 'Free · ' + WORKSHOP_SEATS + ' seats · needs your LSTE ticket'));
              } else {
                ctaEl.appendChild(el('span', 'session-modal__cta-note', 'Seat booking opens soon'));
              }
            }
          }
        },
      });
    }

    buildGrid();
    buildMobile();
    initFilters();
    initModal();
    updateNowLine();
    window.setInterval(updateNowLine, 60000);
    if (nowBtn) {
      nowBtn.addEventListener('click', () => {
        const line = gridEl.querySelector('.schedule-now-line');
        if (line) line.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }

  /* ── Workshop picker (/register/, step 2) ──────────────────────────
     A compact agenda list, one row per workshop in running order: time,
     title + company, and a small "Reserve" button to that workshop's own
     Odoo event — or "Opens soon" when it has no `booking` link yet (no
     dead link). Same data as the programme grid. ─────────────────── */
  function initWorkshopPicker() {
    const list = document.getElementById('workshop-list');
    if (!list) return;
    const el = (tag, className, text) => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    };
    const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
    // An accordion, one workshop per <details> (functional navigation, not
    // a FAQ; client request 2026-09-30). Collapsed: title, speaker, time
    // and duration. Open: a short description (the first paragraph plus
    // any "What to bring" line), the seat count and a secondary "Reserve
    // your seat" button. All closed by default; opening one closes the
    // others (the shared `name` does it natively where supported, the
    // toggle listener everywhere else).
    const wrap = el('div', 'workshop-acc');
    SESSIONS.filter((s) => s.track === 'workshop').forEach((w) => {
      const item = el('details', 'workshop-acc__item');
      item.name = 'lste-workshops';
      const summary = el('summary', 'workshop-acc__summary');
      const head = el('span', 'workshop-acc__head');
      head.appendChild(el('span', 'workshop-acc__label', w.type + (w.partner ? ' · ' + w.partner : '')));
      head.appendChild(el('span', 'workshop-acc__title', w.title));
      const who = w.speaker || w.partner;
      if (who) head.appendChild(el('span', 'workshop-acc__speaker', who));
      summary.appendChild(head);
      summary.appendChild(el('span', 'workshop-acc__time', w.start + '–' + w.end + ' · ' + (toMin(w.end) - toMin(w.start)) + ' min'));
      item.appendChild(summary);

      const panel = el('div', 'workshop-acc__panel');
      const paras = (w.description || '').split('||').filter(Boolean);
      const shown = paras.slice(0, 1).concat(paras.slice(1).filter((p) => /^What to bring/i.test(p)));
      if (shown.length) shown.forEach((p) => panel.appendChild(el('p', 'workshop-acc__desc', p)));
      else panel.appendChild(el('p', 'workshop-acc__desc', 'Details coming soon.'));
      const foot = el('div', 'workshop-acc__foot');
      if (bookingOf(w)) {
        foot.appendChild(el('span', 'workshop-acc__seats', WORKSHOP_SEATS + ' seats'));
        const a = el('a', 'btn btn--outline btn--sm', 'Reserve your seat ');
        a.href = bookingOf(w);
        a.target = '_blank';
        a.rel = 'noopener';
        a.setAttribute('aria-label', 'Reserve your seat: ' + w.type + ', ' + w.title + ' (opens in a new tab)');
        const icon = el('i', 'fa-solid fa-arrow-right');
        icon.setAttribute('aria-hidden', 'true');
        a.appendChild(icon);
        foot.appendChild(a);
      } else {
        foot.appendChild(el('span', 'workshop-acc__seats', 'Booking opens soon'));
      }
      panel.appendChild(foot);
      item.appendChild(panel);
      item.addEventListener('toggle', () => {
        if (!item.open) return;
        wrap.querySelectorAll('details[open]').forEach((d) => { if (d !== item) d.open = false; });
      });
      wrap.appendChild(item);
    });
    list.textContent = '';
    list.appendChild(wrap);
  }

  /* ── Google Maps embeds: click-to-activate ─────────────────────────
     The map iframe loads right away (native loading="lazy" defers the
     actual fetch until it's scrolled near), fully visible behind
     a light overlay, with pointer-events disabled — so scrolling
     past it never gets captured by the map's own scroll/zoom handling.
     Clicking the overlay removes it and hands control to the map. ──── */
  function initMapEmbeds() {
    document.querySelectorAll('.js-map-embed').forEach((el) => {
      const btn = el.querySelector('.map-embed__activate');
      const iframe = el.querySelector('iframe');
      if (!btn || !iframe) return;
      btn.addEventListener('click', () => {
        if (iframe.dataset.src && !iframe.getAttribute('src')) iframe.src = iframe.dataset.src;
        btn.remove();
        iframe.style.pointerEvents = 'auto';
      }, { once: true });
    });
  }

  /* ── Ambient background videos: only fetch/play once scrolled into
     view (these are muted highlight loops, not essential content — no
     reason to spend bandwidth/battery on them before they're seen), and
     never autoplay at all for prefers-reduced-motion. Poster image covers
     both the pre-load and reduced-motion cases. ─────────────────────── */
  function initAmbientVideo() {
    const videos = document.querySelectorAll('.js-ambient-video');
    if (!videos.length) return;
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    if (!('IntersectionObserver' in window)) {
      videos.forEach((v) => { v.muted = true; v.preload = 'auto'; v.play().catch(() => {}); });
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (entry.isIntersecting) {
          if (!video.src && video.dataset.src) video.src = video.dataset.src;
          video.muted = true;
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    }, { threshold: 0.35 });
    videos.forEach((v) => observer.observe(v));
  }

  /* ── News & Press category filters ─────────────────────────────────
     Cards carry data-category (scripts/build-news.mjs). The filter bar
     ships hidden so a no-JS visitor simply sees every card. The chosen
     filter is mirrored in the URL hash (/news/#community) so a filtered
     view can be linked to. */
  function initNewsFilters() {
    const bar = document.querySelector('.news-filters');
    if (!bar) return;
    const buttons = bar.querySelectorAll('[data-news-filter]');
    const cards = document.querySelectorAll('.news-grid .news-card');
    const status = document.getElementById('news-filter-status');
    const extras = document.querySelectorAll('[data-news-show]');

    function apply(filter) {
      let shown = 0;
      buttons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.newsFilter === filter)));
      cards.forEach((card) => {
        const match = filter === 'all' || card.dataset.category === filter;
        card.hidden = !match;
        if (match) shown += 1;
      });
      extras.forEach((el) => { el.hidden = !el.dataset.newsShow.split(' ').includes(filter); });
      if (status) status.textContent = `${shown} ${shown === 1 ? 'item' : 'items'} shown`;
    }

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.newsFilter;
        apply(filter);
        history.replaceState(null, '', filter === 'all' ? location.pathname : `#${filter}`);
      });
    });

    bar.hidden = false;
    const fromHash = location.hash.slice(1);
    apply([...buttons].some((btn) => btn.dataset.newsFilter === fromHash) ? fromHash : 'all');
  }

  /* ── Analytics consent: Google Analytics 4 (property "lste.lu" in the
     qleapdigital@gmail.com account, LSTE) is only loaded after the visitor
     accepts, as the CNPD requires for analytics cookies. Accept and Decline
     carry the same weight. The choice lives in localStorage; any
     .js-cookie-settings control (footer, privacy policy) reopens the banner.
     Declining after an earlier accept switches tracking off and clears the
     _ga cookies. ──────────────────────────────────────────────────── */
  const GA_MEASUREMENT_ID = 'G-YY4YS2S8F8';
  const CONSENT_KEY = 'lste-analytics-consent';

  function readConsent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
  }
  function saveConsent(value) {
    try { localStorage.setItem(CONSENT_KEY, value); } catch (e) { /* private mode: ask again next visit */ }
  }

  function loadAnalytics() {
    window['ga-disable-' + GA_MEASUREMENT_ID] = false;
    if (window.gtag) {
      window.gtag('consent', 'update', { analytics_storage: 'granted' });
      return;
    }
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    window.gtag('js', new Date());
    window.gtag('config', GA_MEASUREMENT_ID);
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_MEASUREMENT_ID;
    document.head.appendChild(script);
  }

  function stopAnalytics() {
    window['ga-disable-' + GA_MEASUREMENT_ID] = true;
    if (window.gtag) window.gtag('consent', 'update', { analytics_storage: 'denied' });
    const host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').map((c) => c.split('=')[0].trim())
      .filter((name) => name === '_ga' || name.indexOf('_ga_') === 0)
      .forEach((name) => {
        [host, '.' + host, ''].forEach((domain) => {
          document.cookie = name + '=; Max-Age=0; path=/' + (domain ? '; domain=' + domain : '');
        });
      });
  }

  function initConsent() {
    let banner = null;

    function close() {
      if (!banner) return;
      banner.remove();
      banner = null;
    }

    function choose(value) {
      saveConsent(value);
      if (value === 'granted') loadAnalytics(); else stopAnalytics();
      close();
    }

    function open() {
      if (banner) { banner.querySelector('button').focus(); return; }
      banner = document.createElement('section');
      banner.className = 'cookie-banner';
      banner.setAttribute('role', 'region');
      banner.setAttribute('aria-label', 'Cookie consent');
      banner.innerHTML =
        '<p class="cookie-banner__title">Cookies on lste.lu</p>' +
        '<p class="cookie-banner__text">With your consent, we use Google Analytics to count visits and see which pages are useful. ' +
        'It stays switched off unless you accept, and you can change your choice at any time from "Cookie settings" at the bottom of every page. ' +
        '<a href="/privacy-policy/#cookies">Privacy policy</a></p>' +
        '<div class="cookie-banner__actions">' +
        '<button type="button" class="btn btn--outline btn--sm" data-consent="denied">Decline</button>' +
        '<button type="button" class="btn btn--outline btn--sm" data-consent="granted">Accept</button>' +
        '</div>';
      banner.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-consent]');
        if (btn) choose(btn.dataset.consent);
      });
      document.body.appendChild(banner);
    }

    const stored = readConsent();
    if (stored === 'granted') loadAnalytics();
    else if (stored !== 'denied') open();

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('.js-cookie-settings');
      if (!trigger) return;
      e.preventDefault();
      open();
      banner.querySelector('button').focus();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initConsent();
    initHeader();
    initAnnouncement();
    initMobileMenu();
    initNavDropdown();
    initSamePageAnchors();
    initCounters();
    initReveal();
    initBackToTop();
    initSmoothScroll();
    initTabs();
    initGallery();
    initAutoScrollCarousels();
    initForms();
    initFooterYear();
    initAwardsCountdown();
    initAwardModal();
    initEmptyEditionModal();
    initLinkedInModal();
    initSponsorModal();
    initSpeakerModal();
    initSchedule();
    initNewsFilters();
    initWorkshopPicker();
    initMapEmbeds();
    initAmbientVideo();
  });
})();
