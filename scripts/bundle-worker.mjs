import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {buildSync} from 'esbuild';
const dist=new URL('../dist/',import.meta.url);
const files=[];
function collect(directory,prefix=''){
  for(const entry of readdirSync(directory,{withFileTypes:true})){
    const name=prefix+entry.name;
    if(entry.isDirectory())collect(new URL(entry.name+'/',directory),name+'/');
    else if(/\.(html|js|css|svg|webmanifest|png|webp|bin)$/.test(name))files.push(name);
  }
}
collect(dist);
if(!files.includes('index.html'))throw Error('Built index.html not found');
const binary=name=>/\.(png|webp|bin)$/.test(name);
const assets=Object.fromEntries(files.filter(n=>!binary(n)).map(name=>['/'+name,readFileSync(new URL(name,dist),'utf8')]));
const binaries=Object.fromEntries(files.filter(binary).map(name=>['/'+name,readFileSync(new URL(name,dist)).toString('base64')]));
// Bundle the worker with its local imports (agents.js, model.js) into one ES module.
const worker=buildSync({entryPoints:[new URL('../src/worker.js',import.meta.url).pathname],bundle:true,format:'esm',platform:'neutral',write:false,legalComments:'none'}).outputFiles[0].text;
if(!worker.includes('env.ASSETS.fetch(request)'))throw Error('Worker asset handler not found');
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',webmanifest:'application/manifest+json',png:'image/png',webp:'image/webp',bin:'application/octet-stream'};
const staticHandler=`const STATIC=${JSON.stringify(assets)};\nconst BINARY=${JSON.stringify(binaries)};\nconst MIME=${JSON.stringify(mime)};\nfunction serveStatic(request){const path=new URL(request.url).pathname;const name=Object.hasOwn(STATIC,path)||Object.hasOwn(BINARY,path)?path:Object.hasOwn(STATIC,path+'.html')?path+'.html':'/index.html';const ext=name.split('.').pop();const body=Object.hasOwn(BINARY,name)?Uint8Array.from(atob(BINARY[name]),c=>c.charCodeAt(0)):STATIC[name];return new Response(body,{headers:{'content-type':MIME[ext]||'application/octet-stream','x-content-type-options':'nosniff','cache-control':name.endsWith('.html')||name==='/sw.js'?'no-cache':'public, max-age=3600'}})}\n`;
const bundled=staticHandler+worker.replace('env.ASSETS.fetch(request)','serveStatic(request)');
mkdirSync(new URL('../deploy/',import.meta.url),{recursive:true});
writeFileSync(new URL('../deploy/worker.js',import.meta.url),bundled);
console.log(`Standalone Worker: ${Buffer.byteLength(bundled)} bytes, ${files.length} static files`);
