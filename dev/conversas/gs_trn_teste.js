// Teste da transcrição pela nuvem (trn) no script do Google, fora do Google: banco, Uazapi e Gemini falsos em memória.
// Uso: node dev/conversas/gs_trn_teste.js
const fs=require('fs'), vm=require('vm'), path=require('path'); let OK=0, F=[]; const ok=(c,m)=>{ if(c) OK++; else { F.push(m); console.log('  ✗',m); } };
const DB='https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com/cesta_rei_do_gado';
function amb(o){ o=o||{}; const props=Object.assign({GEMINI_KEY:'g-teste',UAZ_P_CORONEL:JSON.stringify({url:'https://uaz.teste',tok:'t1'})},o.props||{}), db=JSON.parse(JSON.stringify(o.db||{})), cache={}, log=[];
  const walk=(p,cr)=>{ let x=db; for(const k of p){ if(x[k]==null||typeof x[k]!=='object'){ if(!cr) return undefined; x[k]={}; } x=x[k]; } return x; };
  const resp=(cod,j,ct)=>({getResponseCode:()=>cod,getContentText:()=>typeof j==='string'?j:JSON.stringify(j),getHeaders:()=>({}),getBlob:()=>({getBytes:()=>[1,2,3],getContentType:()=>ct||'audio/ogg'})});
  const fetch=(u,op)=>{ op=op||{}; log.push({u,m:op.method,p:op.payload}); const body=op.payload?JSON.parse(op.payload):undefined;
    if(u.startsWith(DB)){ const cam=u.slice(DB.length).replace(/\.json.*$/,'').split('/').filter(Boolean), m=(op.method||'get').toLowerCase();
      if(m==='get'){ const pai=walk(cam.slice(0,-1),false); const v=cam.length?(pai?pai[cam[cam.length-1]]:undefined):db; return resp(200,v===undefined?null:v); }
      if(m==='put'){ walk(cam.slice(0,-1),true)[cam[cam.length-1]]=body; return resp(200,body); }
      if(m==='patch'){ Object.keys(body).forEach(k=>{ const q=cam.concat(k.split('/')); const pai=walk(q.slice(0,-1),body[k]!==null); if(!pai) return; if(body[k]===null) delete pai[q[q.length-1]]; else pai[q[q.length-1]]=body[k]; }); return resp(200,body); } }
    if(u.startsWith('https://uaz.teste/message/download')) return o.uaz?o.uaz(body):resp(200,{base64Data:'AAAA',mimetype:'audio/ogg; codecs=opus'});
    if(u.includes('generativelanguage.googleapis.com')) return o.gem?o.gem(u,body):resp(200,{candidates:[{content:{parts:[{text:'Quero 1 kg de patinho moído, mas não quero alcatra'}]}}]});
    return resp(404,{}); };
  const sb={console:{log(){},error(){},warn(){}},JSON,Date,Math,String,Array,Object,parseInt,parseFloat,RegExp,Error,
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]==null?null:props[k],setProperty:(k,v)=>{props[k]=String(v);},deleteProperty:k=>{delete props[k];},getKeys:()=>Object.keys(props)})},
    LockService:{getScriptLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}}),getUserLock:()=>({tryLock:()=>true,releaseLock(){}})},
    CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v;},remove:k=>{delete cache[k];}})},
    ContentService:{createTextOutput:t=>({t,setMimeType(){ return this; }}),MimeType:{JSON:'json'}},
    Utilities:{formatDate:()=>'2026-12-25',sleep(){},base64Encode:()=>'QkFTRQ=='}, ScriptApp:{getOAuthToken:()=>'tok',getProjectTriggers:()=>[]},
    UrlFetchApp:{fetch,fetchAll:reqs=>reqs.map(q=>fetch(q.url,q))}};
  vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(__dirname,'../../funcoes-nuvem/apps-script/Codigo.gs'),'utf8'),sb);
  return {sb,db,log,cache,run:()=>vm.runInContext('transcreverNuvem()',sb)}; }
const agora=new Date().toISOString(), velho=new Date(Date.now()-40*864e5).toISOString();
const base=()=>({hist:{C_1:{a1:{de:'c',em:agora,txt:'[audio]',mt:'audio',loja:'CORONEL'},a2:{de:'c',em:agora,txt:'🎤 já feito',tr:1,loja:'CORONEL'},a3:{de:'c',em:velho,txt:'[audio]',loja:'CORONEL'}},C_2:{b1:{de:'c',em:agora,txt:'[audio]',loja:'CORREAS'}}},
  conv:{'C_1~CORONEL':{K:'C_1',l:'CORONEL',u:agora,ud:'c',ut:'[audio]'}},
  audio_fila:{CORONEL:{a1:{K:'C_1',mid:'5524:a1',em:agora},a2:{K:'C_1',mid:'a2',em:agora},a3:{K:'C_1',mid:'a3',em:velho},zz:{K:'C_9',mid:'zz',em:agora}},CORREAS:{b1:{K:'C_2',mid:'b1',em:agora}}}});
// 1) caminho feliz
{ const A=amb({db:base()}); A.run(); const h=A.db.hist.C_1;
  ok(h.a1.txt==='🎤 Quero 1 kg de patinho moído, mas não quero alcatra'&&h.a1.tr===1&&h.a1.trn==='nuvem','áudio transcrito e gravado no histórico: '+JSON.stringify(h.a1));
  ok(!A.db.audio_fila.CORONEL.a1,'sai da fila depois de transcrever'); ok(!!(A.db.apr_fila||{}).C_1,'marca o cliente para aprender (apr_fila)');
  ok(h.a2.txt==='🎤 já feito'&&!A.db.audio_fila.CORONEL.a2,'já transcrito: não chama o Gemini de novo, só sai da fila');
  ok(h.a3.tr===-1&&/antigo/.test(h.a3.txt)&&!A.db.audio_fila.CORONEL.a3,'áudio de mais de 30 dias: marcado como antigo, sem baixar');
  ok(!A.db.audio_fila.CORONEL.zz,'item de conversa que não existe sai da fila');
  ok(A.db.audio_fila.CORREAS&&A.db.audio_fila.CORREAS.b1&&A.db.hist.C_2.b1.txt==='[audio]','loja sem token na nuvem: fica na fila para o computador da loja');
  ok(A.db.conv['C_1~CORONEL'].ut.indexOf('🎤 Quero')===0,'resumo da conversa troca [audio] pelo texto');
  const ev=Object.values(A.db.eventos||{}); ok(ev.some(e=>e.t==='hist'&&e.K==='C_1'&&e.ids[0]==='a1'&&e.pc==='nuvem'),'avisa os computadores (eventos t:hist)');
  ok(Object.keys(A.db.eventos||{}).every(k=>/^[0-9a-z]{9}[0-9a-z]{1,4}$/.test(k)),'chave dos eventos no formato chaveTempo');
  const g=A.log.filter(x=>/generativelanguage/.test(x.u)); ok(g.length===1,'Gemini chamado 1 vez ('+g.length+')');
  const gp=JSON.parse(g[0].p); ok(gp.contents[0].parts[1].inline_data.mime_type==='audio/ogg','mime sem o "; codecs"');
  const ud=A.log.filter(x=>/uaz.teste/.test(x.u)); ok(ud.length===1&&JSON.parse(ud[0].p).id==='5524:a1','baixa pela Uazapi com o id completo da mensagem');
  ok(A.db.audio_nuvem&&A.db.audio_nuvem.bat&&A.db.audio_nuvem.bat.em,'grava o sinal da nuvem (audio_nuvem/bat)'); ok(!A.cache.trn_rodando,'libera a marca de rodada'); }
// 2) sem chave: não faz nada
{ const A=amb({db:base(),props:{GEMINI_KEY:null}}); A.run(); ok(A.log.length===0,'sem GEMINI_KEY: nenhum pedido'); }
// 3) Gemini fora do ar: tenta 2 modelos, conta tentativa, na 3ª marca como não transcrito
{ const A=amb({db:base(),gem:()=>({getResponseCode:()=>503,getContentText:()=>'{}',getHeaders:()=>({})})}); A.run();
  ok(A.db.audio_fila.CORONEL.a1&&A.db.audio_fila.CORONEL.a1.n===1&&A.db.hist.C_1.a1.txt==='[audio]','falha do Gemini: fica na fila com 1 tentativa');
  ok(A.log.filter(x=>/generativelanguage/.test(x.u)).length===2,'tenta o modelo reserva'); A.run(); A.run();
  ok(!A.db.audio_fila.CORONEL.a1&&A.db.hist.C_1.a1.tr===-1&&/não foi possível/.test(A.db.hist.C_1.a1.txt),'na 3ª falha sai da fila com aviso para ouvir no celular'); ok(!(A.db.apr_fila||{}).C_1,'não transcrito não vai para o aprendizado'); }
// 4) Uazapi 404: arquivo não existe mais
{ const A=amb({db:base(),uaz:()=>({getResponseCode:()=>404,getContentText:()=>'not found',getHeaders:()=>({})})}); A.run();
  ok(A.db.hist.C_1.a1.tr===-1&&/antigo/.test(A.db.hist.C_1.a1.txt),'404 na Uazapi: marcado como antigo'); }
// 5) sem fala
{ const A=amb({db:base(),gem:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify({candidates:[{content:{parts:[{text:'(áudio sem fala)'}]}}]}),getHeaders:()=>({})})}); A.run();
  ok(A.db.hist.C_1.a1.txt==='🎤 (áudio sem fala)'&&A.db.hist.C_1.a1.tr===1,'áudio sem fala'); }
// 6) outra rodada em andamento
{ const A=amb({db:base()}); A.cache.trn_rodando='1'; A.run(); ok(A.log.length===0,'com outra rodada em andamento, não roda'); }
// 7) teto por rodada
{ const db=base(); for(let i=0;i<30;i++){ db.hist.C_1['x'+i]={de:'c',em:agora,txt:'[audio]',loja:'CORONEL'}; db.audio_fila.CORONEL['x'+i]={K:'C_1',mid:'x'+i,em:agora}; }
  const A=amb({db}); A.run(); ok(A.log.filter(x=>/generativelanguage/.test(x.u)).length<=12,'no máximo 12 áudios por rodada'); }
console.log('OK',OK,'FALHAS',F.length); process.exit(F.length?1:0);
