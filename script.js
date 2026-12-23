/* =========================================================
   Doboș Cezar — site script
   ========================================================= */

var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 1. Limbă (RO / EN) ---------- */
function setLimba(limba) {
    var body = document.body;
    body.classList.remove('limba-ro', 'limba-en');
    body.classList.add(limba === 'en' ? 'limba-en' : 'limba-ro');
    document.documentElement.lang = limba === 'en' ? 'en' : 'ro';
    try { localStorage.setItem('limbaPreferata', limba); } catch (e) {}
    actualizeazaSteaguriActive(limba);
}

function actualizeazaSteaguriActive(limba) {
    document.querySelectorAll('.steag').forEach(function (btn) {
        var activ = btn.getAttribute('data-lang') === limba;
        btn.classList.toggle('steag-activ', activ);
        btn.setAttribute('aria-pressed', activ ? 'true' : 'false');
    });
}

/* ---------- 2. Meniu mobil ---------- */
function toggleMobileMenu(force) {
    var open = typeof force === 'boolean' ? force : !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    var burger = document.querySelector('.burger');
    if (burger) burger.setAttribute('aria-expanded', open ? 'true' : 'false');
}

/* ---------- 3. Text dinamic (clasică / acustică / electrică) ---------- */
function startTextDinamic() {
    var liste = {
        'text-dinamic': ['clasică', 'acustică', 'electrică'],
        'text-dinamic-en': ['classical', 'acoustic', 'rock']
    };
    var index = 0;
    setInterval(function () {
        index = (index + 1) % 3;
        Object.keys(liste).forEach(function (id) {
            var el = document.getElementById(id);
            if (!el) return;
            var vechi = el.querySelector('span');
            var nou = document.createElement('span');
            nou.textContent = liste[id][index];
            if (reduceMotion || !vechi) { el.innerHTML = ''; el.appendChild(nou); return; }
            vechi.classList.add('out');
            setTimeout(function () { el.innerHTML = ''; nou.className = 'in'; el.appendChild(nou); }, 380);
        });
    }, 2200);
}

/* ---------- 4. Titlu animat pe litere ---------- */
function splitLetters() {
    document.querySelectorAll('.split').forEach(function (el) {
        var text = el.textContent, i = 0;
        el.setAttribute('aria-label', text);
        el.innerHTML = '';
        Array.from(text).forEach(function (c) {
            var s = document.createElement('span');
            s.className = 'ch';
            s.setAttribute('aria-hidden', 'true');
            s.style.setProperty('--i', el.dataset.offset ? +el.dataset.offset + i : i);
            s.textContent = c === ' ' ? ' ' : c;
            el.appendChild(s);
            i++;
        });
    });
}

/* ---------- 5. Corzi de chitară interactive ---------- */
function initStrings() {
    document.querySelectorAll('.string').forEach(function (s) {
        function pluck() {
            s.classList.remove('pluck');
            void s.offsetWidth;
            s.classList.add('pluck');
        }
        s.addEventListener('mouseenter', pluck);
        s.addEventListener('touchstart', pluck, { passive: true });
    });
}

/* ---------- 6. Animații la scroll ---------- */
function initReveal() {
    // cu GSAP, elementele .reveal simple sunt animate in anim.js
    var gs = document.documentElement.classList.contains('gsap');
    var items = document.querySelectorAll((gs ? '' : '.reveal, ') + '.reveal-img, .year-group, [data-count]');
    if (!('IntersectionObserver' in window)) {
        items.forEach(function (el) { el.classList.add('vizibil'); });
        return;
    }
    var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('vizibil');
            if (entry.target.hasAttribute('data-count')) countUp(entry.target);
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { observer.observe(el); });
}

function countUp(el) {
    var target = +el.getAttribute('data-count');
    if (reduceMotion) { el.textContent = target; return; }
    var start = null, dur = 1600;
    function step(t) {
        if (!start) start = t;
        var p = Math.min((t - start) / dur, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}

/* ---------- 7. Scroll: nav, progres, parallax, timeline ---------- */
function initScroll() {
    var nav = document.querySelector('.nav');
    var progress = document.querySelector('.progress');
    var parallax = document.querySelectorAll('[data-parallax]');
    var timeline = document.querySelector('.timeline');
    var ticking = false;

    function update() {
        var y = window.scrollY, h = window.innerHeight;
        var max = document.documentElement.scrollHeight - h;
        if (nav) nav.classList.toggle('scrolled', y > 30);
        if (progress) progress.style.setProperty('--p', max > 0 ? y / max : 0);
        if (!reduceMotion) {
            parallax.forEach(function (el) {
                var r = el.parentElement.getBoundingClientRect();
                if (r.bottom < 0 || r.top > h) return;
                var speed = parseFloat(el.getAttribute('data-parallax')) || 0.1;
                var center = r.top + r.height / 2 - h / 2;
                el.style.transform = 'translate3d(0,' + (-center * speed).toFixed(1) + 'px,0)';
            });
        }
        if (timeline) {
            var tr = timeline.getBoundingClientRect();
            var p = (h * 0.6 - tr.top) / tr.height;
            timeline.style.setProperty('--progress', Math.max(0, Math.min(1, p)));
        }
        ticking = false;
    }
    window.addEventListener('scroll', function () {
        if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
}

/* ---------- 8. Lumină care urmărește cursorul pe carduri ---------- */
function initCardGlow() {
    document.querySelectorAll('.card').forEach(function (card) {
        card.addEventListener('pointermove', function (e) {
            var r = card.getBoundingClientRect();
            card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
            card.style.setProperty('--my', (e.clientY - r.top) + 'px');
        });
    });
}

/* ---------- 9. Galerie: lightbox (modal) ---------- */
function initGalerie() {
    var modal = document.getElementById('modal-poza');
    if (!modal) return;
    var imgMare = document.getElementById('img-mare');
    var textDescriere = document.getElementById('text-descriere');
    var items = Array.from(document.querySelectorAll('.g-item'));
    var current = 0, lastFocus = null;

    function visible() { return items.filter(function (i) { return !i.classList.contains('hide'); }); }

    function show(idx) {
        var list = visible();
        if (!list.length) return;
        current = (idx + list.length) % list.length;
        var img = list[current].querySelector('img');
        imgMare.classList.remove('ready');
        imgMare.onload = function () { imgMare.classList.add('ready'); };
        imgMare.src = img.src;
        imgMare.alt = img.alt;
        if (imgMare.complete) imgMare.classList.add('ready');
        textDescriere.textContent = (current + 1) + ' / ' + list.length;
    }
    function open(item) {
        lastFocus = document.activeElement;
        show(visible().indexOf(item));
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        modal.querySelector('.inchide').focus();
    }
    function close() {
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        if (lastFocus) lastFocus.focus();
    }

    items.forEach(function (item) { item.addEventListener('click', function () { open(item); }); });
    modal.querySelector('.inchide').addEventListener('click', close);
    modal.querySelector('.modal-prev').addEventListener('click', function (e) { e.stopPropagation(); show(current - 1); });
    modal.querySelector('.modal-next').addEventListener('click', function (e) { e.stopPropagation(); show(current + 1); });
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });

    document.addEventListener('keydown', function (e) {
        if (!modal.classList.contains('open')) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft') show(current - 1);
        if (e.key === 'ArrowRight') show(current + 1);
    });

    var sx = null;
    modal.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    modal.addEventListener('touchend', function (e) {
        if (sx === null) return;
        var dx = e.changedTouches[0].clientX - sx;
        if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
        sx = null;
    });

    /* filtre pe pagina Galerie */
    document.querySelectorAll('.tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.tab').forEach(function (t) { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
            tab.classList.add('active');
            tab.setAttribute('aria-selected', 'true');
            var f = tab.getAttribute('data-filter');
            items.forEach(function (item) {
                var show = f === 'all' || item.getAttribute('data-cat') === f;
                item.classList.toggle('hide', !show);
            });
        });
    });
}

/* ---------- 10. Pornire ---------- */
document.addEventListener('DOMContentLoaded', function () {
    var limba = 'ro';
    try { limba = localStorage.getItem('limbaPreferata') || 'ro'; } catch (e) {}
    setLimba(limba);

    document.querySelectorAll('.steag').forEach(function (b) {
        b.addEventListener('click', function () { setLimba(b.getAttribute('data-lang')); });
    });
    var burger = document.querySelector('.burger');
    if (burger) burger.addEventListener('click', function () { toggleMobileMenu(); });
    document.querySelectorAll('.mobile-menu a').forEach(function (a) {
        a.addEventListener('click', function () { toggleMobileMenu(false); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggleMobileMenu(false); });

    var an = document.getElementById('an');
    if (an) an.textContent = new Date().getFullYear();

    splitLetters();
    startTextDinamic();
    initStrings();
    initReveal();
    initScroll();
    initCardGlow();
    initGalerie();
});
