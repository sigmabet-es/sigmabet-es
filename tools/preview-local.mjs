// Desde la raíz, tras ejecutar node tools/build-netlify.mjs --cloudflare.
import registry from '../api/registro.js';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
const cache = 'tmp/tracking.csv';
await fs.mkdir('tmp', {recursive:true});
async function refresh() {
  try {
    const {stdout} = await promisify(execFile)('curl', [
      '-q','--fail','--silent','--show-error','--location','--proto','=https',
      '--max-time','30',registry.trackingUrl
    ], {maxBuffer: 8 * 1024 * 1024});
    const {rows} = registry.fromCSV(stdout);
    if (!rows.length) throw new Error('Tracking vacío');
    await fs.writeFile(cache + '.new', stdout);
    await fs.rename(cache + '.new',cache);
    console.log('Tracking actualizado',rows.length);
  } catch (error) {
    console.warn('Se conserva la última copia de Tracking.', error.message);
  }
}
if (await fs.stat(cache).catch(()=>null)) void refresh();
else await refresh();
setInterval(refresh, 300000).unref();
const root=path.resolve('dist'), origin='http://127.0.0.1:4174';
const {default:worker,DgojRotation}=await import(process.cwd()+'/cloudflare/worker.mjs');
const maps=new Map();
const rotation=new DgojRotation({storage:{transaction:fn=>fn({get:k=>maps.get(k),put:(k,v)=>maps.set(k,v)})}});
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const assets=async req=>{
 const p=decodeURIComponent(new URL(req.url).pathname);
 let f=path.resolve(root,'.'+p);
 if(f!==root&&!f.startsWith(root+'/'))return new Response(null,{status:404});
 if((await fs.stat(f).catch(()=>null))?.isDirectory()) f=path.join(f,'index.html');
 const bytes=await fs.readFile(f).catch(()=>null);
 return new Response(bytes,{status:bytes?200:404,headers:{'Content-Type':types[path.extname(f)]||'application/octet-stream'}});
};
const env={ASSETS:{fetch:assets},SIGMABET_REGISTRY_CSV_URL:origin+'/tracking.csv',DGOJ_ROTATION:{idFromName:n=>n,get:()=>({fetch:url=>rotation.fetch(new Request(url))})}};
http.createServer(async(req,res)=>{
 try{
 if(req.headers.host!=='127.0.0.1:4174'||!req.url.startsWith('/'))return res.writeHead(403).end();
 const url=origin+req.url, p=new URL(url).pathname;
 const request=new Request(url,{method:req.method,headers:req.headers});
 let r;
 if(p==='/tracking.csv'){
   const {mtime}=await fs.stat(cache);
   const headers=Date.now()-mtime.getTime()>330000 ? {'x-tracking-snapshot':mtime.toISOString()} : {};
   r=new Response(await fs.readFile(cache),{headers});
 }
 else if(p==='/admin/dgoj-assignment'&&req.method==='POST'&&req.headers.origin===origin){
 let body=''; for await(const chunk of req)body+=chunk;
 r=await rotation.fetch(new Request(url,{method:'POST',body}));
 }else if(p.startsWith('/admin/'))r=await assets(request);
 else r=await worker.fetch(request,env);
 res.writeHead(r.status,{...Object.fromEntries(r.headers),'cache-control':'no-store'});res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){console.error(e.message);res.writeHead(500).end()}
}).listen(4174,'127.0.0.1',()=>console.log(origin));
