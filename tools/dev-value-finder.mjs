import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=4186,host='127.0.0.1';
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.md':'text/plain; charset=utf-8'};
let running=null;
async function capture(manual=false){if(running)return running;running=new Promise(resolve=>{const child=spawn(process.execPath,['--env-file=.env','tools/sync-value-finder.mjs',...(manual?['--manual']:[])],{cwd:root,stdio:['ignore','pipe','pipe']});let output='';child.stdout.on('data',b=>{output+=b;});child.stderr.on('data',()=>{});child.on('error',()=>resolve({ok:false,message:'No se pudo iniciar la captura local'}));child.on('close',code=>{let message='';try{message=JSON.parse(output.trim()).message;}catch{message='No se pudo completar la captura; comprueba conexión, clave y cupo.';}resolve({ok:code===0,message});});}).finally(()=>{running=null;});return running;}
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,`http://${host}:${port}`);
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 if(url.pathname==='/'){res.writeHead(302,{Location:'/buscador-valor/'}).end();return;}
 // Only same-origin browser requests can trigger the local process.
 if(url.pathname==='/__local/capture'){
  if(req.method!=='POST'||req.headers.origin!==`http://${host}:${port}`){res.writeHead(403).end('Solicitud no permitida');return;}
  const result=await capture(true);res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));return;
 }
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
 const decoded=decodeURIComponent(url.pathname),parts=decoded.split('/');
 if(parts.some(p=>p.startsWith('.')||['tools','netlify','api','node_modules'].includes(p))||/\.(?:env|sqlite|db|command|yml)$/i.test(decoded)){res.writeHead(403).end('Ruta privada');return;}
 let target=path.resolve(root,'.'+decoded);if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 if((await fs.stat(target)).isDirectory())target=path.join(target,'index.html');
 const real=await fs.realpath(target);if(!real.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 const content=await fs.readFile(real);res.setHeader('Content-Type',types[path.extname(real)]||'application/octet-stream');res.end(req.method==='HEAD'?undefined:content);
 }catch{res.writeHead(404).end('No encontrado');}});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'El puerto 4186 está ocupado. Cierra la prueba anterior.':'No se pudo abrir el servidor local: '+e.code);process.exitCode=1;});
server.listen(port,host,()=>{console.log(`Prueba local: http://${host}:${port}/buscador-valor/`);console.log('Solo en este Mac. Ctrl+C para detener. No publica cambios.');if(process.env.SIGMABET_OPEN_BROWSER==='1'&&process.platform==='darwin'){const browser=spawn('open',[`http://${host}:${port}/buscador-valor/`],{stdio:'ignore'});browser.on('error',()=>console.log('Abre la dirección anterior en tu navegador.'));}capture().then(r=>console.log(r.message));});
const timer=setInterval(()=>capture().then(r=>console.log(r.message)),60*60000);timer.unref();
