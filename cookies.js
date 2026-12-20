/* =========================================================
   Doboș Cezar — consimțământ cookie-uri
   - alegerea se salvează în cookie-ul dc_cookies (12 luni)
   - Google Analytics se încarcă DOAR după „Accept"
   ========================================================= */
(function () {
    var GA_ID = 'G-NQQTQ8V6YH';
    var NAME = 'dc_cookies';

    function citeste() {
        var m = document.cookie.match(new RegExp('(?:^|;\\s*)' + NAME + '=([^;]*)'));
        return m ? m[1] : null;
    }

    function salveaza(valoare) {
        var secure = location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = NAME + '=' + valoare + '; Max-Age=31536000; Path=/; SameSite=Lax' + secure;
    }

    function stergeAnalytics() {
        var domenii = [location.hostname, '.' + location.hostname.replace(/^www\./, '')];
        document.cookie.split(';').forEach(function (c) {
            var nume = c.split('=')[0].trim();
            if (nume === '_ga' || nume.indexOf('_ga_') === 0 || nume === '_gid') {
                document.cookie = nume + '=; Max-Age=0; Path=/';
                domenii.forEach(function (d) { document.cookie = nume + '=; Max-Age=0; Path=/; Domain=' + d; });
            }
        });
    }

    function incarcaAnalytics() {
        if (window.__dcGa) return;
        window.__dcGa = true;
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
        document.head.appendChild(s);
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', GA_ID);
    }

    var cutie = null;

    function construieste() {
        cutie = document.createElement('div');
        cutie.id = 'dc-cookies';
        cutie.setAttribute('role', 'dialog');
        cutie.setAttribute('aria-modal', 'false');
        cutie.setAttribute('aria-labelledby', 'dc-cookies-title');
        cutie.hidden = true;
        cutie.innerHTML =
            '<div class="dc-cookies-box">' +
            '<div class="dc-cookies-head"><span class="dc-cookies-ico" aria-hidden="true">🍪</span>' +
            '<div>' +
            '<h2 id="dc-cookies-title"><span class="text-ro">Cookie-uri pe acest site</span><span class="text-en">Cookies on this site</span></h2>' +
            '<p><span class="text-ro">Folosim cookie-uri <strong>strict necesare</strong> (reținerea alegerii tale și a limbii) și, <strong>doar cu acordul tău</strong>, cookie-uri de analiză Google Analytics, ca să înțelegem câți vizitatori are site-ul. Nu folosim cookie-uri de publicitate.</span>' +
            '<span class="text-en">We use <strong>strictly necessary</strong> cookies (remembering your choice and language) and, <strong>only with your consent</strong>, Google Analytics cookies to understand how many people visit the site. We do not use advertising cookies.</span></p>' +
            '</div></div>' +
            '<details><summary><span class="text-ro">Ce cookie-uri sunt</span><span class="text-en">Which cookies</span></summary><ul>' +
            '<li><strong>dc_cookies</strong> — <span class="text-ro">reține alegerea de aici · 12 luni</span><span class="text-en">stores your choice · 12 months</span></li>' +
            '<li><em><span class="text-ro">Stocare locală</span><span class="text-en">Local storage</span></em> — <span class="text-ro">limba aleasă (RO/EN), doar în browserul tău</span><span class="text-en">chosen language (RO/EN), only in your browser</span></li>' +
            '<li><strong>_ga, _ga_*</strong> — <span class="text-ro">Google Analytics (statistici anonimizate), doar dacă accepți · până la 2 ani</span><span class="text-en">Google Analytics (anonymised statistics), only if you accept · up to 2 years</span></li>' +
            '</ul></details>' +
            '<div class="dc-cookies-actions">' +
            '<a href="privacy.html#cookies" class="dc-cookies-link"><span class="text-ro">Politica de cookie-uri</span><span class="text-en">Cookie policy</span></a>' +
            '<button type="button" class="btn btn-ghost" data-dc-cookies="necessary"><span class="text-ro">Doar cele necesare</span><span class="text-en">Necessary only</span></button>' +
            '<button type="button" class="btn btn-primary" data-dc-cookies="accept"><span class="text-ro">Accept</span><span class="text-en">Accept</span></button>' +
            '</div></div>';
        document.body.appendChild(cutie);

        cutie.addEventListener('click', function (e) {
            var b = e.target.closest('[data-dc-cookies]');
            if (!b) return;
            var alegere = b.getAttribute('data-dc-cookies');
            salveaza(alegere);
            if (alegere === 'accept') incarcaAnalytics();
            else stergeAnalytics();
            ascunde();
        });
    }

    function arata() {
        if (!cutie) construieste();
        cutie.hidden = false;
        document.body.classList.add('dc-cookies-open');
    }

    function ascunde() {
        if (cutie) cutie.hidden = true;
        document.body.classList.remove('dc-cookies-open');
    }

    window.dcCookies = { open: arata };

    function init() {
        var alegere = citeste();
        if (alegere === 'accept') incarcaAnalytics();
        else if (!alegere) arata();

        document.querySelectorAll('[data-dc-cookies-open]').forEach(function (el) {
            el.addEventListener('click', function (e) { e.preventDefault(); arata(); });
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
