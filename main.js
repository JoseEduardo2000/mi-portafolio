/* main.js – Portafolio Jose Eduardo
   - Smooth scroll con offset del header sticky
   - Scrollspy para activar links del navbar
   - Lazy-load de imágenes
   - Modal de galería (con teclado, focus-trap y scroll-lock)
*/

(() => {
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('DOMContentLoaded', () => {
    setupLazyImages();
    setupSmoothAnchors();
    setupScrollSpy();
    setupGalleryModal();
  });

  /* ------------------ Lazy load ------------------ */
  function setupLazyImages() {
    $$('img').forEach(img => {
      if (!img.hasAttribute('loading')) img.setAttribute('loading', 'lazy');
      if (!img.hasAttribute('decoding')) img.setAttribute('decoding', 'async');
    });
  }

  /* ---------------- Smooth scroll ---------------- */
  function setupSmoothAnchors() {
    const header = $('header');
    const headerOffset = () => (header ? header.offsetHeight : 0);

    $$('a[href^="#"]').forEach(a => {
      a.addEventListener('click', (e) => {
        const hash = a.getAttribute('href');
        const target = $(hash);
        if (!target) return;

        e.preventDefault();

        const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset() - 8);
        if (prefersReducedMotion) window.scrollTo(0, y);
        else window.scrollTo({ top: y, behavior: 'smooth' });

        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        setTimeout(() => target.removeAttribute('tabindex'), 800);
      });
    });
  }

  /* ----------------- Scroll Spy ------------------ */
  function setupScrollSpy() {
    const navLinks = $$('.nav-links a');
    const sections = navLinks
      .map(link => ({ id: link.getAttribute('href'), link }))
      .filter(item => item.id && item.id.startsWith('#'))
      .map(item => {
        const el = $(item.id);
        return el ? { ...item, el } : null;
      })
      .filter(Boolean);

    if (!sections.length) return;

    const onScroll = throttle(() => {
      const header = $('header');
      const offset = (header ? header.offsetHeight : 0) + 16;
      const scrollPos = window.scrollY + offset;

      let current = sections[0];
      for (const s of sections) if (scrollPos >= s.el.offsetTop) current = s;

      navLinks.forEach(a => {
        const active = a === current.link;
        a.classList.toggle('active', active);
        if (active) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
    }, 100);

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        const visible = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const id = `#${visible.target.id}`;
        const target = sections.find(s => s.id === id);
        if (!target) return;

        navLinks.forEach(a => {
          const active = a === target.link;
          a.classList.toggle('active', active);
          if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
        });
      }, { rootMargin: '-50% 0px -45% 0px', threshold: [0.1, 0.25, 0.5] });

      sections.forEach(s => io.observe(s.el));
    } else {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      onScroll();
    }
  }

  /* ---------------- Modal Galería ---------------- */
  function setupGalleryModal() {
    const modal = $('#galleryModal');
    const imgEl = $('#modalImage');
    const captionEl = $('#modalCaption');
    const counterEl = $('#modalCounter');
    const titleEl = $('#modalTitle');
    const btnPrev = $('.modal__nav.prev');
    const btnNext = $('.modal__nav.next');

    let gallery = [];
    let index = 0;
    let lastFocused = null;

    // Eventos abrir
    $$('.js-gallery').forEach(btn => {
      btn.addEventListener('click', () => {
        const imagesAttr = btn.getAttribute('data-images') || '';
        const title = btn.getAttribute('data-title') || 'Galería';
        const paths = imagesAttr.split('|').map(s => s.trim()).filter(Boolean);
        if (!paths.length) return;

        gallery = paths;
        index = 0;
        lastFocused = document.activeElement;

        openModal(title);
        renderImage();

        // Preload básico de las siguientes
        preloadNeighbors();
      });
    });

    // Eventos navegación
    btnPrev.addEventListener('click', () => { prev(); });
    btnNext.addEventListener('click', () => { next(); });

    // Cerrar por backdrop o botón
    modal.addEventListener('click', (e) => {
      const close = e.target.closest('[data-close]');
      if (close) closeModal();
    });

    // Teclado
    document.addEventListener('keydown', (e) => {
      if (modal.hasAttribute('hidden')) return;
      if (e.key === 'Escape') closeModal();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    });

    // Focus trap simple
    modal.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusables = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', modal)
        .filter(el => !el.hasAttribute('disabled') && !el.getAttribute('aria-hidden'));
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    });

    function openModal(title) {
      titleEl.textContent = title;
      modal.removeAttribute('hidden');
      document.documentElement.style.overflow = 'hidden';
      $('.modal__close').focus();
    }

    function closeModal() {
      modal.setAttribute('hidden', '');
      document.documentElement.style.overflow = '';
      imgEl.removeAttribute('src');
      if (lastFocused) lastFocused.focus();
    }

    function renderImage() {
      const src = gallery[index];
      imgEl.src = src;
      captionEl.textContent = src.split('/').pop();
      counterEl.textContent = `${index + 1} / ${gallery.length}`;
    }

    function next() {
      index = (index + 1) % gallery.length;
      renderImage();
      preloadNeighbors();
    }

    function prev() {
      index = (index - 1 + gallery.length) % gallery.length;
      renderImage();
      preloadNeighbors();
    }

    function preloadNeighbors() {
      const nextIdx = (index + 1) % gallery.length;
      const prevIdx = (index - 1 + gallery.length) % gallery.length;
      [gallery[nextIdx], gallery[prevIdx]].forEach(src => {
        const img = new Image();
        img.src = src;
      });
    }
  }

  /* ------------------- Utils --------------------- */
  function throttle(fn, wait = 100) {
    let last = 0, timer = null;
    return function throttled(...args) {
      const now = Date.now();
      if (now - last >= wait) {
        last = now; fn.apply(this, args);
      } else if (!timer) {
        timer = setTimeout(() => {
          last = Date.now(); timer = null; fn.apply(this, args);
        }, wait - (now - last));
      }
    };
  }
})();
