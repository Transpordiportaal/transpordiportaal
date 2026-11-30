// Keelevalik (eesti / inglise).
// Lehel on iga tekst kahes keeles: <span class="et">...</span><span class="en">...</span>
// Nähtav on ainult valitud keel. Valik jääb brauserisse meelde.
(function () {
    var KEY = 'tp-lang';
    var lang = 'et';
    try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'et'; } catch (e) { }

    function apply(newLang) {
        lang = newLang;
        var root = document.documentElement;
        root.setAttribute('data-lang', lang);
        root.setAttribute('lang', lang);
        try { localStorage.setItem(KEY, lang); } catch (e) { }
        if (!document.body) return;

        var meta = document.querySelector('meta[name="title-' + lang + '"]');
        if (meta) document.title = meta.getAttribute('content');

        document.querySelectorAll('[data-ph-' + lang + ']').forEach(function (el) {
            el.setAttribute('placeholder', el.getAttribute('data-ph-' + lang));
        });
        document.querySelectorAll('[data-set-lang]').forEach(function (btn) {
            btn.setAttribute('aria-pressed', btn.getAttribute('data-set-lang') === lang ? 'true' : 'false');
        });
        document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
    }

    window.getLang = function () { return lang; };
    window.setLang = apply;

    // Määra keel kohe, et leht ei vilguks valet keelt näidates.
    apply(lang);

    document.addEventListener('DOMContentLoaded', function () {
        document.querySelectorAll('[data-set-lang]').forEach(function (btn) {
            btn.addEventListener('click', function () { apply(btn.getAttribute('data-set-lang')); });
        });
        apply(lang);
    });
})();
