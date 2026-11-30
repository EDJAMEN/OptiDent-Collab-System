/**
 * Points every API call at the backend (OPTIDENT_CONFIG.apiBase from /js/config.js).
 * Relative 'api/...' and absolute '/api/...' URLs are sent to the backend with the session cookie.
 */
(function () {
    const cfg = window.OPTIDENT_CONFIG || {};
    const base = (cfg.apiBase || '').replace(/\/$/, '');
    const nativeFetch = window.fetch.bind(window);

    window.fetch = function (input, init) {
        if (typeof input === 'string' && (input.startsWith('api/') || input.startsWith('/api/'))) {
            input = base + (input.startsWith('/') ? '' : '/') + input;
        }
        return nativeFetch(input, Object.assign({ credentials: 'include' }, init || {}));
    };
})();
