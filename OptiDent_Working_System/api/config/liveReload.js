/**
 * Development-only live reload.
 * Watches the frontend folder; when a file changes, every open page receives a Server-Sent Event and reloads.
 * Disabled in production (NODE_ENV=production): the /__livereload route does not exist there.
 */
import fs from 'fs';

const clients = new Set();

export function setupLiveReload(app, watchDirs) {
    if (process.env.NODE_ENV === 'production') return;

    app.get('/__livereload', (req, res) => {
        res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.flushHeaders();
        res.write('retry: 1000\n\n');
        clients.add(res);
        const ping = setInterval(() => res.write(': ping\n\n'), 25000);
        req.on('close', () => { clearInterval(ping); clients.delete(res); });
    });

    let timer = null;
    const notify = () => {
        // Editors save in bursts; wait for the burst to finish before reloading
        clearTimeout(timer);
        timer = setTimeout(() => {
            for (const res of clients) res.write('data: reload\n\n');
        }, 150);
    };

    for (const dir of watchDirs) {
        if (!fs.existsSync(dir)) continue;
        try {
            fs.watch(dir, { recursive: true }, notify);
        } catch (err) {
            console.warn('[LiveReload] Could not watch', dir, err.message);
        }
    }
    console.log('[LiveReload] Auto-refresh enabled for', watchDirs.join(', '));
}
