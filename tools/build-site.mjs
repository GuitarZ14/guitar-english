// Static app: build only runtime assets, preserve the existing Beta route.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const root=path.resolve(import.meta.dirname,'..');
const dest=path.resolve(process.env.GE_BUILD_DIR||'/tmp/guitar-english-site');
if(dest===root||!path.basename(dest).startsWith('guitar-english-'))throw Error('Use a separate guitar-english-* build directory');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
if(/(?:src|href)=["'][^"']*(?:design\/|GuitarEnglish-Design.zip)/i.test(html))throw Error('Design reference included in runtime');
fs.mkdirSync(dest,{recursive:true});
for(const file of ['index.html','logo.svg','favicon.svg','v2','audio','pronunciation'])fs.cpSync(path.join(root,file),path.join(dest,file),{recursive:true});
let bytes=0,files=0;function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())walk(p);else {bytes+=fs.statSync(p).size;files++}}}walk(dest);
if(fs.existsSync(path.join(dest,'design'))||fs.existsSync(path.join(dest,'GuitarEnglish-Design.zip')))throw Error('Unexpected design artifacts in build');
console.log(JSON.stringify({build:dest,files,bytes,mainBytes:Buffer.byteLength(html),designIncluded:false,inlineSyntax:'passed'},null,2));
