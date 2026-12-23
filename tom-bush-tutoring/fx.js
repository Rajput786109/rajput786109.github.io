/* Raaz web samples — motion kit (fx.js). Vanilla, no dependencies. Transform/opacity only. */
(function () {
  window.__fx = 1;
  var d = document, w = window, root = d.documentElement;
  var reduce = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = w.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $$ = function (s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); };

  /* Tiny spring: critically-damped-ish, interruptible (keeps velocity when retargeted). */
  function spring(apply, k, c) {
    k = k || 170; c = c || 18;
    var s = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, raf: 0 };
    function tick() {
      var dt = 1 / 60;
      s.vx += ((s.tx - s.x) * k - s.vx * c) * dt; s.vy += ((s.ty - s.y) * k - s.vy * c) * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      apply(s.x, s.y);
      if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.vx) + Math.abs(s.vy) > 0.01) s.raf = requestAnimationFrame(tick);
      else { s.x = s.tx; s.y = s.ty; apply(s.x, s.y); s.raf = 0; }
    }
    return function (tx, ty) { s.tx = tx; s.ty = ty; if (!s.raf) s.raf = requestAnimationFrame(tick); };
  }

  /* 1. Scroll reveals with non-uniform stagger (gaps shrink as the group goes on). */
  var STEP = [0, 70, 125, 170, 205, 235, 260, 280, 295, 305];
  $$('[data-stagger]').forEach(function (g) {
    $$('[data-rv]', g).forEach(function (el, i) { el.style.setProperty('--d', (STEP[Math.min(i, STEP.length - 1)] + (+g.getAttribute('data-stagger') || 0)) + 'ms'); });
  });
  var counters = $$('[data-count]');
  if ('IntersectionObserver' in w) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target; el.classList.add('fx-on'); io.unobserve(el);
        if (el.hasAttribute('data-rv')) setTimeout(function () { el.classList.add('fx-settled'); }, 1000 + (parseInt(el.style.getPropertyValue('--d')) || 0));
        if (e.target.hasAttribute('data-count')) count(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    $$('[data-rv]').concat(counters).forEach(function (el) { io.observe(el); });
  } else { $$('[data-rv]').forEach(function (el) { el.classList.add('fx-on'); }); }
  root.classList.add('fx-js');

  /* 2. Count-up for facts that exist on the page (value lives in the HTML; JS only animates to it). */
  function count(el) {
    var txt = el.getAttribute('data-count'), m = txt.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/);
    if (!m || reduce) return;
    var end = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length, comma = m[2].indexOf(',') > -1;
    var t0 = performance.now(), dur = 1300;
    (function f(t) {
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4), v = (end * e).toFixed(dec);
      if (comma) v = Number(v).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      el.textContent = m[1] + v + m[3];
      if (p < 1) requestAnimationFrame(f); else el.textContent = txt;
    })(t0);
  }

  /* 3. Hero parallax: the photo drifts at 25% of scroll speed while the hero is on screen. */
  var par = d.querySelector('.fx-par');
  if (par && !reduce) {
    var hero = par.closest('section') || par.parentNode, ticking = false;
    var upd = function () {
      ticking = false;
      var r = hero.getBoundingClientRect();
      if (r.bottom < 0 || r.top > w.innerHeight) return;
      par.style.transform = 'translate3d(0,' + (Math.max(0, -r.top) * 0.25).toFixed(1) + 'px,0)';
    };
    w.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
  }

  /* 4. Magnetic CTAs (fine pointers): the button leans toward the cursor on a spring, then springs home. */
  if (fine && !reduce) {
    $$('.fx-mag').forEach(function (b) {
      var go = spring(function (x, y) { b.style.translate = x.toFixed(2) + 'px ' + y.toFixed(2) + 'px'; }, 220, 20);
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        go((e.clientX - r.left - r.width / 2) * 0.22, (e.clientY - r.top - r.height / 2) * 0.32);
      });
      b.addEventListener('pointerleave', function () { go(0, 0); });
    });

    /* 5. Gentle 3D tilt on cards, max ~5deg, sprung. */
    $$('.fx-tilt').forEach(function (c) {
      var go = spring(function (x, y) { c.style.transform = 'perspective(900px) rotateX(' + (-y).toFixed(2) + 'deg) rotateY(' + x.toFixed(2) + 'deg) translateY(' + (-Math.min(4, Math.abs(x) + Math.abs(y)) * 0.6).toFixed(2) + 'px)'; }, 160, 16);
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect();
        go(((e.clientX - r.left) / r.width - 0.5) * 9, ((e.clientY - r.top) / r.height - 0.5) * 7);
      });
      c.addEventListener('pointerleave', function () { go(0, 0); });
    });
  }

  /* 6. Before/after slider: pointer capture, keyboard arrows, rubber-band at the edges. */
  $$('.fx-ba').forEach(function (ba) {
    var dragging = false, pid = null, pos = 50;
    function set(p) {
      pos = p;
      var shown = Math.max(0, Math.min(100, p));
      ba.style.setProperty('--p', shown + '%');
      ba.querySelector('.fx-handle').style.transform = 'translate3d(' + (ba.clientWidth * shown / 100).toFixed(1) + 'px,0,0)';
      ba.setAttribute('aria-valuenow', Math.round(shown));
    }
    function fromEvent(e) { var r = ba.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; }
    ba.addEventListener('pointerdown', function (e) {
      if (pid !== null) return; // ignore a second finger
      dragging = true; pid = e.pointerId; ba.setPointerCapture(pid); ba.classList.add('fx-drag'); set(fromEvent(e));
    });
    ba.addEventListener('pointermove', function (e) { if (dragging && e.pointerId === pid) set(fromEvent(e)); });
    var end = function (e) { if (e.pointerId !== pid) return; dragging = false; pid = null; ba.classList.remove('fx-drag'); };
    ba.addEventListener('pointerup', end); ba.addEventListener('pointercancel', end);
    ba.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); set(Math.max(0, Math.min(100, pos + (e.key === 'ArrowLeft' ? -5 : 5)))); }
    });
    w.addEventListener('resize', function () { set(pos); });
    set(50);
    /* One-time "peek" when it first scrolls into view, so people know it moves. */
    if (!reduce && 'IntersectionObserver' in w) {
      var o = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return; o.disconnect();
        var t0 = performance.now();
        (function f(t) {
          if (dragging) return;
          var p = Math.min(1, (t - t0) / 1400);
          set(50 + Math.sin(p * Math.PI * 2) * 14 * (1 - p));
          if (p < 1) requestAnimationFrame(f); else set(50);
        })(t0);
      }, { threshold: 0.6 });
      o.observe(ba);
    }
  });

  /* 7. Review carousel dots (mobile scroll-snap). */
  $$('.fx-car').forEach(function (car) {
    var items = Array.prototype.slice.call(car.children), dots = car.parentNode.querySelector('.fx-dots');
    if (dots) dots.innerHTML = items.map(function () { return '<i></i>'; }).join('');
    var dl = dots ? Array.prototype.slice.call(dots.children) : [], t = 0;
    function mark() {
      t = 0; var c = car.scrollLeft + car.clientWidth / 2, best = 0, bd = 1e9;
      items.forEach(function (it, i) { var m = Math.abs(it.offsetLeft + it.offsetWidth / 2 - c); if (m < bd) { bd = m; best = i; } });
      items.forEach(function (it, i) { it.classList.toggle('on', i === best); });
      dl.forEach(function (x, i) { x.classList.toggle('on', i === best); });
    }
    car.addEventListener('scroll', function () { if (!t) t = requestAnimationFrame(mark); }, { passive: true });
    mark();
  });

  /* 8. Mobile action bar slides up once the hero is out of view. */
  var bar = d.querySelector('.mbar'), heroEl = d.querySelector('.hero');
  if (bar && heroEl && 'IntersectionObserver' in w) {
    new IntersectionObserver(function (es) { bar.classList.toggle('fx-show', !es[0].isIntersecting); }, { rootMargin: '-35% 0px 0px 0px' }).observe(heroEl);
  } else if (bar) bar.classList.add('fx-show');

  /* 9. Quote form: busy state, then a drawn checkmark and a small confetti burst. */
  $$('form.fx-form').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = f.querySelector('button[type=submit]');
      btn.style.position = 'relative';
      btn.classList.add('fx-btn-busy');
      btn.innerHTML = '<span class="fx-lbl">' + btn.innerHTML + '</span><span class="fx-spin" aria-hidden="true"></span>';
      setTimeout(function () {
        f.classList.add('fx-sent');
        var done = f.querySelector('.fx-done'); if (done) done.focus && done.focus();
        if (reduce) return;
        var box = d.createElement('div'); box.className = 'fx-confetti'; (done || f).appendChild(box);
        var cs = getComputedStyle(f), cols = [cs.getPropertyValue('--fx-a') || '#f2a33a', '#ffd166', '#38bdf8', '#f472b6', '#34d399'];
        for (var i = 0; i < 18; i++) {
          var p = d.createElement('i'), a = (i / 18) * Math.PI * 2 + Math.random() * 0.4, r = 70 + Math.random() * 70;
          p.style.background = cols[i % cols.length].trim(); box.appendChild(p);
          p.animate([
            { transform: 'translate3d(0,0,0) rotate(0deg) scale(.6)', opacity: 1 },
            { transform: 'translate3d(' + (Math.cos(a) * r).toFixed(0) + 'px,' + (Math.sin(a) * r - 30).toFixed(0) + 'px,0) rotate(' + (Math.random() * 360).toFixed(0) + 'deg) scale(1)', opacity: 1, offset: 0.6 },
            { transform: 'translate3d(' + (Math.cos(a) * r * 1.1).toFixed(0) + 'px,' + (Math.sin(a) * r + 60).toFixed(0) + 'px,0) rotate(' + (Math.random() * 540).toFixed(0) + 'deg) scale(.9)', opacity: 0 }
          ], { duration: 1100 + Math.random() * 400, delay: 380, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'both' });
        }
        setTimeout(function () { box.remove(); }, 2200);
      }, 650);
    });
  });

  /* 10. Easter egg: tap the logo five times quickly. */
  var brand = d.querySelector('.fx-brand');
  if (brand) {
    var taps = 0, tt = 0, toast;
    brand.addEventListener('click', function () {
      taps++; clearTimeout(tt); tt = setTimeout(function () { taps = 0; }, 900);
      if (taps < 5) return;
      taps = 0;
      if (!toast) { toast = d.createElement('div'); toast.className = 'fx-toast'; toast.setAttribute('role', 'status'); d.body.appendChild(toast); }
      toast.textContent = brand.getAttribute('data-egg') || 'You found the secret. Hand-built by Raaz ✦';
      requestAnimationFrame(function () { toast.classList.add('on'); });
      clearTimeout(toast._t); toast._t = setTimeout(function () { toast.classList.remove('on'); }, 2600);
      var logo = brand.querySelector('.fx-logo');
      if (logo && !reduce) logo.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-14deg) scale(1.1)' }, { transform: 'rotate(360deg) scale(1)' }], { duration: 800, easing: 'cubic-bezier(.23,1,.32,1)' });
    });
  }
})();
