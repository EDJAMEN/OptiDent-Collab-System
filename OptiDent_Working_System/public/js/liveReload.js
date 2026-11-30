/**
 * Development auto-refresh client. Reloads the page when the server reports a file change
 * or restarts (server restarts when backend code changes under `npm run dev`).
 * In production the server has no /__livereload route, so this script stops after a few failed tries.
 */
(function () {
    if (!('EventSource' in window)) return;
    let connectedBefore = false;
    let lostConnection = false;
    let failures = 0;

    function connect() {
        const es = new EventSource('/__livereload');
        es.onopen = function () {
            if (lostConnection) { location.reload(); return; } // server came back after a restart
            connectedBefore = true;
            failures = 0;
        };
        es.onmessage = function (e) {
            if (e.data === 'reload') location.reload();
        };
        es.onerror = function () {
            es.close();
            if (!connectedBefore && ++failures > 2) return; // not a dev server: give up quietly
            if (connectedBefore) lostConnection = true;
            setTimeout(connect, 1000);
        };
    }

    connect();
})();
