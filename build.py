# 파일 내용으로 버전을 만들어 sw.js를 새로 쓴다. 내용을 고친 뒤 한 번 실행한다.
import hashlib,glob
F=['index.html','styles.css','app.js','core.js','manifest.webmanifest']+sorted(glob.glob('data/*.js')+glob.glob('fonts/*.woff2')+[f for f in glob.glob('icons/*') if 'share' not in f])
v=hashlib.sha256(b''.join(open(f,'rb').read() for f in F)).hexdigest()[:10]
open('sw.js','w').write(f'''const C='hsl-{v}',F={["./"]+["./"+f for f in F]!r};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{{cache:'reload'}})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('hsl-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;e.respondWith(caches.open(C).then(c=>c.match(e.request,{{ignoreSearch:true}})).then(r=>r||fetch(e.request)))}});
''');print(v,len(F))
