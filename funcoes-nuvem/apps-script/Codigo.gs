// Cesta Rei do Gado — leitura na nuvem (Google Apps Script, grátis).
// Recebe o webhook da Uazapi de cada loja e guarda a mensagem para a Cesta ler.
// Faz o mesmo que a antiga função cestaEntrada: não envia nada, não guarda o token da Uazapi,
// ignora grupos e o que não for mensagem. Grava no banco do projeto "Cesta Rei do Gado".
var DB = 'https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com';
var RAIZ = 'cesta_rei_do_gado';
var LOJAS = ['CORONEL', 'CORREAS', 'BINGEN'];

function chaveTempo_() {
  var t = Date.now().toString(36); while (t.length < 9) t = '0' + t;
  return t + Math.random().toString(36).slice(2, 6);
}
function fb_(metodo, caminho, corpo) {
  var url = DB + '/' + RAIZ + (caminho ? '/' + caminho : '') + '.json?access_token=' + ScriptApp.getOAuthToken();
  var op = { method: metodo, muteHttpExceptions: true };
  if (corpo !== undefined) { op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
  var r = UrlFetchApp.fetch(url, op);
  if (r.getResponseCode() >= 300) throw new Error('banco respondeu ' + r.getResponseCode());
  return JSON.parse(r.getContentText() || 'null');
}
function chaveDa_(loja) {
  var cache = CacheService.getScriptCache(), v = cache.get('k_' + loja);
  if (v) return v;
  v = fb_('get', 'config/entradaChave/' + loja);
  if (v) cache.put('k_' + loja, String(v), 60);
  return v;
}
function igual_(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function resp_(t) { return ContentService.createTextOutput(t); }

function doPost(e) {
  // v5.18: o redator da Cesta manda {acao:'redigir'|'status', token, itens}. O webhook da Uazapi nunca manda "acao".
  var corpoR = null;
  try { corpoR = JSON.parse((e && e.postData && e.postData.contents) || ''); } catch (x) { corpoR = null; }
  if (corpoR && typeof corpoR === 'object' && !Array.isArray(corpoR) && typeof corpoR.acao === 'string') return /^(criarUsuario|tirarUsuario)$/.test(corpoR.acao) ? usuarios_(corpoR) : redator_(corpoR);
  try {
    var p = (e && e.parameter) || {};
    var loja = String(p.loja || '').toUpperCase(), k = String(p.k || '');
    if (LOJAS.indexOf(loja) < 0 || k.length < 24) return resp_('não');
    var certa = chaveDa_(loja);
    if (!certa || !igual_(certa, k)) return resp_('não');
    var b = null; try { b = JSON.parse((e.postData && e.postData.contents) || ''); } catch (x) { b = null; }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return resp_('sem corpo');
    delete b.token; delete b.Token; delete b.apikey; delete b.BaseUrl;
    var tipo = String(b.EventType || b.type || '');
    if (!/^messages$/i.test(tipo)) return resp_('ignorado');
    var m = b.message || {}, ch = b.chat || {};
    var jid = String(m.chatid || m.wa_chatid || ch.wa_chatid || '');
    if (m.isGroup || ch.wa_isGroup || /@g\.us$/.test(jid)) return resp_('grupo');
    var txt = JSON.stringify(b);
    if (txt.length > 200000) return resp_('grande');
    var id = chaveTempo_(), agora = new Date().toISOString(), up = {};
    up['entrada/' + loja + '/' + id] = { em: agora, ev: txt };
    up['eventos/' + chaveTempo_()] = { t: 'entrada', loja: loja, id: id, pc: 'nuvem', em: agora };
    fb_('patch', '', up);
    return resp_('ok');
  } catch (err) {
    console.error('cestaEntrada', err && err.message);
    return resp_('erro');
  }
}
function doGet() { return resp_('Cesta Rei do Gado — leitura na nuvem ativa'); }

// Para conferir o acesso ao banco pelo editor (Executar → testarAcesso): mostra quais lojas têm chave.
function testarAcesso() { LOJAS.forEach(function (l) { console.log(l, !!chaveDa_(l) ? 'chave ok' : 'SEM CHAVE'); }); }


// ======================= v5.18 (06/12/2026): REDATOR DAS MENSAGENS COM IA =======================
// A Cesta manda só o mínimo de cada cliente (primeiro nome, loja, quem atende, objetivo, linha, os produtos que o motor já liberou,
// dias/ritmo, recusas, preferências e até 3 mensagens curtas). A IA devolve só o MEIO de cada mensagem; a Cesta põe saudação,
// assinatura e SAIR e passa tudo pelo revisor (barrado = texto fixo). A chave fica nas Propriedades do script (ANTHROPIC_KEY),
// nunca no navegador nem no GitHub. Quem chama precisa estar logado na Cesta com um usuário @reidogado.com.br.
var CHAVE_PUBLICA = 'AIzaSyDvyJR5l2o1N4Qjbhlw-P20YNWrTTWHXHI'; // a mesma "AUTH_KEY" (pública) do app web da Cesta
var DOMINIO = '@reidogado.com.br';
var MODELO_PADRAO = 'claude-haiku-5-5';
var LIMITE_DIA_PADRAO = 1500, MAX_POR_CHAMADA = 25;

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hoje_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }

// confere o login da Cesta (Firebase Auth): accounts:lookup com a chave pública; guarda 10 min por token
// sem rede: o token precisa ser do projeto da Cesta, não vencido e com e-mail do domínio (senão nem consulta o Google)
var PROJETO = 'rei-do-gado-catalogo-2026';
function jwtOk_(tok) {
  try {
    var p = String(tok).split('.'); if (p.length !== 3) return false;
    var b = p[1].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
    var j = JSON.parse(Utilities.newBlob(Utilities.base64Decode(b)).getDataAsString());
    return j.aud === PROJETO && j.iss === 'https://securetoken.google.com/' + PROJETO && +j.exp * 1000 > Date.now() && String(j.email || '').toLowerCase().slice(-DOMINIO.length) === DOMINIO;
  } catch (e) { return false; }
}
// contador no CacheService (não precisa ser exato); devolve o valor depois de somar
function contar_(k, ttl) { var c = CacheService.getScriptCache(), v = (parseInt(c.get(k), 10) || 0) + 1; c.put(k, String(v), ttl); return v; }
// teto das chamadas do redator: por minuto, por hora e de consultas de login por dia (a cota de UrlFetch é a mesma da leitura do WhatsApp)
var MAX_MIN = 20, MAX_HORA = 200, MAX_LOOKUP_DIA = 1500;
function ocupado_() {
  var ag = new Date(), m = Utilities.formatDate(ag, 'America/Sao_Paulo', 'yyyyMMddHHmm'), h = m.slice(0, 10);
  return contar_('rl_m_' + m, 120) > MAX_MIN || contar_('rl_h_' + h, 3700) > MAX_HORA;
}
// o nome do login precisa estar cadastrado em usuarios/{nome} da Cesta (lido com o acesso do dono do script; 5 min de cache)
function usuarioCadastrado_(email) {
  var nome = String(email).slice(0, -DOMINIO.length).toLowerCase(); if (!/^[a-z0-9._-]{2,40}$/.test(nome) || /[.#$\[\]\/]/.test(nome)) return false;
  var c = CacheService.getScriptCache(), v = c.get('us_' + nome); if (v) return v === '1';
  var u = null; try { u = fb_('get', 'usuarios/' + nome); } catch (e) { return false; }
  var ok = !!(u && typeof u === 'object'); c.put('us_' + nome, ok ? '1' : '0', 300); return ok;
}
function emailDoToken_(tok) {
  if (!tok || String(tok).length < 100 || !jwtOk_(tok)) return '';
  var h = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(tok))).slice(0, 40);
  var cache = CacheService.getScriptCache(), v = cache.get('tk_' + h);
  if (v) return v === '-' ? '' : v;
  if (contar_('lk_' + hoje_(), 21600) > MAX_LOOKUP_DIA) return '';
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + CHAVE_PUBLICA,
    { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: String(tok) }), muteHttpExceptions: true });
  var em = '';
  if (r.getResponseCode() === 200) { var j = JSON.parse(r.getContentText() || '{}'), us = j.users && j.users[0]; if (us && !us.disabled) em = String(us.email || '').toLowerCase(); }
  cache.put('tk_' + h, em || '-', 300);
  return em;
}
var LIMITE_TESTE = 100; // a versão de teste da Cesta tem um limite à parte
function limiteDia_(t) { if (t) return LIMITE_TESTE; var v = parseInt(prop_('LIMITE_DIA'), 10); return v > 0 ? v : LIMITE_DIA_PADRAO; }
function chaveUso_(t) { return (t ? 'usoT_' : 'uso_') + hoje_(); }
function usoHoje_(t) { return parseInt(prop_(chaveUso_(t)), 10) || 0; }
// reserva n mensagens do limite do dia (com trava, para dois computadores ao mesmo tempo); devolve false se passar
function reservar_(n, t) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var pr = PropertiesService.getScriptProperties(), k = chaveUso_(t), u = parseInt(pr.getProperty(k), 10) || 0;
    if (u + n > limiteDia_(t)) return false;
    pr.setProperty(k, String(u + n));
    // apaga contadores de dias antigos (fica só a última semana)
    var lim = Utilities.formatDate(new Date(Date.now() - 7 * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
    pr.getKeys().forEach(function (x) { var m = /^usoT?_(\d{4}-\d{2}-\d{2})$/.exec(x); if (m && m[1] < lim) pr.deleteProperty(x); });
    return true;
  } finally { lock.releaseLock(); }
}
function devolver_(n, t) {
  if (!(n > 0)) return;
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { var pr = PropertiesService.getScriptProperties(), k = chaveUso_(t), u = parseInt(pr.getProperty(k), 10) || 0; pr.setProperty(k, String(Math.max(0, u - n))); }
  finally { lock.releaseLock(); }
}

var REGRAS_IA = [
  'Você escreve mensagens de WhatsApp para clientes do Rei do Gado, um açougue de bairro em Petrópolis (RJ), com três lojas: Rei do Gado Coronel, Rei do Gado Correas e Rei do Gado Bingen.',
  'Escreva em português do Brasil, com acentos certos, no tom de um(a) atendente de açougue de bairro: simples, próximo, educado, sem exagero e sem parecer propaganda.',
  'Você escreve SÓ O MEIO da mensagem. A Cesta já coloca a saudação com o nome ("Bom dia, Ana!"), a assinatura ("Nome · Rei do Gado Loja") e a linha do SAIR. Por isso: NÃO comece com bom dia/boa tarde/oi/olá, NÃO escreva o nome do cliente, NÃO assine, NÃO escreva o nome de quem atende, NÃO escreva SAIR.',
  'Cada texto: no máximo 140 caracteres (nunca mais de 170), uma pergunta só, no máximo 1 emoji (de preferência nenhum).',
  'Produtos: cite SOMENTE os produtos da lista "produtos" daquele cliente, com o nome como está ali (pode escrever em letras minúsculas). Nunca cite outro produto, outro corte, bebida, carvão ou acompanhamento que não esteja na lista. Em "repor" e "voltar" cite os 2 produtos da lista quando houver 2 (vendem mais que 1); nos outros, 1. Nunca liste 3.',
  'Estilo (dados reais do Rei do Gado, 06/12): convite ("Que tal…", "Bora de…", "Hoje combina com…") tem 28% de resposta e 24% de compra; "faz um tempinho", "sentimos sua falta" e "está tudo bem?" têm 17% e 11%. Escreva SEMPRE como convite para comprar, nunca como cobrança de sumiço.',
  'Dia: "diaHojeNome" é o dia de hoje. Se "hojeEhODia" for true, hoje é o dia em que o cliente costuma comprar ("diaHabitual"): aproveite ("Hoje combina com…", "Que tal o patinho hoje?"). Pode usar "hoje" e o dia de hoje; nunca outro dia da semana.',
  'Objetivos: "repor" = convite para o produto de sempre (ex.: "Que tal o patinho e o frango essa semana?", "Hoje combina com o filé mignon. Vai querer?"). "voltar" = o cliente está de 30 a 90 dias sem comprar: convite com o produto de sempre, como se fosse um dia normal (ex.: "Que tal o patinho pro almoço da semana?"); nunca diga que ele sumiu, que faz tempo ou que sentimos falta. No "voltar" também funciona muito bem (26% de resposta) só um cumprimento caloroso do dia, sem empurrar produto: "Passando para desejar uma excelente sexta-feira! Tudo certo com você?" (use só o dia de hoje). "boasvindas" = agradeça a primeira compra e sugira 1 produto da lista para a próxima. "apresentar" = o cliente compra de outra linha; apresente a linha indicada com 1 produto de entrada, citando o PRODUTO ANTES da linha (ex.: "Que tal provar a kafta? Também trabalhamos com produtos para o dia a dia."). Nunca use a palavra "carne" ou "carnes" (o revisor da Cesta barra). "posvenda" = pergunte o que achou do produto da última compra. "convite" (só hambúrguer, regra do dono 06/12) = hambúrguer é consumo do dia: a pessoa compra para fazer hoje em casa. Dê vontade de fazer hambúrguer em casa HOJE com o hambúrguer da lista (escreva o nome completo como está na lista, ex.: "o hambúrguer de picanha", nunca só "o de picanha") (pode citar o complemento da lista: pão brioche, cheddar, bacon). Pode usar "hoje", "hoje à noite" e o dia de hoje (ex.: "Sexta pede hambúrguer!"). Nunca fale em repor, acabando, "ainda tem" nem rotina.',
  'Proibido em TODOS os objetivos (regra do dono, 06/12): oferecer separar, reservar ou guardar ("quer que eu separe", "posso deixar separado", "eu separo", "reservo pra você"); dizer há quantos dias foi a compra, quanto tempo o cliente está sem comprar ou de quantos em quantos dias ele compra (nada de "faz 21 dias", "a cada 15 dias" ou qualquer número de dias). Proibido também: as palavras fresco, fresca, fresquinho, fresquinha; anunciar chegada ("chegou", "chegaram", "recebemos", "acabamos de receber", "lote novo", "acabou de chegar", "veio hoje"); oferecer preparo, corte, moído, bife, tiras, cubos, tempero ou "do jeito que você gosta"; prometer preço, desconto, promoção, frete, entrega grátis, brinde, prazo, horário ou qualquer condição; inventar serviço que a loja não faz; números de telefone, valores e links.',
  'Se escrever o nome da loja, escreva sempre completo: "Rei do Gado Coronel", "Rei do Gado Correas" ou "Rei do Gado Bingen" (nunca só "Coronel").',
  'Respeite "recusas" (nunca ofereça esses produtos) e use "preferencias" e "ultimasMensagens" só para acertar o tom (nunca copie o que o cliente escreveu, nunca fale de reclamação).',
  'Varie o jeito de escrever entre os clientes; não repita a mesma frase para todos.',
  'Fale só da linha do cliente: não cite churrasco, brasa, grelha, espeto ou hambúrguer se a linha não for essa; nunca cite outra loja, outro dia da semana que não o de hoje, horário, entrega, pagamento ou desculpas.',
  'Cada cliente pode trazer "exemplos": frases reais da equipe que tiveram resposta ou compra, para a mesma linha e objetivo. Use o jeito delas (troque [produto] pelo produto da lista, nunca escreva [produto]); não copie a frase inteira para todos.',
  'Responda APENAS com um objeto JSON válido, sem comentários e sem texto antes ou depois: {"<id>": "<texto>", ...}, com uma chave para cada id recebido.'
].join('\n');

// frases reais da equipe que tiveram resposta (contatos de 01/11 a 06/12/2026), para o tom; o produto de cada uma é só exemplo
var EXEMPLOS_IA = [
  'repor: Que tal o filé mignon e o patinho essa semana?',
  'repor: Hoje combina com o frango para estrogonofe. Vai querer?',
  'repor: Lembrei de você! Que tal a sobrecoxa pro almoço da semana?',
  'repor (churrasco): Que tal a picanha e o pão de alho pro churrasco?',
  'voltar: Que tal o patinho e o filé de frango essa semana?',
  'voltar: Bora de alcatra essa semana? É só me responder aqui.',
  'voltar: Passando para desejar uma excelente sexta-feira! Tudo certo com você?',
  'voltar (churrasco): Hoje pede churrasco! Que tal o contra grill?',
  'posvenda: Com os cortes que levou, estava tudo certo?',
  'posvenda: Passando para saber se a sua última compra estava boa.',
  'boasvindas: Que bom ter você com a gente! Na próxima, vale provar o contra grill.',
  'boasvindas: Agradecemos a preferência! Na próxima, que tal provar a alcatra?',
  'apresentar: Já provou a picanha? Também trabalhamos com produtos para churrasco.',
  'convite: Sexta pede hambúrguer! Que tal o hambúrguer de fraldinha com bacon hoje à noite?',
  'convite: Hambúrguer em casa hoje? O hambúrguer de costela Angus com pão brioche fica completo.',
  'convite: Bateu vontade de hambúrguer? Hoje combina com o hambúrguer de picanha.'
].join('\n');

function sistemaIA_() { return REGRAS_IA + '\n\nExemplos reais da equipe (tom; o produto de cada um é só exemplo):\n' + EXEMPLOS_IA; }

// limpa o que vai para a IA (só os campos esperados; nada de telefone nem valores)
// v5.21 (14/12): o id ("COD:001000045_dia_voltar") NUNCA passa pelo filtro de telefone (s): com código de 9 dígitos ele virava
// "COD:_dia_voltar", todos os clientes ficavam com o mesmo id e a IA não escrevia para ninguém. Só aceita o formato do id.
function idOk_(v) { v = String(v == null ? '' : v); return /^[A-Za-z0-9:_~-]{1,120}$/.test(v) ? v : ''; }
function limpar_(it) {
  var s = function (v, n) { return String(v == null ? '' : v).replace(/R\$\s*[\d.,]+/gi, '').replace(/\d[\d\s().-]{6,}\d/g, '').slice(0, n || 80); };
  return {
    id: idOk_(it.id), nome: s(it.nome, 30), loja: s(it.loja, 40), atendente: s(it.atendente, 30), objetivo: s(it.objetivo, 20), objetivoTxt: s(it.objetivoTxt, 60), linha: s(it.linha, 30),
    // 06/12: sem números de dias no brief (a mensagem nunca diz há quantos dias foi a compra nem o ritmo do cliente)
    diaHoje: s(it.diaHoje, 10), diaHojeNome: s(it.diaHojeNome, 10), diaHabitual: s(it.diaHabitual, 30), hojeEhODia: !!it.hojeEhODia,
    exemplos: (Array.isArray(it.exemplos) ? it.exemplos : []).slice(0, 4).map(function (x) { return s(x, 140); }),
    produtos: (Array.isArray(it.produtos) ? it.produtos : []).slice(0, 2).map(function (p) { return { nome: s(p && p.nome, 50), novo: !!(p && p.novo) }; }),
    recusas: (Array.isArray(it.recusas) ? it.recusas : []).slice(0, 6).map(function (x) { return s(x, 40); }),
    preferencias: (Array.isArray(it.preferencias) ? it.preferencias : []).slice(0, 4).map(function (x) { return s(x, 60); }),
    ultimasMensagens: (Array.isArray(it.ultimasMensagens) ? it.ultimasMensagens : []).slice(-3).map(function (m) { return { de: m && m.de === 'cliente' ? 'cliente' : 'loja', txt: s(m && m.txt, 140) }; })
  };
}
function lerJSON_(t) { t = String(t || ''); var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) return null; try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; } }

var REVISOR_IA = [
  'Você é o revisor das mensagens de WhatsApp do Rei do Gado (açougue de bairro). Para cada id, confira o texto contra o brief e as regras abaixo.',
  'Reprove se o texto: cita produto, comida ou bebida que não está em "produtos" do brief (inclusive diminutivo, apelido ou genérico como cervejinha, uma gelada, cortes nobres);',
  'fala de preço, valor, desconto, promoção, condição, brinde, combo, quantidade, frete, entrega, pagamento, aplicativo, horário, dia (exceto "hoje", "hoje à noite" e o dia de hoje = diaHojeNome), prazo, urgência ("só hoje", "corre", "última chance") ou qualquer promessa;',
  'diz fresco/fresquinho/novinho, anuncia chegada ou novidade, oferece preparo/corte/moído/bife/tempero; cita número que não está no brief; tem saudação, nome do cliente, assinatura ou SAIR;',
  'cita outra loja que não a do brief; no "convite" fala de repor, acabando, "ainda tem" ou rotina; oferece separar, reservar ou guardar (em QUALQUER objetivo: "quer que eu separe", "posso deixar separado", "eu separo", "reservo"); diz há quantos dias foi a compra, quanto tempo está sem comprar ou de quantos em quantos dias o cliente compra; no objetivo "voltar" fala que o cliente sumiu, que faz tempo ou que sentimos falta, ou pede pedido/levar/te aguardando (convidar com o produto da lista é permitido); no "posvenda" oferece produto; fala de reclamação, desculpas ou problema; tem mais de uma pergunta; tem erro de português ou de gênero.',
  'Responda APENAS com JSON {"<id>": "ok"} ou {"<id>": "<motivo curto>"} para cada id recebido. Na dúvida, reprove.'
].join('\n');
// 2ª chamada: devolve {id: 'ok'|'motivo'} ou null se falhar
function revisarIA_(chave, modelo, itens, textos) {
  try {
    var pedido = itens.map(function (it) { return { id: it.id, objetivo: it.objetivo, loja: it.loja, linha: it.linha, diaHojeNome: it.diaHojeNome, produtos: it.produtos, recusas: it.recusas, texto: textos[it.id] }; });
    var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: modelo, thinking: { type: 'disabled' }, max_tokens: 40 * itens.length + 100, system: REVISOR_IA, messages: [{ role: 'user', content: JSON.stringify({ itens: pedido }) }] }) });
    if (r.getResponseCode() !== 200) return null;
    var j = JSON.parse(r.getContentText() || '{}'), txt = ((j.content || []).filter(function (c) { return c.type === 'text'; })[0] || {}).text || '';
    return lerJSON_(txt);
  } catch (e) { return null; }
}
function redator_(b) {
  var t = !!b.teste, n0 = 0, reservado = false;
  try {
    if (ocupado_()) return json_({ erro: 'ocupado' }); // antes de qualquer consulta (protege a cota da leitura do WhatsApp)
    var em = emailDoToken_(b.token);
    if (!em || em.slice(-DOMINIO.length) !== DOMINIO || !usuarioCadastrado_(em)) return json_({ erro: 'login' });
    var chave = prop_('ANTHROPIC_KEY');
    if (b.acao === 'status') return json_(chave ? { ok: true, chave: true, uso: usoHoje_(t), limite: limiteDia_(t), modelo: prop_('MODELO') || MODELO_PADRAO } : { erro: 'sem chave' });
    if (b.acao !== 'redigir') return json_({ erro: 'ação desconhecida' });
    if (!chave) return json_({ erro: 'sem chave' });
    var itens = (Array.isArray(b.itens) ? b.itens : []).slice(0, MAX_POR_CHAMADA).map(limpar_).filter(function (x) { return x.id && !/[.#$\[\]\/]/.test(x.id); });
    if (!itens.length) return json_({ ok: true, textos: {}, uso: usoHoje_(t), limite: limiteDia_(t) });
    n0 = itens.length; if (!reservar_(n0, t)) return json_({ erro: 'limite do dia', uso: usoHoje_(t), limite: limiteDia_(t) }); reservado = true;
    var modelo = prop_('MODELO') || MODELO_PADRAO, r;
    try {
      r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
        payload: JSON.stringify({ model: modelo, thinking: { type: 'disabled' }, max_tokens: 120 * itens.length + 200, system: sistemaIA_(),
          messages: [{ role: 'user', content: 'Escreva o meio da mensagem de cada cliente abaixo e devolva só o JSON {id: texto}.\n' + JSON.stringify({ itens: itens }) }] })
      });
    } catch (x) { devolver_(n0, t); return json_({ erro: 'IA fora do ar' }); }
    if (r.getResponseCode() !== 200) { devolver_(n0, t); console.error('anthropic', r.getResponseCode(), r.getContentText().slice(0, 300)); return json_({ erro: 'IA respondeu ' + r.getResponseCode() }); }
    var j = JSON.parse(r.getContentText() || '{}'), txt = ((j.content || []).filter(function (c) { return c.type === 'text'; })[0] || {}).text || '';
    var o = lerJSON_(txt) || {}, textos = {};
    itens.forEach(function (it) { var tx = o[it.id]; if (typeof tx === 'string' && tx.trim()) textos[it.id] = tx.trim().slice(0, 300); });
    var nT = Object.keys(textos).length; devolver_(n0 - nT, t); // o que a IA não devolveu (JSON cortado ou faltando id) volta para o limite
    // revisão final (I1b): 2ª chamada curta — a IA confere cada texto contra as regras e o brief; só volta o que ela aprovar. Falhou = nada da IA passa.
    var barrados = {};
    if (nT) {
      if (!reservar_(nT, t)) { return json_({ erro: 'limite do dia', uso: usoHoje_(t), limite: limiteDia_(t) }); }
      var ap = revisarIA_(chave, modelo, itens.filter(function (it) { return textos[it.id]; }), textos);
      if (!ap) { devolver_(nT, t); return json_({ erro: 'revisão da IA falhou' }); }
      Object.keys(textos).forEach(function (id) { var v = ap[id]; if (v !== 'ok') { barrados[id] = typeof v === 'string' && v ? v.slice(0, 120) : 'sem aprovação'; delete textos[id]; } });
      nT = Object.keys(textos).length;
    }
    // grava no banco da Cesta também: se o navegador desistir por tempo, ele relê daqui antes de pagar de novo
    var raiz = b.raiz === RAIZ + '/teste' ? RAIZ + '/teste' : RAIZ, dia = String(b.dia || '');
    if (nT && dia === hoje_()) { try { var up = {}, emt = new Date().toISOString(); Object.keys(textos).forEach(function (id) { up[id] = { t: textos[id], em: emt, pc: 'script', m: modelo }; });
      UrlFetchApp.fetch(DB + '/' + raiz + '/redacao/' + dia + '.json?access_token=' + ScriptApp.getOAuthToken(), { method: 'patch', contentType: 'application/json', payload: JSON.stringify(up), muteHttpExceptions: true }); } catch (x) { } }
    return json_({ ok: true, textos: textos, barrados: barrados, uso: usoHoje_(t), limite: limiteDia_(t), modelo: modelo });
  } catch (err) {
    if (reservado) try { devolver_(n0, t); } catch (x) { }
    console.error('redator', err && err.message);
    return json_({ erro: 'erro no script' });
  }
}

// Para conferir pelo editor (Executar → testarRedator): mostra se a chave está colada e o uso de hoje (não chama a IA).
function testarRedator() { console.log('chave:', prop_('ANTHROPIC_KEY') ? 'ok' : 'FALTA', '· uso hoje:', usoHoje_(false), 'de', limiteDia_(false), '· modelo:', prop_('MODELO') || MODELO_PADRAO); }


// ======================= CADASTRO FECHADO (06/12/2026, autorizado pelo Marcelo) =======================
// Só o administrador cria usuários (pela Cesta → Ajustes → Conta, que chama este script) e o banco só abre para quem está em
// cesta_rei_do_gado/acesso/{uid}. fecharCadastro() roda UMA vez pelo editor; voltarCadastro() desfaz em emergência.
var IT = 'https://identitytoolkit.googleapis.com';
var REGRA_ACESSO = "root.child('cesta_rei_do_gado/acesso/'+auth.uid).exists()";

// chamada às APIs de administrador do Google com o acesso do dono do script (a cota vai para o projeto da Cesta)
function gapi_(metodo, url, corpo) {
  var op = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROJETO } };
  if (corpo !== undefined) { op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
  var r = UrlFetchApp.fetch(url, op), c = r.getResponseCode(), t = r.getContentText(), j = null;
  try { j = JSON.parse(t || 'null'); } catch (e) { j = null; }
  if (c >= 300) { var m = (j && j.error && j.error.message) || String(t).slice(0, 200); var er = new Error('Google respondeu ' + c + ': ' + m); er.msg = m; er.codigo = c; throw er; }
  return j;
}
function contasAuth_() {
  var out = [], tk = '';
  do {
    var j = gapi_('get', IT + '/v1/projects/' + PROJETO + '/accounts:batchGet?maxResults=500' + (tk ? '&nextPageToken=' + encodeURIComponent(tk) : ''));
    ((j && j.users) || []).forEach(function (u) { out.push(u); }); tk = (j && j.nextPageToken) || '';
  } while (tk);
  return out;
}
function nomeDoEmail_(em) { em = String(em || '').toLowerCase(); return em.slice(-DOMINIO.length) === DOMINIO ? em.slice(0, -DOMINIO.length) : ''; }
function lerRegras_() {
  var r = UrlFetchApp.fetch(DB + '/.settings/rules.json?access_token=' + ScriptApp.getOAuthToken(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('não consegui ler as regras do banco (' + r.getResponseCode() + ')');
  return r.getContentText();
}
function gravarRegras_(texto) {
  var r = UrlFetchApp.fetch(DB + '/.settings/rules.json?access_token=' + ScriptApp.getOAuthToken(), { method: 'put', contentType: 'application/json', payload: texto, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('o banco recusou as regras novas (' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 200));
}
// tira comentários // e /* */ fora de textos (as regras do Firebase aceitam comentários)
function semComentarios_(t) {
  var o = '', i = 0, n = t.length, str = null;
  while (i < n) {
    var ch = t[i], nx = t[i + 1];
    if (str) { o += ch; if (ch === '\\') { o += nx || ''; i += 2; continue; } if (ch === str) str = null; i++; continue; }
    if (ch === '"' || ch === "'") { str = ch; o += ch; i++; continue; }
    if (ch === '/' && nx === '/') { while (i < n && t[i] !== '\n') i++; continue; }
    if (ch === '/' && nx === '*') { i += 2; while (i < n && !(t[i] === '*' && t[i + 1] === '/')) i++; i += 2; continue; }
    o += ch; i++;
  }
  return o;
}
// cada ".read"/".write" que libera alguma coisa passa a exigir também o acesso (true → só acesso; texto → (texto) && acesso; false fica)
function endurecer_(no) {
  if (!no || typeof no !== 'object' || Array.isArray(no)) return no;
  var o = {};
  Object.keys(no).forEach(function (k) {
    var v = no[k];
    if (k === '.read' || k === '.write') {
      if (v === true) o[k] = 'auth != null && ' + REGRA_ACESSO;
      else if (typeof v === 'string' && v.trim() !== 'false') o[k] = v.indexOf('cesta_rei_do_gado/acesso/') >= 0 ? v : '(' + v + ') && auth != null && ' + REGRA_ACESSO;
      else o[k] = v;
    } else o[k] = endurecer_(v);
  });
  return o;
}
function urlConfig_() { return IT + '/admin/v2/projects/' + PROJETO + '/config'; }

// RODE UMA VEZ pelo editor (Executar → fecharCadastro). Pode rodar de novo sem estragar nada.
function fecharCadastro() { return fecharCadastro_({}); }
function fecharCadastro_(op) {
  var pr = PropertiesService.getScriptProperties(), log = function (t) { console.log(t); }, res = { ok: false, acesso: {}, fora: [] };
  var us = fb_('get', 'usuarios') || {}, nomes = Object.keys(us);
  if (!nomes.length) { log('PAROU: a lista de usuários da Cesta está vazia. Nada foi mudado.'); res.motivo = 'sem usuarios'; return res; }
  // a) contas do login × lista de usuários
  var contas = contasAuth_(), achou = {};
  contas.forEach(function (u) {
    var nome = nomeDoEmail_(u.email);
    if (nome && us[nome] && !u.disabled) { res.acesso[u.localId] = nome; achou[nome] = 1; }
    else { var uso = Math.max(+u.lastLoginAt || 0, Date.parse(u.lastRefreshAt || '') || 0); res.fora.push({ email: String(u.email || '(sem e-mail)'), uid: u.localId, ultimoLogin: uso ? new Date(uso).toISOString() : '', desativada: !!u.disabled }); } // último uso = login OU renovação do token (computador que fica logado)
  });
  log('Com acesso: ' + Object.keys(res.acesso).map(function (k) { return res.acesso[k]; }).join(', '));
  log('Ficam de fora (contas que não estão na lista de usuários da Cesta): ' + (res.fora.length ? res.fora.map(function (f) { return f.email + (f.desativada ? ' (desativada)' : '') + (f.ultimoLogin ? ' · último login ' + f.ultimoLogin.slice(0, 10) : ''); }).join(', ') : 'nenhuma'));
  // b) todo usuário da lista precisa ter conta ativa; conta de fora usada nos últimos 7 dias também para (a loja pode estar usando)
  var falta = nomes.filter(function (n) { return !achou[n]; });
  if (falta.length) { log('PAROU: estes usuários da Cesta não têm conta ativa no login: ' + falta.join(', ') + '. Nada foi mudado.'); res.motivo = 'falta: ' + falta.join(', '); return res; }
  var DIAS = 30 * 864e5, recentes = res.fora.filter(function (f) { return !f.desativada && f.ultimoLogin && Date.now() - Date.parse(f.ultimoLogin) < DIAS; }).map(function (f) { return f.email; });
  // computadores da Cesta vistos nos últimos 30 dias com um login fora da lista (a Cesta grava computadores/{pc}.usuario e .em)
  var pcs = {}; try { pcs = fb_('get', 'computadores') || {}; } catch (e) { pcs = {}; }
  Object.keys(pcs).forEach(function (k) { var p = pcs[k] || {}, nm = String(p.usuario || '').toLowerCase(); if (!nm || us[nm] || !(Date.now() - Date.parse(p.em || '') < DIAS)) return; var em2 = nm + DOMINIO + ' (computador ' + (p.nome || k) + ')'; if (recentes.indexOf(em2) < 0) recentes.push(em2); });
  if (recentes.length && prop_('FECHAR_MESMO_ASSIM') !== 'sim') {
    log('PAROU: estes logins de fora da lista foram usados nos últimos 30 dias e ficariam sem acesso: ' + recentes.join(', ') +
      '. Cadastre-os primeiro na Cesta (Ajustes → Conta → Criar usuário, com o mesmo nome) e rode de novo. Se não forem mais usados, crie a propriedade FECHAR_MESMO_ASSIM = sim e rode de novo. Nada foi mudado.');
    res.motivo = 'logins de fora usados: ' + recentes.join(', '); return res;
  }
  fb_('patch', 'acesso', res.acesso);
  // c) regras: cópia das atuais (a primeira cópia nunca é sobrescrita) e as novas
  var txt = lerRegras_(), regras;
  try { regras = JSON.parse(semComentarios_(txt)); } catch (e) { log('PAROU: não consegui ler as regras atuais. O acesso foi gravado; as regras e o cadastro não foram mexidos.'); res.motivo = 'regras ilegíveis'; return res; }
  var dataC = hoje_(), jaFechada = txt.indexOf('cesta_rei_do_gado/acesso/') >= 0;
  try { fb_('put', 'backup_regras/' + dataC, { texto: txt, em: new Date().toISOString() }); } catch (e) { log('aviso: não consegui guardar a cópia das regras no banco (' + e.message + ')'); }
  if (!jaFechada) { // só regras "de antes" (sem a regra de acesso) viram a cópia de emergência; a mais recente vale
    if (txt.length < 8500) { pr.setProperty('REGRAS_ANTES', txt); pr.setProperty('REGRAS_ANTES_' + dataC, txt); pr.deleteProperty('REGRAS_ANTES_NO_BANCO'); }
    else { pr.setProperty('REGRAS_ANTES_NO_BANCO', dataC); pr.deleteProperty('REGRAS_ANTES'); }
  }
  log('Cópia das regras de antes (Propriedades do script → REGRAS_ANTES, e no banco em backup_regras/' + dataC + '):\n' + txt);
  var novas = endurecer_(regras);
  if (!novas.rules) { log('PAROU: as regras atuais não têm "rules". Nada mais foi mudado.'); res.motivo = 'regras sem rules'; return res; }
  gravarRegras_(JSON.stringify(novas, null, 2)); res.regras = novas;
  log('Regras novas:\n' + JSON.stringify(novas, null, 2));
  // d) cadastro pelo navegador desligado (só esse campo)
  var cfg = gapi_('get', urlConfig_()), antes = !!(cfg && cfg.client && cfg.client.permissions && cfg.client.permissions.disabledUserSignup);
  if (pr.getProperty('CADASTRO_FECHADO_ANTES') == null) pr.setProperty('CADASTRO_FECHADO_ANTES', String(antes));
  gapi_('patch', urlConfig_() + '?updateMask=client.permissions.disabledUserSignup', { client: { permissions: { disabledUserSignup: true } } });
  log('PRONTO: cadastro pelo navegador desligado; o banco só abre para: ' + nomes.join(', ') + '.');
  res.ok = true; return res;
}
// EMERGÊNCIA (Executar → voltarCadastro): volta as regras de antes e o cadastro como estava. A lista de acesso fica (não atrapalha).
function voltarCadastro() {
  var pr = PropertiesService.getScriptProperties(), r = pr.getProperty('REGRAS_ANTES'), c = pr.getProperty('CADASTRO_FECHADO_ANTES'), nb = pr.getProperty('REGRAS_ANTES_NO_BANCO');
  if (!r && nb) { try { var bk = fb_('get', 'backup_regras/' + nb); r = bk && bk.texto; } catch (e) { r = null; } }
  if (!r) { console.log('Não há cópia das regras (fecharCadastro não chegou a mudar as regras).'); }
  else { gravarRegras_(r); console.log('Regras de antes de volta.'); }
  gapi_('patch', urlConfig_() + '?updateMask=client.permissions.disabledUserSignup', { client: { permissions: { disabledUserSignup: c === 'true' } } });
  console.log('Cadastro pelo navegador ' + (c === 'true' ? 'continua desligado (já era assim antes).' : 'ligado de novo.'));
  return true;
}
// criarUsuario / tirarUsuario: só quem é "adm" em usuarios (lido na hora, sem cache)
function usuarios_(b) {
  try {
    if (ocupado_()) return json_({ erro: 'ocupado' });
    var em = emailDoToken_(b.token), eu = nomeDoEmail_(em); if (!eu) return json_({ erro: 'login' });
    var meu = fb_('get', 'usuarios/' + eu); if (!meu || meu.papel !== 'adm') return json_({ erro: 'só o administrador cria ou tira usuários' });
    var nome = String(b.nome || '').trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,30}$/.test(nome)) return json_({ erro: 'Use um nome de usuário só com letras e números, ex.: coronel.' });
    var email = nome + DOMINIO;
    if (b.acao === 'tirarUsuario') {
      if (nome === eu) return json_({ erro: 'Você não pode tirar o seu próprio acesso.' });
      var lk = gapi_('post', IT + '/v1/projects/' + PROJETO + '/accounts:lookup', { email: [email] }), u = lk && lk.users && lk.users[0], up = {};
      up['usuarios/' + nome] = null; if (u && u.localId) { up['acesso/' + u.localId] = null; gapi_('post', IT + '/v1/projects/' + PROJETO + '/accounts:update', { localId: u.localId, disableUser: true }); } // a conta fica desativada (não conta como "de fora usada" no fecharCadastro)
      fb_('patch', '', up); CacheService.getScriptCache().remove('us_' + nome);
      return json_({ ok: true, nome: nome });
    }
    var senha = String(b.senha || ''), papel = b.papel === 'adm' ? 'adm' : 'loja', loja = papel === 'loja' ? String(b.loja || '').toUpperCase() : '';
    if (senha.length < 6) return json_({ erro: 'A senha precisa ter pelo menos 6 caracteres.' });
    if (papel === 'loja' && LOJAS.indexOf(loja) < 0) return json_({ erro: 'Escolha a loja do usuário.' });
    if (fb_('get', 'usuarios/' + nome)) return json_({ erro: 'já existe' }); // nunca troca senha/papel de quem já está na lista
    var uid = '', ja = false;
    try { uid = gapi_('post', IT + '/v1/projects/' + PROJETO + '/accounts', { email: email, password: senha }).localId; }
    catch (e) {
      if (!/EMAIL_EXISTS/.test(e.msg || '')) throw e;
      // a conta já existia fora da lista (ex.: caixa): passa a ter acesso com a senha nova
      var lk2 = gapi_('post', IT + '/v1/projects/' + PROJETO + '/accounts:lookup', { email: [email] }), u2 = lk2 && lk2.users && lk2.users[0];
      if (!u2) throw e; uid = u2.localId; ja = true;
      gapi_('post', IT + '/v1/projects/' + PROJETO + '/accounts:update', { localId: uid, password: senha, disableUser: false });
    }
    var reg = { papel: papel, loja: loja, por: eu, em: new Date().toISOString() }, up2 = {};
    up2['usuarios/' + nome] = reg; up2['acesso/' + uid] = nome; fb_('patch', '', up2); CacheService.getScriptCache().remove('us_' + nome);
    return json_({ ok: true, nome: nome, usuario: reg, jaExistia: ja });
  } catch (err) {
    console.error('usuarios', err && err.message);
    return json_({ erro: 'não consegui: ' + ((err && err.msg) || (err && err.message) || 'erro no script') });
  }
}

// Pede de novo todas as permissões do script (use se alguma ficou desmarcada na autorização).
function autorizarTudo() { ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL); console.log('permissões ok'); }

// Para conferir pelo editor (Executar → testarIA): faz uma chamada mínima à IA e mostra o código e a resposta (não mostra a chave).
function testarIA() { var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': prop_('ANTHROPIC_KEY'), 'anthropic-version': '2023-06-01' }, payload: JSON.stringify({ model: prop_('MODELO') || MODELO_PADRAO, thinking: { type: 'disabled' }, max_tokens: 20, system: 'Responda curto.', messages: [{ role: 'user', content: 'Diga ok' }] }) }); console.log('resposta', r.getResponseCode(), r.getContentText().slice(0, 400)); }
