// Firebase REST falso em memória, com ETag de verdade (if-match confere o valor atual), o 400 do if-match com parâmetro,
// shallow, startAt, PATCH com caminhos e .sv increment. O mesmo banco atende o navegador (rota do Playwright) e o script do Google (UrlFetchApp falso).
const crypto=require('crypto');
const FB='https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com';
function criar(){ const db={}; const st={falharPatchRaiz:0,pedidos:0,bytes:0};
  const walk=(p,cr)=>{ let o=db; for(const k of p){ if(o[k]==null||typeof o[k]!=='object'){ if(!cr) return undefined; o[k]={}; } o=o[k]; } return o; };
  const ler=p=>{ let o=db; for(const k of p){ if(o==null||typeof o!=='object') return undefined; o=o[k]; } return o; };
  const etag=v=>v==null?'null_etag':'e'+crypto.createHash('md5').update(JSON.stringify(v)).digest('hex').slice(0,16);
  const sv=(atual,v)=>{ if(v&&typeof v==='object'&&v['.sv']&&v['.sv'].increment!=null) return (typeof atual==='number'?atual:0)+v['.sv'].increment; return v; };
  const gravar=(p,v)=>{ if(!p.length){ Object.keys(db).forEach(k=>delete db[k]); Object.assign(db,v||{}); return; } const pai=walk(p.slice(0,-1),true), k=p[p.length-1]; const nv=sv(pai[k],v); if(nv===null||nv===undefined) delete pai[k]; else pai[k]=JSON.parse(JSON.stringify(nv)); };
  // req: {m, url, hdr, body(texto)} → {cod, body(texto), et}
  function req(q){ st.pedidos++; const u=new URL(q.url), m=q.m.toUpperCase(), h={}; Object.keys(q.hdr||{}).forEach(k=>h[k.toLowerCase()]=q.hdr[k]);
    const p=decodeURIComponent(u.pathname).replace(/\.json$/,'').split('/').filter(Boolean); let body=null; try{ body=JSON.parse(q.body||'null'); }catch(e){}
    const params=[...u.searchParams.keys()];
    if(m==='PUT'&&h['if-match']&&params.some(k=>k!=='auth')) return {cod:400,body:'{"error":"if-match com parâmetro"}'};
    if(m==='PUT'&&h['if-match']){ const cur=ler(p); if(etag(cur)!==h['if-match']) return {cod:412,body:JSON.stringify(cur==null?null:cur),et:etag(cur)}; }
    let out=null;
    if(m==='GET'){ let v=ler(p); const sa=u.searchParams.get('startAt'); if(v&&sa&&typeof v==='object'){ const s=JSON.parse(sa), r={}; Object.keys(v).forEach(x=>{ if(x>=s) r[x]=v[x]; }); v=r; } if(v&&u.searchParams.get('shallow')&&typeof v==='object'){ const r={}; Object.keys(v).forEach(x=>r[x]=true); v=r; } out=v===undefined?null:v; }
    else if(m==='PUT'){ gravar(p,body); out=body; }
    else if(m==='PATCH'){ if(st.falharPatchRaiz&&p.length<=2&&Object.keys(body||{}).some(k=>/^fila_feita\//.test(k))){ st.falharPatchRaiz--; return {cod:503,body:'{"error":"fora do ar"}'}; }
      Object.keys(body||{}).forEach(x=>gravar(p.concat(x.split('/').filter(Boolean)),body[x])); out=body; }
    else if(m==='DELETE'){ gravar(p,null); }
    else if(m==='POST'){ const id='p'+Date.now()+Math.random().toString(36).slice(2,6); gravar(p.concat(id),body); out={name:id}; }
    const txt=JSON.stringify(out); st.bytes+=txt.length; return {cod:200,body:txt,et:etag(ler(p))}; }
  const h=async route=>{ const rq=route.request(); if((rq.headers()['accept']||'').includes('event-stream')) return route.abort();
    if(rq.method()==='OPTIONS') return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,PUT,PATCH,DELETE,POST,OPTIONS','access-control-expose-headers':'ETag'}});
    const r=req({m:rq.method(),url:rq.url(),hdr:rq.headers(),body:rq.postData()});
    route.fulfill({status:r.cod,contentType:'application/json',headers:{'ETag':r.et||'null_etag','access-control-allow-origin':'*','access-control-expose-headers':'ETag','access-control-allow-headers':'*','access-control-allow-methods':'GET,PUT,PATCH,DELETE,POST,OPTIONS'},body:r.body}); };
  return {db,h,req,st,etag,ler}; }
module.exports={criar,FB};
