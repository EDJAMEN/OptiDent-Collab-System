// Shared dark/light theme: applies saved choice before first paint and persists toggles.
(function () {
    var KEY = 'optident-theme';

    function readSaved() {
        try { return localStorage.getItem(KEY); } catch (e) { return null; }
    }

    function save(theme) {
        try { localStorage.setItem(KEY, theme); } catch (e) { /* storage blocked: theme still applies for this page */ }
    }

    function apply(theme) {
        if (document.body) document.body.setAttribute('data-theme', theme);
    }

    // Set theme, persist it, and sync toggle icons/labels on the page.
    window.optidentSetTheme = function (theme) {
        apply(theme);
        save(theme);
    };

    var saved = readSaved();
    if (saved === 'dark' || saved === 'light') apply(saved);
})();
