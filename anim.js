/* Animații discrete cu GSAP. Dacă GSAP nu se încarcă sau utilizatorul
   preferă mișcare redusă, rămân animațiile CSS. */
(function () {
    if (!window.gsap || !window.ScrollTrigger) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.registerPlugin(ScrollTrigger);
    document.documentElement.classList.add('gsap');

    // după DOMContentLoaded din script.js, care sparge titlul în litere
    document.addEventListener('DOMContentLoaded', function () {
        /* intrarea de sus: o singură cronologie */
        var intro = gsap.timeline({ defaults: { duration: 1.1, ease: 'power3.out' } });
        intro.fromTo('.split .ch',
            { y: 0, yPercent: 110 },
            { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.045 }, 0.25);

        // fiecare .fade-up intră la momentul dat de --d din HTML
        gsap.utils.toArray('.fade-up:not(.scroll-cue)').forEach(function (el) {
            var d = parseFloat(el.style.getPropertyValue('--d')) || 1;
            intro.fromTo(el, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0 }, d * 0.7);
        });

        /* apariție la scroll, în cascadă */
        var items = gsap.utils.toArray('.reveal:not(.reveal-img):not(.year-group):not([data-count])');
        gsap.set(items, { opacity: 0, y: 32 });
        ScrollTrigger.batch(items, {
            start: 'top 88%',
            once: true,
            onEnter: function (batch) {
                gsap.to(batch, {
                    opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1, overwrite: true,
                    onComplete: function () {
                        // redă controlul CSS-ului (efectele de hover)
                        batch.forEach(function (el) { el.classList.add('vizibil'); });
                        gsap.set(batch, { clearProps: 'opacity,transform' });
                    }
                });
            }
        });

        /* pe calculator, textul de sus se estompează ușor la scroll */
        if (document.querySelector('.hero-content')) {
            gsap.matchMedia().add('(min-width: 821px)', function () {
                gsap.to('.hero-content', {
                    y: -50, autoAlpha: 0.25, ease: 'none',
                    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 }
                });
            });
        }

        window.addEventListener('load', function () { ScrollTrigger.refresh(); });
    });
})();
