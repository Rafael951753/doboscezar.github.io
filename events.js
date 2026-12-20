/* =========================================================
   Doboș Cezar — lista publică de evenimente (citește events.json)
   ========================================================= */
(function () {
    var upcomingEl = document.getElementById('events-upcoming');
    var pastEl = document.getElementById('events-past');
    var pastWrap = document.getElementById('events-past-wrap');
    var emptyEl = document.getElementById('events-empty');
    var errorEl = document.getElementById('events-error');
    if (!upcomingEl) return;

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    // Text bilingv: două <span> pe care CSS-ul site-ului le comută după limbă
    function bi(tag, cls, ro, en) {
        var wrap = el(tag, cls);
        wrap.appendChild(el('span', 'text-ro', ro));
        wrap.appendChild(el('span', 'text-en', en || ro));
        return wrap;
    }

    function parseDate(s) {
        var p = String(s).split('-');
        return new Date(+p[0], +p[1] - 1, +p[2]);
    }
    function fmt(d, loc, opts) { return d.toLocaleDateString(loc, opts); }
    function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : null; }
    // Poze acceptate doar din folderul evenimente/ al site-ului
    function safeImg(p) { return typeof p === 'string' && /^evenimente\/[\w\-\/.]+$/.test(p) && p.indexOf('..') < 0 ? p : null; }

    /* ---------- lightbox ---------- */
    var lb = null, lbImg, lbCount, lbUrls = [], lbIdx = 0, lbLast = null;
    function lbShow() {
        lbImg.src = lbUrls[lbIdx];
        lbCount.textContent = lbUrls.length > 1 ? (lbIdx + 1) + ' / ' + lbUrls.length : '';
        lb.classList.toggle('single', lbUrls.length < 2);
    }
    function lbStep(n) { lbIdx = (lbIdx + n + lbUrls.length) % lbUrls.length; lbShow(); }
    function lbClose() {
        lb.hidden = true;
        document.body.classList.remove('lb-open');
        if (lbLast) lbLast.focus();
    }
    function lbBuild() {
        lb = el('div', 'lb');
        lb.hidden = true;
        lb.setAttribute('role', 'dialog');
        lb.setAttribute('aria-modal', 'true');
        lb.setAttribute('aria-label', 'Galerie');
        function btn(cls, label, icon) {
            var b = el('button', 'lb-btn ' + cls);
            b.type = 'button';
            b.setAttribute('aria-label', label);
            b.appendChild(el('i', 'fa-solid ' + icon));
            return b;
        }
        var close = btn('lb-close', 'Închide', 'fa-xmark');
        var prev = btn('lb-prev', 'Anterior', 'fa-chevron-left');
        var next = btn('lb-next', 'Următor', 'fa-chevron-right');
        lbImg = el('img', 'lb-img');
        lbImg.alt = '';
        lbCount = el('div', 'lb-count');
        [close, prev, next, lbImg, lbCount].forEach(function (n) { lb.appendChild(n); });
        close.addEventListener('click', lbClose);
        prev.addEventListener('click', function () { lbStep(-1); });
        next.addEventListener('click', function () { lbStep(1); });
        lb.addEventListener('click', function (e) { if (e.target === lb) lbClose(); });
        document.addEventListener('keydown', function (e) {
            if (lb.hidden) return;
            if (e.key === 'Escape') lbClose();
            else if (e.key === 'ArrowLeft' && lbUrls.length > 1) lbStep(-1);
            else if (e.key === 'ArrowRight' && lbUrls.length > 1) lbStep(1);
        });
        document.body.appendChild(lb);
    }
    function openLightbox(urls, start, opener) {
        if (!lb) lbBuild();
        lbUrls = urls; lbIdx = start || 0; lbLast = opener;
        lb.hidden = false;
        document.body.classList.add('lb-open');
        lbShow();
        lb.querySelector('.lb-close').focus();
    }

    /* ---------- card ---------- */
    function card(ev) {
        var d = parseDate(ev.date);
        var art = el('article', 'event reveal vizibil');

        var date = el('div', 'event-date');
        date.appendChild(el('strong', null, String(d.getDate())));
        date.appendChild(bi('span', 'event-month', fmt(d, 'ro-RO', { month: 'short' }), fmt(d, 'en-GB', { month: 'short' })));
        date.appendChild(el('small', null, String(d.getFullYear())));
        art.appendChild(date);

        var body = el('div', 'event-body');
        body.appendChild(bi('h3', null, ev.title_ro, ev.title_en));

        var meta = el('p', 'event-meta');
        meta.appendChild(bi('span', null,
            fmt(d, 'ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
            fmt(d, 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })));
        if (ev.time) meta.appendChild(el('span', null, '· ' + ev.time));
        if (ev.location) meta.appendChild(el('span', null, '· ' + ev.location));
        body.appendChild(meta);

        if (ev.description_ro) body.appendChild(bi('p', 'event-desc', ev.description_ro, ev.description_en));

        var url = safeUrl(ev.link);
        if (url) {
            var a = el('a', 'btn btn-ghost event-link');
            a.href = url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.appendChild(el('span', 'text-ro', 'Detalii'));
            a.appendChild(el('span', 'text-en', 'Details'));
            body.appendChild(a);
        }
        art.appendChild(body);

        var main = safeImg(ev.image);
        var more = (Array.isArray(ev.photos) ? ev.photos : []).map(safeImg).filter(Boolean);
        var all = (main ? [main] : []).concat(more);
        if (all.length) {
            var thumb = el('button', 'event-thumb');
            thumb.type = 'button';
            thumb.setAttribute('aria-label', ev.title_ro + ' — poze');
            var img = el('img');
            img.src = all[0];
            img.alt = ev.title_ro;
            img.loading = 'lazy';
            thumb.appendChild(img);
            if (all.length > 1) {
                var badge = el('span', 'event-count');
                badge.appendChild(el('i', 'fa-regular fa-images'));
                badge.appendChild(document.createTextNode(' ' + all.length));
                thumb.appendChild(badge);
            }
            thumb.addEventListener('click', function () { openLightbox(all, 0, thumb); });
            art.appendChild(thumb);
            art.classList.add('has-thumb');
        }
        return art;
    }

    function render(events) {
        var now = new Date();
        var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        var valid = events.filter(function (e) { return e && e.date && e.title_ro; });
        var upcoming = valid.filter(function (e) { return parseDate(e.date) >= today; })
            .sort(function (a, b) { return parseDate(a.date) - parseDate(b.date) || String(a.time || '').localeCompare(String(b.time || '')); });
        var past = valid.filter(function (e) { return parseDate(e.date) < today; })
            .sort(function (a, b) { return parseDate(b.date) - parseDate(a.date); });

        upcoming.forEach(function (e) { upcomingEl.appendChild(card(e)); });
        past.forEach(function (e) { pastEl.appendChild(card(e)); });
        emptyEl.hidden = upcoming.length > 0;
        pastWrap.hidden = past.length === 0;
    }

    fetch('events.json?_=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (data) { render(Array.isArray(data.events) ? data.events : []); })
        .catch(function () { errorEl.hidden = false; });
})();
