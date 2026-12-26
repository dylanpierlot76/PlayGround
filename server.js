import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const port = Number(process.env.PORT || 3002);
const mime = { '.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg' };

http.createServer(async (req,res)=>{
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    let file = path.join(root, url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
    if (!file.startsWith(root)) throw new Error('Forbidden');
    const info = await stat(file);
    if (info.isDirectory()) file = path.join(file,'index.html');
    const data = await readFile(file);
    res.writeHead(200, {'Content-Type': mime[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-cache'});
    res.end(data);
  } catch (e) {
    res.writeHead(e.message === 'Forbidden' ? 403 : 404, {'Content-Type':'text/plain'});
    res.end(e.message === 'Forbidden' ? 'Forbidden' : 'Not found');
  }
}).listen(port,'0.0.0.0',()=>console.log(`Nova RP démarré sur http://0.0.0.0:${port}`));
