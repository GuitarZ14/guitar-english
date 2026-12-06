'use strict';
// Local-only static fixture with byte ranges for audio seek tests.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),port=Number(process.argv[2]||8942);
http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
 let u;try{u=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
 if(u.split('/').some(v=>v.startsWith('.'))){res.writeHead(404).end();return;}
 const p=path.resolve(root,'.'+(u==='/'?'/index.html':u));
 if(!p.startsWith(root+'/')||!fs.existsSync(p)||!fs.realpathSync(p).startsWith(root+'/')||!fs.statSync(p).isFile()){res.writeHead(404).end();return;}
 const s=fs.statSync(p).size,mime={'.mp3':'audio/mpeg','.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml'}[path.extname(p)]||'application/octet-stream';
 const raw=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
 let lo=0,hi=s-1,status=200;
 if(raw){lo=Number(raw[1]);hi=raw[2]?Math.min(Number(raw[2]),s-1):s-1;if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo>hi){res.writeHead(416,{'Content-Range':'bytes */'+s}).end();return;}status=206;}
 const h={'Content-Type':mime,'Content-Length':hi-lo+1,'Accept-Ranges':'bytes'};
 if(status===206)h['Content-Range']='bytes '+lo+'-'+hi+'/'+s;
 res.writeHead(status,h);if(req.method==='HEAD'||s===0){res.end();return;}fs.createReadStream(p,{start:lo,end:hi}).pipe(res);
}).listen(port,'127.0.0.1');
