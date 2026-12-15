import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
const dist=new URL('../dist/',import.meta.url);
const files=[];
function collect(directory,prefix=''){
  for(const entry of readdirSync(directory,{withFileTypes:true})){
    const name=prefix+entry.name;
    if(entry.isDirectory())collect(new URL(entry.name+'/',directory),name+'/');
    else if(/\.(html|js|css|svg|webmanifest)$/.test(name))files.push(name);
  }
}
collect(dist);
if(!files.includes('index.html'))throw Error('Built index.html not found');
const assets=Object.fromEntries(files.map(name=>['/'+name,readFileSync(new URL(name,dist),'utf8')]));
const worker=readFileSync(new URL('../src/worker.js',import.meta.url),'utf8');
if(!worker.includes('env.ASSETS.fetch(request)'))throw Error('Worker asset handler not found');
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',webmanifest:'application/manifest+json'};
const staticHandler=`const STATIC=${JSON.stringify(assets)};\nconst MIME=${JSON.stringify(mime)};\nfunction serveStatic(request){const path=new URL(request.url).pathname;const name=Object.hasOwn(STATIC,path)?path:'/index.html';const ext=name.split('.').pop();return new Response(STATIC[name],{headers:{'content-type':MIME[ext]||'application/octet-stream','x-content-type-options':'nosniff','cache-control':name==='/index.html'||name==='/sw.js'?'no-cache':'public, max-age=3600'}})}\n`;
const bundled=staticHandler+worker.replace('env.ASSETS.fetch(request)','serveStatic(request)');
mkdirSync(new URL('../deploy/',import.meta.url),{recursive:true});
writeFileSync(new URL('../deploy/worker.js',import.meta.url),bundled);
console.log(`Standalone Worker: ${Buffer.byteLength(bundled)} bytes, ${files.length} static files`);
