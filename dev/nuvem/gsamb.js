// Script do Google rodando fora do Google: o Codigo.gs real com serviços falsos (UrlFetchApp ligado ao Firebase falso e a uma Uazapi falsa).
const fs=require('fs'), vm=require('vm'), path=require('path');
function criar(F,o){ o=o||{}; const props={}, cache={}, trig=[], uaz={envios:[],status:200,conectado:true,resp:null,chamadas:0}; let agora=o.agora||Date.now();
  const RealDate=Date; class D extends RealDate{ constructor(...a){ if(a.length) super(...a); else super(agora); } static now(){ return agora; } }
  const fmt=(d,tz,f)=>{ const p={}; new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',weekday:'short'}).formatToParts(new RealDate(d.getTime())).forEach(x=>p[x.type]=x.value);
    const dow={Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6,Sun:7}[p.weekday];
    return f.replace('yyyy',p.year).replace('MM',p.month).replace('dd',p.day).replace('HH',p.hour).replace('mm',p.minute).replace(/^H$/,String(+p.hour)).replace(/^m$/,String(+p.minute)).replace(/^u$/,String(dow)); };
  const resp=(cod,txt,hdr)=>({getResponseCode:()=>cod,getContentText:()=>txt,getHeaders:()=>hdr||{}});
  const uazResp=(u,op)=>{ uaz.chamadas++; const pth=new URL(u).pathname; if(/instance\/status/.test(pth)) return uaz.status!==200?resp(uaz.status,'{}'):resp(200,JSON.stringify({instance:{status:uaz.conectado?'connected':'disconnected'}}));
    const b=JSON.parse(op.payload||'{}'); if(uaz.resp){ const r=uaz.resp; uaz.resp=null; if(r.erro) throw new Error(r.erro); return resp(r.cod,JSON.stringify(r.j||{})); }
    uaz.envios.push({u,b,tok:op.headers&&op.headers.token}); return resp(200,JSON.stringify({messageid:'M'+uaz.envios.length,chatid:b.number+'@s.whatsapp.net'})); };
  const busca=(u,op)=>{ op=op||{}; if(u.indexOf(F.FB||'https://rei-do-gado')===0||/firebaseio\.com/.test(u)){ const r=F.req({m:op.method||'get',url:u,hdr:op.headers||{},body:op.payload}); return resp(r.cod,r.body,{ETag:r.et||'null_etag'}); } return uazResp(u,op); };
  const sb={console:{log(...a){ if(o.log) console.log(...a); },error(...a){ if(o.log) console.log('ERR',...a); }},JSON,Date:D,Math,String,Array,Object,parseInt,parseFloat,RegExp,Error,isNaN,
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]==null?null:props[k],setProperty:(k,v)=>{props[k]=String(v);},deleteProperty:k=>{delete props[k];},getKeys:()=>Object.keys(props)})},
    LockService:{getScriptLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}}),getUserLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}})}, CacheService:{getScriptCache:()=>({get:k=>{ const x=cache[k]; return x&&x.ate>agora?x.v:null; },put:(k,v,ttl)=>{cache[k]={v:String(v),ate:agora+(ttl||600)*1000};},remove:k=>{delete cache[k];}})},
    ContentService:{createTextOutput:t=>({t,setMimeType(){ return this; }}),MimeType:{JSON:'json'}},
    Utilities:{formatDate:fmt,sleep(){},getUuid:()=>'u'+Math.random()}, ScriptApp:{getOAuthToken:()=>'tokdono',getProjectTriggers:()=>trig.slice(),deleteTrigger:t=>{ const i=trig.indexOf(t); if(i>=0) trig.splice(i,1); },
      newTrigger:fn=>({timeBased:()=>({everyMinutes:n=>({create:()=>{ trig.push({getHandlerFunction:()=>fn,n}); }})})})},
    UrlFetchApp:{fetch:(u,op)=>busca(u,op),fetchAll:reqs=>reqs.map(q=>{ const u=q.url; const c=Object.assign({},q); delete c.url; return busca(u,c); })}};
  vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(__dirname,'../../funcoes-nuvem/apps-script/Codigo.gs'),'utf8'),sb);
  return {sb,props,trig,uaz,cache,setAgora:t=>{ agora=t; },agora:()=>agora}; }
module.exports={criar};
