// Frontend server: serves the pages in public/ and /js/config.js (API base URL from this folder's .env).
// Dependency-free: uses Node built-ins only. Run with: npm start
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.join(__dirname, '.env');
if (fs.existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const PORT = Number(process.env.FRONTEND_PORT) || 3001;
const API_BASE = (process.env.API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const PUBLIC_DIR = path.join(__dirname, 'public');

const TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
    '.pdf': 'application/pdf', '.json': 'application/json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf'
};

http.createServer((req, res) => {
    let urlPath;
    try { urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { res.writeHead(400); return res.end('Bad request'); }

    if (urlPath === '/js/config.js') {
        res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' });
        return res.end(`window.OPTIDENT_CONFIG = ${JSON.stringify({ apiBase: API_BASE })};`);
    }

    const file = path.resolve(PUBLIC_DIR, urlPath === '/' ? 'landing.html' : '.' + urlPath);
    if (!file.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
}).listen(PORT, () => {
    console.log(`OptiDent frontend running on http://localhost:${PORT}`);
    console.log(`API base: ${API_BASE}`);
});
