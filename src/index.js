const PART_SIZE = 10 * 1024 * 1024, MAX_FILE_BYTES = 80 * 1024 * 1024 * 1024;
let cachedKeys = null, cachedKeysAt = 0;
const json = (data,status=200,extra={}) => new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...extra}});
function b64url(v){const s=v.replace(/-/g,"+").replace(/_/g,"/");const b=atob(s.padEnd(Math.ceil(s.length/4)*4,"="));return Uint8Array.from(b,c=>c.charCodeAt(0))}
function jwtPart(v){return JSON.parse(new TextDecoder().decode(b64url(v)))}
async function accessKeys(domain){if(cachedKeys&&Date.now()-cachedKeysAt<600000)return cachedKeys;const r=await fetch("https://"+domain+"/cdn-cgi/access/certs");if(!r.ok)throw Error("Access anahtarları alınamadı");cachedKeys=await r.json();cachedKeysAt=Date.now();return cachedKeys}
async function adminAuth(req,env){
 if(!env.CF_ACCESS_TEAM_DOMAIN||!env.CF_ACCESS_AUD||!env.ADMIN_EMAIL)return{response:json({error:"Yönetici güvenliği yapılandırılmamış."},503)};
 const token=req.headers.get("Cf-Access-Jwt-Assertion");if(!token)return{response:json({error:"Yönetici oturumu gerekli."},401)};
 try{const [h,p,s]=token.split(".");const head=jwtPart(h),claims=jwtPart(p);const issuer="https://"+env.CF_ACCESS_TEAM_DOMAIN;const aud=Array.isArray(claims.aud)?claims.aud:[claims.aud];if(head.alg!=="RS256"||claims.iss!==issuer||!aud.includes(env.CF_ACCESS_AUD)||(!claims.exp||claims.exp<=Date.now()/1000||(claims.nbf&&claims.nbf>Date.now()/1000))||String(claims.email||"").toLowerCase()!==String(env.ADMIN_EMAIL).toLowerCase())throw Error("Hesap veya oturum yetkili değil.");const keys=await accessKeys(env.CF_ACCESS_TEAM_DOMAIN);const jwk=keys.keys?.find(k=>k.kid===head.kid);if(!jwk)throw Error("İmza anahtarı bulunamadı.");const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);const ok=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,b64url(s),new TextEncoder().encode(h+"."+p));if(!ok)throw Error("JWT imzası geçersiz.");return{claims}}catch(e){return{response:json({error:"Yönetici doğrulaması başarısız."},403)}}
}
const clean=s=>String(s||"video").normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g,"-").replace(/-+/g,"-").slice(0,100);
const safeUrl=s=>{try{const u=new URL(String(s||""));return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}};
async function mediaList(env){const page=await env.MEDIA.list({prefix:"meta/",limit:1000});const rows=await Promise.all(page.objects.map(async o=>{const v=await env.MEDIA.get(o.key);try{return v?await v.json():null}catch{return null}}));return rows.filter(Boolean).sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||""))}
async function api(req,env,url){
 if(url.pathname==="/api/media"&&req.method==="GET"){if(!env.MEDIA)return json({items:[],storageReady:false});const items=(await mediaList(env)).map(({uploadedBy,...item})=>item);return json({items,storageReady:true},200,{"cache-control":"public, max-age=60"})}
 if(!url.pathname.startsWith("/api/admin/"))return null;
 const auth=await adminAuth(req,env);if(auth.response)return auth.response;if(!env.MEDIA)return json({error:"R2 depolama bağlantısı eksik."},503);
 if(url.pathname==="/api/admin/media"&&req.method==="GET")return json({items:await mediaList(env)});
 if(url.pathname==="/api/admin/upload/start"&&req.method==="POST"){
  const type=(req.headers.get("content-type")||"").toLowerCase(),size=Number(req.headers.get("x-zevora-size")||0);
  if(!["video/mp4","video/webm","video/ogg","video/quicktime"].includes(type))return json({error:"MP4, WebM, OGG veya MOV yükleyebilirsin."},415);
  if(!size||size>MAX_FILE_BYTES)return json({error:"Dosya boş veya 80 GB sınırını aşıyor."},413);
  let m;try{m=JSON.parse(req.headers.get("x-zevora-metadata")||"{}")}catch{return json({error:"Medya bilgileri okunamadı."},400)}
  const title=String(m.title||"").trim().slice(0,120),rightsHolder=String(m.rightsHolder||"").trim().slice(0,180),license=String(m.license||"").trim().slice(0,180);
  if(!title||!rightsHolder||!license||m.rightsConfirmed!==true)return json({error:"Başlık, hak sahibi, lisans ve hak onayı zorunlu."},400);
  const id=crypto.randomUUID(),filename=clean(m.filename),key="media/"+id+"/"+filename;
  const upload=await env.MEDIA.createMultipartUpload(key,{httpMetadata:{contentType:type,cacheControl:"public, max-age=31536000, immutable"}});
  const session={id,uploadId:upload.uploadId,key,size,type,filename,metadata:m,parts:[],totalParts:Math.ceil(size/PART_SIZE),createdAt:new Date().toISOString()};
  await env.MEDIA.put("uploads/"+id+".json",JSON.stringify(session),{httpMetadata:{contentType:"application/json; charset=utf-8"}});
  return json({uploadId:id,partSize:PART_SIZE,totalParts:session.totalParts},201)
 }
 const partRoute=url.pathname.startsWith("/api/admin/upload/part/")?[null,url.pathname.split("/").pop()]:null;
 if(partRoute&&req.method==="PUT"){
  const id=partRoute[1];if(!/^[0-9a-f-]{36}$/i.test(id))return json({error:"Geçersiz yükleme kimliği."},400);const stored=await env.MEDIA.get("uploads/"+id+".json");if(!stored)return json({error:"Yükleme oturumu bulunamadı."},404);
  const session=await stored.json(),partNumber=Number(url.searchParams.get("partNumber")),expected=Math.min(PART_SIZE,session.size-(partNumber-1)*PART_SIZE),actual=Number(req.headers.get("x-zevora-size")||0);
  if(!Number.isInteger(partNumber)||partNumber<1||partNumber>session.totalParts||actual!==expected)return json({error:"Parça numarası veya boyutu geçersiz."},400);
  const multipart=env.MEDIA.resumeMultipartUpload(session.key,session.uploadId),part=await multipart.uploadPart(partNumber,req.body);
  session.parts=session.parts.filter(p=>p.partNumber!==partNumber);session.parts.push({partNumber:part.partNumber,etag:part.etag});
  await env.MEDIA.put("uploads/"+id+".json",JSON.stringify(session),{httpMetadata:{contentType:"application/json; charset=utf-8"}});
  return json({partNumber,received:true})
 }
 const completeRoute=url.pathname.startsWith("/api/admin/upload/complete/")?[null,url.pathname.split("/").pop()]:null;
 if(completeRoute&&req.method==="POST"){
  const id=completeRoute[1];if(!/^[0-9a-f-]{36}$/i.test(id))return json({error:"Geçersiz yükleme kimliği."},400);const stored=await env.MEDIA.get("uploads/"+id+".json");if(!stored)return json({error:"Yükleme oturumu bulunamadı."},404);
  const session=await stored.json();if(session.parts.length!==session.totalParts)return json({error:"Tüm dosya parçaları alınmadı."},409);
  const multipart=env.MEDIA.resumeMultipartUpload(session.key,session.uploadId);await multipart.complete(session.parts.sort((a,b)=>a.partNumber-b.partNumber));
  const m=session.metadata,title=String(m.title||"").trim(),rightsHolder=String(m.rightsHolder||"").trim(),license=String(m.license||"").trim();
  const item={id,title,kind:["film","series","documentary"].includes(m.kind)?m.kind:"film",year:Math.max(1888,Math.min(2100,Number(m.year)||new Date().getFullYear())),runtime:String(m.runtime||"").slice(0,40),language:String(m.language||"Belirtilmedi").slice(0,50),genres:String(m.genres||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,8),synopsis:String(m.synopsis||"").slice(0,2000),license,rightsHolder,credit:String(m.credit||rightsHolder).slice(0,240),licenseUrl:safeUrl(m.licenseUrl),rightsUrl:safeUrl(m.rightsUrl),sourceUrl:safeUrl(m.sourceUrl),mediaUrl:"/media/"+id,filename:session.filename,mimeType:session.type,size:session.size,hostedByZevora:true,playbackVerified:false,rightsVerified:false,createdAt:session.createdAt,uploadedBy:auth.claims.email};
  await env.MEDIA.put("meta/"+id+".json",JSON.stringify(item),{httpMetadata:{contentType:"application/json; charset=utf-8"}});await env.MEDIA.delete("uploads/"+id+".json");return json({item},201)
 }
 const abortRoute=url.pathname.startsWith("/api/admin/upload/")?[null,url.pathname.split("/").pop()]:null;
 if(abortRoute&&req.method==="DELETE"){
  const id=abortRoute[1];if(!/^[0-9a-f-]{36}$/i.test(id))return json({error:"Geçersiz yükleme kimliği."},400);const stored=await env.MEDIA.get("uploads/"+id+".json");if(!stored)return json({deleted:true});
  const session=await stored.json();await env.MEDIA.resumeMultipartUpload(session.key,session.uploadId).abort();await env.MEDIA.delete("uploads/"+id+".json");return json({deleted:true})
 }
 if(url.pathname.startsWith("/api/admin/media/")&&req.method==="PUT"){
  const id=url.pathname.split("/").pop();if(!/^[0-9a-f-]{36}$/i.test(id))return json({error:"Geçersiz içerik kimliği."},400);
  const obj=await env.MEDIA.get("meta/"+id+".json");if(!obj)return json({error:"İçerik bulunamadı."},404);
  let patch;try{patch=await req.json()}catch{return json({error:"Düzenleme verisi okunamadı."},400)}
  const item=await obj.json();
  if(patch.title!==undefined){const value=String(patch.title).trim();if(!value)return json({error:"Başlık boş olamaz."},400);item.title=value.slice(0,120)}
  if(patch.synopsis!==undefined)item.synopsis=String(patch.synopsis).slice(0,2000);
  item.updatedAt=new Date().toISOString();await env.MEDIA.put("meta/"+id+".json",JSON.stringify(item),{httpMetadata:{contentType:"application/json; charset=utf-8"}});
  return json({item})
 }
 if(url.pathname.startsWith("/api/admin/media/")&&req.method==="DELETE"){const id=url.pathname.split("/").pop();if(!/^[0-9a-f-]{36}$/i.test(id))return json({error:"Geçersiz içerik kimliği."},400);const obj=await env.MEDIA.get("meta/"+id+".json");if(!obj)return json({error:"İçerik bulunamadı."},404);const item=await obj.json();await Promise.all([env.MEDIA.delete(item.mediaUrl.replace("/media/","media/")),env.MEDIA.delete("meta/"+id+".json")]);return json({deleted:true})}
 return json({error:"Uç nokta bulunamadı."},404)
}
async function stream(req,env,id){if(!env.MEDIA)return new Response("Storage unavailable",{status:503});const meta=await env.MEDIA.get("meta/"+id+".json");if(!meta)return new Response("Not found",{status:404});const item=await meta.json(),key=item.mediaUrl.replace("/media/","media/"),range=req.headers.get("range");let obj,headers;
 if(range){const m=/^bytes=(\d+)-(\d*)$/.exec(range);if(!m)return new Response("Invalid range",{status:416});const start=Number(m[1]),end=m[2]?Number(m[2]):item.size-1;if(start>=item.size||end<start)return new Response("Range not satisfiable",{status:416,headers:{"content-range":"bytes */"+item.size}});obj=await env.MEDIA.get(key,{range:{offset:start,length:Math.min(end,item.size-1)-start+1}});headers={"content-type":item.mimeType,"accept-ranges":"bytes","content-range":"bytes "+start+"-"+Math.min(end,item.size-1)+"/"+item.size,"content-length":String(Math.min(end,item.size-1)-start+1),"cache-control":"public, max-age=31536000, immutable"};return new Response(req.method==="HEAD"?null:obj.body,{status:206,headers})}
 obj=await env.MEDIA.get(key);if(!obj)return new Response("Not found",{status:404});headers={"content-type":item.mimeType,"content-length":String(obj.size),"accept-ranges":"bytes","cache-control":"public, max-age=31536000, immutable","x-content-type-options":"nosniff"};return new Response(req.method==="HEAD"?null:obj.body,{headers})
}
export default{async fetch(req,env){const url=new URL(req.url);if(url.pathname.startsWith("/api/")){const out=await api(req,env,url);if(out)return out}if(url.pathname.startsWith("/media/")){if(!["GET","HEAD"].includes(req.method))return new Response("Method not allowed",{status:405});return stream(req,env,url.pathname.split("/").pop())}if(url.pathname==="/admin.html")return new Response("Not found",{status:404});if(url.pathname==="/admin"||url.pathname==="/admin/"){const auth=await adminAuth(req,env);if(auth.response)return auth.response;return env.ASSETS.fetch(new Request(new URL("/admin.html",req.url),req));}return env.ASSETS.fetch(req)}};
