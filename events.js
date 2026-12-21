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
        var sx = null;
        lb.addEventListener("touchstart", function (ev) { sx = ev.touches[0].clientX; }, { passive: true });
        lb.addEventListener("touchend", function (ev) {
            if (sx === null) return;
            var dx = ev.changedTouches[0].clientX - sx;
            sx = null;
            if (Math.abs(dx) > 50 && lbUrls.length > 1) lbStep(dx < 0 ? 1 : -1);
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

    /* ---------- video ---------- */
    // YouTube / Vimeo (la click) sau fișier de pe site (cu sunet, controale)
    function parseVideo(u) {
        if (typeof u !== 'string') return null;
        if (/^evenimente\/[\w\-\/.]+\.(mp4|webm|mov|m4v)$/i.test(u) && u.indexOf('..') < 0) return { type: 'file', src: u };
        var url;
        try { url = new URL(u); } catch (e) { return null; }
        if (!/^https?:$/.test(url.protocol)) return null;
        var h = url.hostname.replace(/^www\./, '').replace(/^m\./, '');
        var id = null;
        if (h === 'youtu.be') id = url.pathname.slice(1, 12);
        else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
            id = url.searchParams.get('v');
            var m = url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/);
            if (!id && m) id = m[1];
        }
        if (id && /^[\w-]{11}$/.test(id)) return { type: 'youtube', id: id };
        if (h === 'vimeo.com') {
            var vm = url.pathname.match(/^\/(\d+)/);
            if (vm) return { type: 'vimeo', id: vm[1] };
        }
        return null;
    }

    function videoNode(v, title, resets) {
        var wrap = el('div', 'event-video');
        if (v.type === 'file') {
            var vid = el('video');
            vid.controls = true;
            vid.preload = 'metadata';
            vid.setAttribute('playsinline', '');
            vid.src = v.src;
            wrap.appendChild(vid);
            resets.push(function () { vid.pause(); });
            return wrap;
        }
        var name = v.type === 'youtube' ? 'YouTube' : 'Vimeo';
        function facade() {
            wrap.textContent = '';
            var b = el('button', 'event-video-play');
            b.type = 'button';
            b.setAttribute('aria-label', 'Video: ' + title);
            b.appendChild(el('i', 'fa-solid fa-play'));
            var cap = el('span', 'event-video-cap');
            cap.appendChild(el('span', 'text-ro', 'Pornește videoul · se încarcă de la ' + name));
            cap.appendChild(el('span', 'text-en', 'Play video · loads from ' + name));
            b.appendChild(cap);
            b.addEventListener('click', function () {
                wrap.textContent = '';
                var f = el('iframe');
                f.src = v.type === 'youtube'
                    ? 'https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0'
                    : 'https://player.vimeo.com/video/' + v.id + '?autoplay=1&dnt=1';
                f.title = title;
                f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
                f.allowFullscreen = true;
                f.referrerPolicy = 'strict-origin-when-cross-origin';
                wrap.appendChild(f);
            });
            wrap.appendChild(b);
        }
        facade();
        resets.push(facade);   // la închiderea cardului oprim videoul
        return wrap;
    }

    /* ---------- card ---------- */
    var uid = 0;
    function card(ev) {
        var id = 'ev-more-' + (++uid);
        var resets = [];
        var d = parseDate(ev.date);
        var art = el('article', 'event reveal vizibil');

        var main = safeImg(ev.image);
        var more = (Array.isArray(ev.photos) ? ev.photos : []).map(safeImg).filter(Boolean);
        var all = (main ? [main] : []).concat(more);

        /* --- partea vizibilă: data, numele, locația --- */
        var head = el('button', 'event-head');
        head.type = 'button';
        head.setAttribute('aria-expanded', 'false');
        head.setAttribute('aria-controls', id);

        var date = el('div', 'event-date');
        date.appendChild(el('strong', null, String(d.getDate())));
        date.appendChild(bi('span', 'event-month', fmt(d, 'ro-RO', { month: 'short' }), fmt(d, 'en-GB', { month: 'short' })));
        date.appendChild(el('small', null, String(d.getFullYear())));
        head.appendChild(date);

        var txt = el('div', 'event-text');
        txt.appendChild(bi('h3', 'event-title', ev.title_ro, ev.title_en));
        if (ev.location) {
            var place = el('p', 'event-place');
            place.appendChild(el('i', 'fa-solid fa-location-dot'));
            place.appendChild(el('span', null, ev.location));
            txt.appendChild(place);
        }
        head.appendChild(txt);

        var chev = el('i', 'fa-solid fa-chevron-down event-chev');
        chev.setAttribute('aria-hidden', 'true');
        head.appendChild(chev);
        art.appendChild(head);

        /* --- detaliile, la click --- */
        var moreEl = el('div', 'event-more');
        moreEl.id = id;
        moreEl.setAttribute('inert', '');
        var inner = el('div', 'event-more-inner');

        var layout = el('div', 'event-layout');

        /* poza de publicitate, în stânga */
        if (main) {
            var cover = el('button', 'event-cover');
            cover.type = 'button';
            cover.setAttribute('aria-label', ev.title_ro + ' — poze');
            var img = el('img');
            img.src = main;
            img.alt = ev.title_ro;
            img.loading = 'lazy';
            cover.appendChild(img);
            cover.addEventListener('click', function () { openLightbox(all, 0, cover); });
            layout.appendChild(cover);
            layout.classList.add('has-cover');
        }

        /* informațiile, în dreapta: Data / Locație / Participanți / Descriere */
        var info = el('dl', 'event-info');
        function row(labelRo, labelEn, valueNode) {
            info.appendChild(bi('dt', null, labelRo, labelEn));
            var dd = el('dd');
            dd.appendChild(valueNode);
            info.appendChild(dd);
        }
        var when = el('span');
        when.appendChild(bi('span', null,
            fmt(d, 'ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
            fmt(d, 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })));
        if (ev.time) when.appendChild(document.createTextNode(' · ' + ev.time));
        row('Data:', 'Date:', when);
        if (ev.location) row('Locație:', 'Location:', document.createTextNode(ev.location));
        if (ev.participants) {
            var names = String(ev.participants).split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
            row('Participanți:', 'Participants:', document.createTextNode(names.join(' · ')));
        }
        if (ev.description_ro) row('Descriere:', 'Description:', bi('span', 'event-desc', ev.description_ro, ev.description_en));

        var url = safeUrl(ev.link);
        if (url) {
            var a = el('a', 'btn btn-ghost event-link');
            a.href = url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.appendChild(el('span', 'text-ro', 'Detalii'));
            a.appendChild(el('span', 'text-en', 'Details'));
            var linkRow = el('div', 'event-link-row');
            linkRow.appendChild(a);
            info.appendChild(linkRow);
        }
        layout.appendChild(info);
        inner.appendChild(layout);

        /* galeria, sub zona de mai sus */
        if (more.length) {
            var gal = el('div', 'event-gallery');
            gal.appendChild(bi('h4', 'event-gallery-title', 'Galerie', 'Gallery'));
            var mini = el('div', 'event-mini');
            more.forEach(function (src, i) {
                var b = el('button');
                b.type = 'button';
                b.setAttribute('aria-label', ev.title_ro + ' — poza ' + (i + 1));
                var im = el('img');
                im.src = src;
                im.alt = '';
                im.loading = 'lazy';
                b.appendChild(im);
                b.addEventListener('click', function () { openLightbox(all, (main ? 1 : 0) + i, b); });
                mini.appendChild(b);
            });
            gal.appendChild(mini);
            inner.appendChild(gal);
        }

        /* video */
        var vids = (Array.isArray(ev.videos) ? ev.videos : []).map(parseVideo).filter(Boolean);
        if (vids.length) {
            var vbox = el('div', 'event-videos');
            vbox.appendChild(bi('h4', 'event-gallery-title', 'Video', 'Video'));
            var vgrid = el('div', 'event-video-grid');
            vids.forEach(function (v) { vgrid.appendChild(videoNode(v, ev.title_ro, resets)); });
            vbox.appendChild(vgrid);
            inner.appendChild(vbox);
        }
        moreEl.appendChild(inner);
        art.appendChild(moreEl);

        head.addEventListener('click', function () {
            var open = !art.classList.contains('open');
            art.classList.toggle('open', open);
            head.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (open) moreEl.removeAttribute('inert'); else { moreEl.setAttribute('inert', ''); resets.forEach(function (f) { f(); }); }
        });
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
