// Teste do redator novo no script do Google (ação redigir2), fora do Google: serviços falsos em memória.
// Uso: node dev/agente/gs_teste.js
const fs=require('fs'), vm=require('vm'), path=require('path'); let OK=0, F=[]; const ok=(c,m)=>{ if(c) OK++; else { F.push(m); console.log('  ✗',m); } };
function amb(roteiro){ const props={ANTHROPIC_KEY:'sk-teste'}, log=[], alertas=[]; let rodada=0;
  const resp=(cod,j)=>({getResponseCode:()=>cod,getContentText:()=>JSON.stringify(j)});
  const sb={console:{log(){},error(){}},JSON,Date,Math,String,Array,Object,parseInt,parseFloat,RegExp,Error,
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]==null?null:props[k],setProperty:(k,v)=>{props[k]=String(v);},deleteProperty:k=>{delete props[k];},getKeys:()=>Object.keys(props)})},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}, CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},
    ContentService:{createTextOutput:t=>({t,setMimeType(){ return this; }}),MimeType:{JSON:'json'}},
    Utilities:{formatDate:(d,tz,f)=>f==='HH:mm'?'10:00':'2026-12-17',sleep(){}} , ScriptApp:{getOAuthToken:()=>'tok'},
    UrlFetchApp:{fetch:(u,o)=>{ log.push({u,o}); return resp(200,{}); }, fetchAll:reqs=>{ const r=rodada++; log.push({all:reqs.map(q=>JSON.parse(q.payload)),r}); return reqs.map((q,i)=>roteiro(r,i,JSON.parse(q.payload))); }}};
  vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(__dirname,'../../funcoes-nuvem/apps-script/Codigo.gs'),'utf8')+"\nfunction alertar_(a,b){ __al.push(a+': '+b); }",Object.assign(sb,{__al:alertas}));
  return {sb,props,log,alertas,resp,run:b=>JSON.parse(vm.runInContext('redator2_('+JSON.stringify(b)+',false).t',sb))}; }
const txt=t=>({content:[{type:'thinking',thinking:''},{type:'text',text:/<msg>/.test(t)||/^SEM:/.test(t)?t.replace(/^SEM:/,''):'<msg>'+t+'</msg>'}],stop_reason:'end_turn',usage:{input_tokens:900,output_tokens:60,cache_read_input_tokens:100}});
const ficha=(i,x)=>Object.assign({fecho:'Termine assim.',evitar:'número por extenso (dois)',id:'COD:00100'+i+'_dia_repor',v:2,nome:'Ana',loja:'Rei do Gado Coronel',atendente:'Jay',objetivo:'repor',objetivoTxt:'Hora de repor',linha:'Dia a dia',diaHojeNome:'quinta',abordagemTxt:'Lembre do produto e diga o preço com a marca [preço].',comeco:'Comece pelo produto.',perfil:'cliente fiel',tratamento:'próximo',produtos:[{nome:'patinho moído',temPreco:true,marcaPreco:'[preço]'},{nome:'frango',temPreco:true,marcaPreco:'R$ 10'}],jaRecebeu:['Vai precisar do patinho? Está R$ 72,90. Ligue (24) 99999-1234']},x||{});
// 1. tudo certo
{ const A=amb((r,i,p)=>A.resp(200,txt('O patinho moído está [preço]. Vai querer essa semana?'))); const j=A.run({acao:'redigir2',dia:'2026-12-17',raiz:'cesta_rei_do_gado',itens:[ficha(1),ficha(2),ficha(3)]});
  const p0=A.log.find(x=>x.all).all[0], f0=JSON.parse(p0.messages[0].content);
  ok(j.ok&&j.v===2&&Object.keys(j.textos).length===3&&j.modelo==='claude-haiku-5-5','3 clientes, 3 textos, Opus 5.5 ('+JSON.stringify(j).slice(0,200)+')');
  ok(p0.model==='claude-haiku-5-5'&&p0.thinking&&p0.thinking.type==='disabled'&&p0.temperature===undefined&&p0.output_config&&p0.output_config.effort==='low'&&Array.isArray(p0.system)&&p0.system[0].cache_control,'chamada do Opus: sem thinking, sem temperature, esforço baixo, manual em cache');
  ok(A.log.find(x=>x.all).all.length===3&&p0.messages.length===1,'um cliente por chamada, em paralelo');
  ok(f0.nome===undefined&&f0.loja===undefined&&f0.atendente===undefined&&f0.diaHojeNome===undefined,'a ficha não leva nome, loja, atendente nem dia (a IA não tem como escrever errado)');
  ok(!/R\$|99999/.test(p0.messages[0].content)&&f0.produtos[0].marcaPreco==='[preço]'&&f0.produtos[1].marcaPreco===undefined,'ficha sem valor nem telefone; marca de preço só no formato certo ('+JSON.stringify(f0.produtos)+')');
  ok(A.props['uso_2026-12-17']==='3'&&/claude-haiku-5-5/.test(A.props['tok2_2026-12-17']),'limite do dia contado (3) e tokens somados para medir o custo ('+A.props['tok2_2026-12-17']+')');
  const g=A.log.find(x=>x.u&&/redacao/.test(x.u)); ok(g&&/"v":2/.test(g.o.payload)&&/redacao\/2026-12-17/.test(g.u),'texto gravado em redacao/{dia} com v:2'); }
// 2. 400 em tudo na 1ª rodada (campo opcional recusado) = repete sem os opcionais
{ const A=amb((r,i,p)=>r===0?A.resp(400,{error:{message:'output_config'}}):A.resp(200,txt('Vai querer o patinho moído essa semana?'))); const j=A.run({acao:'redigir2',dia:'2026-12-17',itens:[ficha(1),ficha(2)]}); const al=A.log.filter(x=>x.all);
  ok(j.ok&&Object.keys(j.textos).length===2&&al.length===2&&!al[1].all[0].output_config&&typeof al[1].all[0].system==='string'&&al[1].all[0].model==='claude-haiku-5-5','400 na 1ª rodada: 2ª rodada no mesmo modelo, sem campos opcionais'); }
// 3. principal fora (529 duas vezes) = Sonnet 5.5 de reserva, com o pensamento do jeito que ele aceita
{ const A=amb((r,i,p)=>/haiku/.test(p.model)?A.resp(529,{}):A.resp(200,txt('Vai querer o patinho moído essa semana?'))); const j=A.run({acao:'redigir2',dia:'2026-12-17',itens:[ficha(1),ficha(2)]}); const al=A.log.filter(x=>x.all), s=al[2]&&al[2].all[0];
  ok(j.ok&&j.modelo==='claude-sonnet-5-5'&&al.length===3&&s.model==='claude-sonnet-5-5'&&s.thinking&&s.thinking.type==='between_tools','Opus fora do ar: Sonnet 5.5 escreve ('+JSON.stringify(j).slice(0,160)+')'); ok(!A.alertas.length,'sem alerta quando a reserva resolveu'); }
// 4. um cliente sem texto (recusa) na 1ª rodada = só ele é pedido de novo
{ const A=amb((r,i,p)=>r===0&&i===1?A.resp(200,{content:[],stop_reason:'refusal'}):A.resp(200,txt('Vai querer o patinho moído essa semana?'))); const j=A.run({acao:'redigir2',dia:'2026-12-17',itens:[ficha(1),ficha(2),ficha(3)]}); const al=A.log.filter(x=>x.all);
  ok(j.ok&&Object.keys(j.textos).length===3&&al[1].all.length===1,'cliente que ficou sem texto é pedido de novo sozinho'); }
// 5. chave recusada = erro na hora, limite devolvido
{ const A=amb((r,i,p)=>A.resp(401,{})); const j=A.run({acao:'redigir2',dia:'2026-12-17',itens:[ficha(1),ficha(2)]}); ok(j.erro==='IA respondeu 401'&&A.props['uso_2026-12-17']==='0'&&A.log.filter(x=>x.all).length===1,'chave recusada: para na hora e devolve o limite ('+JSON.stringify(j)+')'); }
// 6. tudo fora = erro passageiro + alerta, limite devolvido
{ const A=amb((r,i,p)=>A.resp(529,{})); const j=A.run({acao:'redigir2',dia:'2026-12-17',itens:[ficha(1)]}); ok(/IA respondeu 529/.test(j.erro)&&A.props['uso_2026-12-17']==='0'&&A.alertas.length===1&&A.log.filter(x=>x.all).length===4,'os dois modelos fora: 4 tentativas, erro passageiro e alerta ('+JSON.stringify(j)+')'); }
// 7. texto com aspas, quebra de linha e gigante
{ const A=amb((r,i,p)=>A.resp(200,txt(/001001/.test(p.messages[0].content)?'"O patinho moído está [preço].\nVai querer?"':'x'.repeat(400)))); const j=A.run({acao:'redigir2',dia:'2026-12-17',itens:[ficha(1),ficha(2)]}); ok(j.textos['COD:001001_dia_repor']==='O patinho moído está [preço]. Vai querer?'&&!j.textos['COD:001002_dia_repor'],'aspas e quebra de linha limpas; texto gigante descartado'); }
// 8. mais de 12 = só 12; id ruim fora; o redator antigo continua existindo
{ const A=amb((r,i,p)=>A.resp(200,txt('Vai querer o patinho moído essa semana?'))); const its=[]; for(let i=10;i<25;i++) its.push(ficha(i)); its[0].id='a/b'; const j=A.run({acao:'redigir2',dia:'2026-12-17',itens:its}); ok(Object.keys(j.textos).length===11,'no máximo 12 por chamada e id inválido fora ('+Object.keys(j.textos).length+')');
  ok(vm.runInContext('typeof redator_==="function"&&typeof REGRAS_IA==="string"&&/redigir2/.test(String(redator_))',A.sb),'redator antigo (ação redigir) continua no script'); }
// 9. só vale o que vem dentro de <msg></msg>, uma vez só: rascunho, correção em inglês ou falta da marca = sem texto (é pedido de novo)
{ const T={1:'SEM:Vai querer o patinho moído essa semana?',2:'<msg>Que tal o patinho?</msg> Wait, "que tal" is banned. Fix. <msg>Vai querer o patinho moído?</msg>',3:'Pensei assim. <msg>Vai querer o patinho moído essa semana?</msg>',4:'<msg>O patinho. Wait, fix: Vai querer o patinho moído?</msg>'};
  const A=amb((r,i,p)=>{ const m=/00100(\d)/.exec(p.messages[0].content); return A.resp(200,txt(T[m[1]])); }); const j=A.run({acao:'redigir2',dia:'2026-12-17',itens:[ficha(1),ficha(2),ficha(3),ficha(4)]});
  ok(Object.keys(j.textos).length===1&&j.textos['COD:001003_dia_repor']==='Vai querer o patinho moído essa semana?','só o texto dentro de uma única marca <msg> serve ('+JSON.stringify(j.textos)+')');
  const f=JSON.parse(A.log.filter(x=>x.all)[0].all[0].messages[0].content); ok(f.fecho==='Termine assim.'&&f.evitar==='número por extenso (dois)'&&!f.abId,'ficha leva o fecho e o motivo da recusa anterior'); }
console.log('\nSCRIPT redigir2:',OK,'ok,',F.length,'falha(s)'); if(F.length) process.exit(1);
