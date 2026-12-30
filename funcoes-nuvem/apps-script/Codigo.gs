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
  if (corpoR && typeof corpoR === 'object' && !Array.isArray(corpoR) && typeof corpoR.acao === 'string') return /^(criarUsuario|tirarUsuario)$/.test(corpoR.acao) ? usuarios_(corpoR) : corpoR.acao === 'envioNuvem' ? envioNuvemCfg_(corpoR) : redator_(corpoR);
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
    fb_('patch', '', up); // a entrada (o que a Cesta aberta lê) vai primeiro e sozinha, como antes
    try { cvGravar_(loja, b, id, agora); } catch (xc) { console.error('cvGravar', xc && xc.message); } // v5.26: a conversa entra na hora, com as Cestas fechadas
    return resp_('ok');
  } catch (err) {
    console.error('cestaEntrada', err && err.message);
    return resp_('erro');
  }
}
function doGet(e) {
  // v5.22.5: resumo da conferência diária para o Claude ler às 19h30 (só com a chave; sem dados de cliente)
  var p = (e && e.parameter) || {};
  if (p.acao === 'conferencia') { var ck = prop_('CONF_CHAVE'); if (!ck || !igual_(ck, String(p.k || ''))) return resp_('não');
    var d = /^\d{4}-\d{2}-\d{2}$/.test(String(p.dia || '')) ? String(p.dia) : hoje_(); var v = null; try { v = fb_('get', 'conferencia/' + d); } catch (x) { v = { erro: String(x && x.message) }; }
    if (p.agora === '1') { try { v = conferencia_(); } catch (x) { v = { erro: String(x && x.message) }; } }
    v = v || { dia: d, vazio: true };
    // v5.25.9 (25/12): diz também se o resumo saiu pelo WhatsApp, para conferir pela nuvem sem o Mac
    try { var al = fb_('get', 'alertas/' + d + '_conferencia'); v.whatsapp = al ? { st: al.st, por: al.por || '', em: al.em || '', fim: al.fim || '', erro: al.erro || '' } : { st: 'nao_criado' }; } catch (x) { v.whatsapp = { st: 'erro_leitura', erro: String(x && x.message) }; }
    return json_(v); }
  if (p.acao === 'saude') { var ck2 = prop_('CONF_CHAVE'); if (!ck2 || !igual_(ck2, String(p.k || ''))) return resp_('não');
    try { return json_(saude_()); } catch (x) { return json_({ erro: String(x && x.message) }); } }
  // v5.26.3 (27/12): quem comprou depois das mensagens de um dia (?acao=retorno&k=…&dia=AAAA-MM-DD&dias=7), só números
  if (p.acao === 'retorno') { var ck3 = prop_('CONF_CHAVE'); if (!ck3 || !igual_(ck3, String(p.k || ''))) return resp_('não');
    try { var dr = /^\d{4}-\d{2}-\d{2}$/.test(String(p.dia || '')) ? String(p.dia) : diaMais_(hoje_(), -3); return json_(retorno_(String(p.dia || '').indexOf(',') > 0 ? String(p.dia).split(',') : [dr], parseInt(p.dias, 10) || 7)); }
    catch (x) { return json_({ erro: String(x && x.message) }); } }
  return resp_('Cesta Rei do Gado — leitura na nuvem ativa'); }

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
var MODELO_B_PADRAO = 'claude-sonnet-5-5'; // v5.22.5: plano B quando o principal falha (propriedade MODELO_B troca)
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
    pr.getKeys().forEach(function (x) { var m = /^(?:usoT?|tok2)_(\d{4}-\d{2}-\d{2})$/.exec(x); if (m && m[1] < lim) pr.deleteProperty(x); });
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
  'Estilo (dados reais do Rei do Gado, 06/12): convite ("Que tal…", "Bora de…", "Vai querer…?") tem 28% de resposta e 24% de compra; "faz um tempinho", "sentimos sua falta" e "está tudo bem?" têm 17% e 11%. Escreva SEMPRE como convite para comprar, nunca como cobrança de sumiço.',
  'Dia: "diaHojeNome" é o dia de hoje. Se "hojeEhODia" for true, hoje é o dia em que o cliente costuma comprar ("diaHabitual"): aproveite ("Vai querer o patinho hoje?", "Bora de patinho hoje?"). Pode usar "hoje" e o dia de hoje; nunca outro dia da semana.',
  'Objetivos: "repor" = convite para o produto de sempre (ex.: "Que tal o patinho e o frango essa semana?", "Vai querer o filé mignon essa semana?", "Lembrei de você! O patinho e a alcatra pra semana?"). "voltar" = o cliente está de 30 a 90 dias sem comprar: convite com o produto de sempre, como se fosse um dia normal (ex.: "Que tal o patinho pro almoço da semana?"); nunca diga que ele sumiu, que faz tempo ou que sentimos falta. No "voltar" também funciona muito bem (26% de resposta) só um cumprimento caloroso do dia, sem empurrar produto: "Passando para desejar uma excelente sexta-feira! Tudo certo com você?" (use só o dia de hoje). "boasvindas" = agradeça a primeira compra e sugira 1 produto da lista para a próxima. "apresentar" = o cliente compra de outra linha; apresente a linha indicada com 1 produto de entrada, citando o PRODUTO ANTES da linha (ex.: "Já provou a kafta? Vale conhecer na próxima compra."). Nunca use a palavra "carne" ou "carnes" (o revisor da Cesta barra). "posvenda" = pergunte o que achou do produto da última compra. "convite" (só hambúrguer, regra do dono 06/12) = hambúrguer é consumo do dia: a pessoa compra para fazer hoje em casa. Dê vontade de fazer hambúrguer em casa HOJE com o hambúrguer da lista (escreva o nome completo como está na lista, ex.: "o hambúrguer de picanha", nunca só "o de picanha") (pode citar o complemento da lista: pão brioche, cheddar, bacon). Pode usar "hoje", "hoje à noite" e o dia de hoje (ex.: "Sexta pede hambúrguer!"). Nunca fale em repor, acabando, "ainda tem" nem rotina.',
  'Proibido em TODOS os objetivos (regra do dono, 06/12): oferecer separar, reservar ou guardar ("quer que eu separe", "posso deixar separado", "eu separo", "reservo pra você"); dizer há quantos dias foi a compra, quanto tempo o cliente está sem comprar ou de quantos em quantos dias ele compra (nada de "faz 21 dias", "a cada 15 dias" ou qualquer número de dias). Proibido também: as palavras fresco, fresca, fresquinho, fresquinha; anunciar chegada ("chegou", "chegaram", "recebemos", "acabamos de receber", "lote novo", "acabou de chegar", "veio hoje"); oferecer preparo, corte, moído, bife, tiras, cubos, tempero ou "do jeito que você gosta"; prometer preço, desconto, promoção, frete, entrega grátis, brinde, prazo, horário ou qualquer condição; inventar serviço que a loja não faz; números de telefone, valores e links.',
  'Se escrever o nome da loja, escreva sempre completo: "Rei do Gado Coronel", "Rei do Gado Correas" ou "Rei do Gado Bingen" (nunca só "Coronel").',
  'Respeite "recusas" (nunca ofereça esses produtos) e use "preferencias" e "ultimasMensagens" só para acertar o tom (nunca copie o que o cliente escreveu, nunca fale de reclamação).',
  '"jaRecebeu" = as últimas mensagens que esse cliente já recebeu da loja: NUNCA repita o começo, a frase nem o mesmo jeito delas; escreva diferente para ele não achar que é robô.',
  'Varie o jeito de escrever entre os clientes; não repita a mesma frase nem o mesmo começo para todos. Regra do dono (17/12): no máximo 2 de cada 10 textos podem ter "que tal"; use também "Vai querer…?", "Bora de…", "Lembrei de você!…", "Pra semana, …", "Tudo certo por aí?…", pergunta direta com o produto. NUNCA escreva "Hoje combina com" nem "Também trabalhamos com" (soam robóticas e a Cesta barra).',
  'Fale só da linha do cliente: não cite churrasco, brasa, grelha, espeto ou hambúrguer se a linha não for essa; nunca cite outra loja, outro dia da semana que não o de hoje, horário, entrega, pagamento ou desculpas.',
  'Cada cliente pode trazer "exemplos": frases reais da equipe que tiveram resposta ou compra, para a mesma linha e objetivo. Use o jeito delas (troque [produto] pelo produto da lista, nunca escreva [produto]); não copie a frase inteira para todos.',
  'Responda APENAS com um objeto JSON válido, sem comentários e sem texto antes ou depois: {"<id>": "<texto>", ...}, com uma chave para cada id recebido.'
].join('\n');

// frases reais da equipe que tiveram resposta (contatos de 01/11 a 06/12/2026), para o tom; o produto de cada uma é só exemplo
var EXEMPLOS_IA = [
  'repor: Que tal o filé mignon e o patinho essa semana?',
  'repor: Vai querer o frango para estrogonofe essa semana?',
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
  'apresentar: Já provou a picanha? Vale conhecer no próximo churrasco.',
  'convite: Sexta pede hambúrguer! Que tal o hambúrguer de fraldinha com bacon hoje à noite?',
  'convite: Hambúrguer em casa hoje? O hambúrguer de costela Angus com pão brioche fica completo.',
  'convite: Bateu vontade de hambúrguer? O hambúrguer de picanha é uma boa pra hoje.'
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
    jaRecebeu: (Array.isArray(it.jaRecebeu) ? it.jaRecebeu : []).slice(0, 3).map(function (x) { return s(x, 160); }),
    ultimasMensagens: (Array.isArray(it.ultimasMensagens) ? it.ultimasMensagens : []).slice(-3).map(function (m) { return { de: m && m.de === 'cliente' ? 'cliente' : 'loja', txt: s(m && m.txt, 140) }; })
  };
}
function lerJSON_(t) { t = String(t || ''); var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) return null; try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; } }
// modelos em ordem: o principal (propriedade MODELO) e o plano B (propriedade MODELO_B, padrão Sonnet 5.5)
function modelos_() { var a = prop_('MODELO') || MODELO_PADRAO, b = prop_('MODELO_B') || MODELO_B_PADRAO; return a === b ? [a] : [a, b]; }
// chama a IA com retentativa (429/5xx/sem resposta: espera e tenta de novo) e troca de modelo; ok só quando aceitar(texto) devolve algo
function chamarIA_(chave, modelos, sistema, conteudo, maxTok, aceitar, ate) {
  var ult = 'IA fora do ar';
  // revisão I4b: com prazo (ate), não começa uma tentativa nova se não der tempo de terminar (a Cesta desiste em 150 s)
  for (var m = 0; m < modelos.length; m++) {
    for (var tent = 0; tent < 2; tent++) {
      if (ate && Date.now() > ate - 25000) return { ok: false, erro: ult === 'IA fora do ar' ? 'IA demorou demais' : ult };
      try {
        if (tent) Utilities.sleep(2000);
        var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
          headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
          payload: JSON.stringify(corpoIA_(modelos[m], { max_tokens: maxTok, system: sistema, messages: [{ role: 'user', content: conteudo }] })) });
        var cod = r.getResponseCode();
        if (cod !== 200) { ult = 'IA respondeu ' + cod; console.error('anthropic', modelos[m], cod, r.getContentText().slice(0, 300)); if (cod === 401 || cod === 403) return { ok: false, erro: ult }; if (cod === 400 || cod === 404) break; continue; }
        var j = JSON.parse(r.getContentText() || '{}'), txt = ((j.content || []).filter(function (c) { return c.type === 'text'; })[0] || {}).text || '';
        if (aceitar(txt)) return { ok: true, txt: txt, modelo: modelos[m] };
        ult = 'resposta da IA sem JSON'; console.error('anthropic sem JSON', modelos[m], j.stop_reason || '', txt.slice(0, 200));
      } catch (e) { ult = 'IA fora do ar'; console.error('anthropic', modelos[m], e && e.message); }
    }
  }
  return { ok: false, erro: ult };
}

var REVISOR_IA = [
  'Você é o revisor das mensagens de WhatsApp do Rei do Gado (açougue de bairro). Para cada id, confira o texto contra o brief e as regras abaixo.',
  'Reprove se o texto: cita produto, comida ou bebida que não está em "produtos" do brief (inclusive diminutivo, apelido ou genérico como cervejinha, uma gelada, cortes nobres);',
  'fala de preço, valor, desconto, promoção, condição, brinde, combo, quantidade, frete, entrega, pagamento, aplicativo, horário, dia (exceto "hoje", "hoje à noite" e o dia de hoje = diaHojeNome), prazo, urgência ("só hoje", "corre", "última chance") ou qualquer promessa. NÃO é prazo nem dia proibido, e é PERMITIDO: "essa semana", "esta semana", "nesta semana", "pra semana", "para a semana", "hoje", "hoje é dia de" e o nome do dia de hoje (diaHojeNome);',
  'diz fresco/fresquinho/novinho, anuncia chegada ou novidade, oferece preparo/corte/moído/bife/tempero; cita número que não está no brief; tem saudação, nome do cliente, assinatura ou SAIR;',
  'cita outra loja que não a do brief; no "convite" fala de repor, acabando, "ainda tem" ou rotina; oferece separar, reservar ou guardar (em QUALQUER objetivo: "quer que eu separe", "posso deixar separado", "eu separo", "reservo"); diz há quantos dias foi a compra, quanto tempo está sem comprar ou de quantos em quantos dias o cliente compra; no objetivo "voltar" fala que o cliente sumiu, que faz tempo ou que sentimos falta, ou pede pedido/levar/te aguardando (convidar com o produto da lista é permitido); no "posvenda" oferece produto; fala de reclamação, desculpas ou problema; tem mais de uma pergunta; tem erro de português ou de gênero.',
  // 18/12 (Marcelo: "pode"): o revisor reprovava o que as regras de quem escreve ensinam (Bingen 18/12: 27 de 53). O que segue NÃO é motivo de reprovação.
  'PERMITIDO, nunca reprove por isto: (1) "Já provou a/o …?" em "apresentar" e "boasvindas" (é a pergunta certa, não é anúncio de novidade nem de chegada); (2) palavras que fazem parte do nome do produto como está em "produtos" (temperada, desossada, moído, em bifes, para estrogonofe, Angus, Duroc, red, novilha, Estância e outras marcas) não são oferta de preparo nem outro produto; o mesmo produto escrito em minúsculas, com acento, com artigo ou sem um código do fim do nome está na lista; (3) no "convite" de hambúrguer e no churrasco: "fica completo", "fica ótimo", "é uma boa pra hoje", "Sexta pede hambúrguer", "Hoje pede churrasco", "hoje é dia de" com o dia de hoje (diaHojeNome), e o complemento que está em "produtos"; (4) "Lembrei de você", "Que bom ter você com a gente", "Agradecemos a preferência", "Tudo certo por aí?" e "Tudo certo com você?" (não são saudação: saudação é bom dia, boa tarde, boa noite, oi, olá); (5) linha de churrasco com objetivo "repor" ou "voltar" é convite para o churrasco: só reprove se o TEXTO disser repor, acabando ou "ainda tem"; (6) "essa semana", "pra semana", "pro almoço da semana" em qualquer objetivo, inclusive "voltar".',
  'Responda APENAS com JSON {"<id>": "ok"} ou {"<id>": "<motivo curto>"} para cada id recebido. Reprove só quando o texto fere com clareza uma das regras acima; dúvida de estilo ou de gosto não reprova (a Cesta ainda confere cada texto com as regras fixas dela).'
].join('\n');
// 2ª chamada: devolve {id: 'ok'|'motivo'} ou null se falhar
// v5.22.5 (17/12): "revisão da IA falhou" derrubava o lote inteiro (Correas 15/12: 12 de 52; Coronel 16/12: 18 de 46). Causas: max_tokens curto
// (motivo de reprovação em português passa de 40 tokens e o JSON vinha cortado) e nenhuma 2ª tentativa quando a API devolvia 429/5xx.
// Agora: mais espaço, até 3 tentativas e leitura das respostas que vieram inteiras mesmo com o JSON cortado (o que não veio = reprovado).
function lerParesRev_(t) { var o = null, re = /"([A-Za-z0-9:_~-]{1,120})"\s*:\s*"((?:[^"\\]|\\.)*)"/g, m; t = String(t || '');
  while ((m = re.exec(t))) { if (!o) o = {}; try { o[m[1]] = JSON.parse('"' + m[2] + '"'); } catch (e) { } } return o; }
function revisarIA_(chave, modelo, itens, textos, ate) {
  var pedido = itens.map(function (it) { return { id: it.id, objetivo: it.objetivo, loja: it.loja, linha: it.linha, diaHojeNome: it.diaHojeNome, produtos: it.produtos, recusas: it.recusas, texto: textos[it.id] }; });
  var ms = [modelo].concat(modelos_().filter(function (x) { return x !== modelo; }));
  var g = chamarIA_(chave, ms, REVISOR_IA, JSON.stringify({ itens: pedido }), 90 * itens.length + 200, function (tx) { return lerJSON_(tx) || lerParesRev_(tx); }, ate);
  return g.ok ? (lerJSON_(g.txt) || lerParesRev_(g.txt)) : null;
}
function redator_(b) {
  var t = !!b.teste, n0 = 0, reservado = false, ate = Date.now() + 115000; // prazo do script: a Cesta espera até 150 s
  try {
    if (ocupado_()) return json_({ erro: 'ocupado' }); // antes de qualquer consulta (protege a cota da leitura do WhatsApp)
    var em = emailDoToken_(b.token);
    if (!em || em.slice(-DOMINIO.length) !== DOMINIO || !usuarioCadastrado_(em)) return json_({ erro: 'login' });
    var chave = prop_('ANTHROPIC_KEY');
    if (b.acao === 'status') return json_(chave ? { ok: true, chave: true, uso: usoHoje_(t), limite: limiteDia_(t), modelo: prop_('MODELO') || MODELO_PADRAO } : { erro: 'sem chave' });
    if (b.acao === 'redigir2') return chave ? redator2_(b, t) : json_({ erro: 'sem chave' });
    if (b.acao !== 'redigir') return json_({ erro: 'ação desconhecida' });
    if (!chave) return json_({ erro: 'sem chave' });
    var itens = (Array.isArray(b.itens) ? b.itens : []).slice(0, MAX_POR_CHAMADA).map(limpar_).filter(function (x) { return x.id && !/[.#$\[\]\/]/.test(x.id); });
    if (!itens.length) return json_({ ok: true, textos: {}, uso: usoHoje_(t), limite: limiteDia_(t) });
    n0 = itens.length; if (!reservar_(n0, t)) return json_({ erro: 'limite do dia', uso: usoHoje_(t), limite: limiteDia_(t) }); reservado = true;
    var modelo = prop_('MODELO') || MODELO_PADRAO;
    // v5.22.5 (Marcelo 17/12: a IA não pode ficar parada): até 2 tentativas por modelo e, se o principal falhar, o modelo B (Sonnet) naquele lote
    var g = chamarIA_(chave, modelos_(), sistemaIA_(), 'Escreva o meio da mensagem de cada cliente abaixo e devolva só o JSON {id: texto}.\n' + JSON.stringify({ itens: itens }), 120 * itens.length + 200, function (tx) { return lerJSON_(tx) || lerParesRev_(tx); }, ate); // JSON cortado: aproveita os textos que vieram inteiros
    if (!g.ok) { devolver_(n0, t); if (!t) alertar_('IA parada', 'Os dois modelos falharam (' + (g.erro || '?') + ') às ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'HH:mm') + '. A Cesta tenta de novo em 2 minutos.'); return json_({ erro: g.erro || 'IA fora do ar' }); }
    var txt = g.txt; modelo = g.modelo;
    var o = lerJSON_(txt) || lerParesRev_(txt) || {}, textos = {};
    itens.forEach(function (it) { var tx = o[it.id]; if (typeof tx === 'string' && tx.trim()) textos[it.id] = tx.trim().slice(0, 300); });
    var nT = Object.keys(textos).length; devolver_(n0 - nT, t); // o que a IA não devolveu (JSON cortado ou faltando id) volta para o limite
    // revisão final (I1b): 2ª chamada curta — a IA confere cada texto contra as regras e o brief; só volta o que ela aprovar. Falhou = nada da IA passa.
    var barrados = {};
    if (nT) {
      if (!reservar_(nT, t)) { return json_({ erro: 'limite do dia', uso: usoHoje_(t), limite: limiteDia_(t) }); }
      var ap = revisarIA_(chave, modelo, itens.filter(function (it) { return textos[it.id]; }), textos, ate);
      // v5.22.5: o que o revisor não respondeu (JSON cortado ou revisor fora) é conferido de novo, em grupos de 3, antes de desistir
      var falta = itens.filter(function (it) { return textos[it.id] && !(ap && typeof ap[it.id] === 'string'); });
      for (var fi = 0; ap && fi < falta.length && Date.now() < ate - 25000; fi += 3) { var ap2 = revisarIA_(chave, modelo, falta.slice(fi, fi + 3), textos, ate); if (ap2) { ap = ap || {}; Object.keys(ap2).forEach(function (k) { ap[k] = ap2[k]; }); } }
      if (!ap) { devolver_(nT, t); if (!t) alertar_('IA parada', 'O revisor não respondeu nem com o modelo B às ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'HH:mm') + '. A Cesta tenta de novo em 2 minutos.'); return json_({ erro: 'revisão da IA falhou' }); }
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

// ============================================================================================================
// REDATOR NOVO (ação redigir2) — plano aprovado pelo Marcelo em 16/12/2026: "a IA escolhe as palavras, o sistema escreve os fatos".
// Um cliente por chamada (em paralelo), Opus 5.5 (propriedade MODELO2) com Sonnet 5.5 de reserva (MODELO2_B). A IA escreve só o corpo, com
// MARCAS no lugar de preço e de dia da semana; a Cesta troca as marcas pelo valor real e o porteiro confere na entrada e na saída da fila.
// Não existe mais a 2ª chamada de "revisão da IA" com poder de veto: quem barra é código, na Cesta. O redator antigo (ação redigir) continua igual.
// ============================================================================================================
var MODELO2_PADRAO = 'claude-opus-5-5' /* prova real de 17/12 com histórico: Opus 22 de 25 aprovadas, Haiku 8 de 25 */, MODELO2_B_PADRAO = 'claude-sonnet-5-5', ESFORCO2_PADRAO = 'low', MAX2_POR_CHAMADA = 12;
var MANUAL2 = [
  'Você escreve mensagens de WhatsApp para os clientes do Rei do Gado, uma casa de carnes de família em Petrópolis com três lojas. Quem assina é um atendente que conhece o cliente pelo nome. O objetivo é vender: uma mensagem boa é a que o cliente tem vontade de responder com um pedido.',
  '',
  'Você recebe a ficha de UM cliente em JSON e devolve SÓ o meio da mensagem (o corpo), em uma linha, dentro de <msg> e </msg>. A saudação com o nome, a assinatura e a loja o sistema coloca depois. Nada fora das marcas <msg></msg> é enviado; nunca escreva rascunho, correção ou comentário dentro delas.',
  '',
  'Como escrever',
  '- Curto: no máximo 2 frases e 130 caracteres (3 frases curtas quando a abordagem apresenta a linha). No máximo UMA pergunta na mensagem inteira (um só ponto de interrogação), de resposta fácil. Se o "comeco" pede pergunta e o "fecho" também, faça uma pergunta só.',
  '- Gente falando com gente: caloroso, simples, educado. Sem gíria, sem diminutivo, sem emoji, sem ponto de exclamação repetido, sem cara de propaganda.',
  '- Siga a "abordagem", o "comeco" e o "fecho" da ficha: eles foram escolhidos para este cliente e garantem que as mensagens do dia não fiquem iguais. Não troque o fecho pedido por outro.',
  '- Se a ficha trouxer "evitar", é o motivo pelo qual a sua mensagem anterior para este cliente foi recusada: escreva outra que não repita esse erro.',
  '- Só diga o que a ficha diz. Não invente para que o cliente usa o produto (marmita, almoço, jantar, churrasco, receita), nem o que ele gosta ou faz. Não diga que o produto é o favorito, o mais pedido, que os clientes têm gostado ou que está fazendo sucesso. Não elogie o produto com adjetivos (delicioso, macio, suculento, especial, caprichado).',
  '- Respeite a "linha": produto da linha Churrasco é para churrasco, nunca para o dia a dia; produto do Dia a dia nunca é para churrasco.',
  '- Cada produto traz "artigo" (o ou a): use sempre esse gênero ("o copalombo", "do copalombo"), nunca o outro.',
  '- Toda mensagem é de venda: produto, preço quando houver e uma chamada simples para o cliente responder. Nada de frase só de carinho ("com todo o carinho", "estamos aqui para você", "desejo uma ótima semana", "só para você ficar sabendo"). O produto não "lembra" o cliente, não "pede", não "segue firme", não "ganha espaço".',
  '- Se a ficha trouxer "precoObrig": true, a mensagem TEM de informar o preço com a marca [preço]. Sem "precoObrig", não fale de quanto custa.',
  '- Nunca escreva "basta responder por aqui", "é só responder" nem "é só chamar": a mensagem é recusada. Termine como o "fecho" pede. "Lembrei de você" só quando o "comeco" pedir.',
  '- Frases fracas que o dono recusou (a mensagem é jogada fora): "desta vez", "repor", "volte a comprar", "vai bem", "vão bem", "dica", "experimente", "à sua espera", "à sua disposição", "fica o convite", "vamos de novo", "peça com a gente", "convido você", "aproveite", "na vitrine", "para eu anotar", duas perguntas emendadas com "e posso", e pergunta com duas opções ligadas por "ou". Uma pergunta só, simples.',
  '- Linguiça, coxinha da asa, tulipa e coração nunca vão sozinhos: só junto de uma carne principal da lista. Se a lista traz a carne e um deles, cite a carne primeiro.',
  '- Nunca diga que o pedido "está anotado" (ninguém pediu ainda) e não use "você pode contar com", "você encontra", "você pode conhecer", "você pode pedir". Diga o produto, o preço e pergunte.',
  '- Nunca pergunte como o cliente está ou tem passado ("como você tem passado", "tudo tranquilo por aí", "espero que esteja bem"). Vá direto ao produto.',
  '- A palavra "sempre" ("de sempre", "como sempre", "sempre compra") só pode aparecer se o "comeco" da ficha disser que pode, e uma vez só. Sem essa permissão, escreva sem ela: "O filé mignon está por [preço]. Posso anotar o seu pedido para o almoço desta semana?".',
  '- "Anotar" nunca fica solto: escreva sempre "anotar o seu pedido" (nunca "posso anotar?", "posso anotar o patinho?"). Não ponha o preço na mesma frase do "anotar": diga por quanto está numa frase e pergunte na outra.',
  '- O preço fica sempre numa frase afirmativa, terminada em ponto final; a pergunta vem em OUTRA frase. Nunca "Vai querer o filé mignon, que está por [preço]?" nem "…está por [preço], vai querer?". O preço não é "desta semana" nem "do dia": nunca escreva "está por [preço] nesta semana" nem comece a frase do preço com o dia; a semana ou o dia vão só na pergunta, uma vez só. Cite o produto uma vez só (não repita o nome na pergunta). Com dois produtos no dia a dia, use "junto com" (nunca "acompanhado de"). Nunca "está aqui" nem "não tem levado".',
  '- A mensagem precisa fazer sentido sozinha, com começo, meio e fim: o porquê do contato (a semana dele, o churrasco que pode ter, a noite de hambúrguer, o tempo sem comprar), o produto com o preço e uma pergunta clara. Leia como se fosse o cliente: se ele pudesse responder "anotar o quê?" ou "qual churrasco?", reescreva.',
  '- Frase simples, de balcão de açougue. Nada de frase de efeito ou poética ("lembrar deles é lembrar de você"), nada de "para a sua semana" e nada de "desde o último" ou "desde a última".',
  '- Cite só produtos da lista "produtos", com o nome INTEIRO, exatamente como está escrito: "patinho moído", "patinho para estrogonofe", "patinho em bifes", "alcatra em bifes", "alcatra para estrogonofe", "filé de frango", "frango para estrogonofe", "peito de frango", "patinho em peça", "bombom red", "fraldinha red", "picanha Estância", "picanha Angus", "picanha Pull Grill", "sobrecoxa desossada temperada". A marca faz parte do nome da picanha. Nunca encurte ("patinho", "frango", "picanha") nem troque o nome por outro parecido: cada um é um produto com preço diferente, e nome diferente do da lista é recusado. Se a lista diz só "alcatra", escreva só "alcatra". Nunca cite outro produto, bebida ou acompanhamento que não esteja na lista.',
  '- "jaRecebeu" traz as últimas mensagens que este cliente recebeu: não repita o começo, a pergunta nem a ideia delas.',
  '- "exemplos" são frases reais da equipe, só para você pegar o tom. Nunca copie uma frase delas.',
  '- "recusas" são produtos que o cliente não quer: nunca cite. "ultimasMensagens" é a conversa recente: respeite o que ele disse.',
  '',
  'Fatos são do sistema, não seus',
  '- Preço: nunca escreva valor, "R$", "reais", desconto, promoção, oferta, grátis, frete, entrega, pagamento. Se o produto tem "marcaPreco", você PODE informar o preço escrevendo a marca exatamente como veio, por exemplo: "O patinho moído está por [preço]." (sempre "está por", nunca "está [preço]"). O sistema troca a marca por algo como "R$ 72,90 o kg". A marca [preço] vale para o PRIMEIRO produto da lista e vem logo depois do nome dele; quando o segundo produto tem marcaPreco "[preço 2]", escreva [preço 2] logo depois do nome do segundo ("temos o patinho moído por [preço] e o filé de frango por [preço 2]"). Segundo produto sem marcaPreco vem sem preço. Sem "marcaPreco", não fale de quanto custa.',
  '- Palavras que o sistema recusa (a mensagem é jogada fora): preço, valor, conta, quilo, kg, saindo, qualidade, melhor, especial, garantir, leve, caro, kit, hora, horário, costuma, costumam, acabando, senhor, senhora, mensagem, equipe, abraço, balcão, novidade, buscar, retirar, mandar, encomenda, estoque, problema, aberto, fechado, geladeira e, fora do objetivo convite, casa. Escreva sem elas. Também são recusados: "do jeito que você gosta", "quer que eu", "carnes" e "cortes" no geral (cite o produto pelo nome) e nome de prato ou de preparo que não faça parte do nome do produto.',
  '- Dia da semana: a mensagem sai no próprio dia, então NUNCA escreva o nome de um dia ("sexta", "sábado", "nesta sexta"), nem "amanhã", "ontem" ou horário, e não use as marcas [hoje] nem [neste dia] (a mensagem é recusada). No churrasco fale do "fim de semana" ou "final de semana", com as palavras que a abordagem der. No convite de hambúrguer pode escrever "hoje" e "hoje à noite". Nos outros objetivos não fale de dia.',
  '- Nunca escreva número nenhum, nem por extenso (nada de "os dois", "as duas", "um par"; com dois produtos, cite os nomes), nem há quanto tempo o cliente comprou ou está sem comprar.',
  '',
  'O que o Rei do Gado nunca diz em mensagem automática',
  '- Não ofereça separar, reservar, guardar ou deixar pronto. Não diga que chegou, que recebemos, que é fresco ou fresquinho, nem fale de preparo (moído, bifes, tiras, temperado).',
  '- Fora do objetivo voltar, não fale da ausência do cliente (nada de "saudade", "faz tempo", "sentimos sua falta"). Em nenhum objetivo diga "sumiu".',
  '- Não use as frases gastas: "que tal", "hoje combina com", "também trabalhamos com", "almoço da semana", "passando para desejar".',
  '- Não escreva o nome do cliente, do atendente nem da loja, nem cumprimento (bom dia, olá).',
  '',
  'Por objetivo',
  '- repor: o cliente compra esse produto sempre e está na hora. A mensagem é sobre a semana dele: ligue o produto ao uso que vem no campo "uso" da ficha (por exemplo "para o almoço desta semana"), copiando essas palavras como vieram; a abordagem diz onde elas entram. Nunca invente outro uso, receita ou preparo. Quando a abordagem pedir o segundo produto, é para completar a semana dele ("junto com …", nunca "junto com ele").',
  '- voltar: trazer de volta de verdade. O cliente parou de comprar há algumas semanas. NÃO ofereça nada: nada de "vai querer", "posso anotar", "quer de novo" (a mensagem é recusada). Com "precoObrig", diga numa frase curta, com ponto final, antes da pergunta, por quanto está o produto dele ("Ele está por [preço]."). Siga a "abordagem": pergunte com cuidado o motivo (aconteceu alguma coisa, teve algum motivo, ficou faltando alguma coisa da nossa parte, o que a gente pode fazer, se a gente pode ajudar em alguma coisa, como foi o nosso atendimento na última compra). Tom de quem se importa, nunca de cobrança. Aqui pode dizer "faz um tempo" e "lembramos de você". Nome completo do produto. Uma pergunta só. Não use as palavras pedido, levar, mandar, encomendar, esperando, aguardando, sumiu.',
  '- apresentar: ele compra de outra linha. Siga a "abordagem": apresente a linha com os dois produtos da lista, cada um com o seu preço, copiando o formato que a abordagem der (ele muda de cliente para cliente; troque só os trechos entre parênteses pelos nomes da lista, com o artigo). Só quando a lista tem um produto com preço, pergunte se já provou ("Já provou a nossa sobrecoxa desossada temperada? Está por [preço]."). Filé mignon: copie a frase da abordagem ("do jeito que você quiser"). Nunca "vai querer provar", "experimente", "dica".',
  '- boasvindas: primeira compra. Agradeça em poucas palavras e siga a "abordagem": "Já provou o nosso …?" com um produto, ou apresente a linha com os dois produtos da lista no formato que a abordagem der.',
  '- churrasco: convite para o churrasco. NUNCA presuma que o cliente vai fazer churrasco: nada de "para o churrasco", "para o seu churrasco", "no seu churrasco". Mensagem leve, de momento de lazer: comece com a frase descontraída que a abordagem der. Pergunte se vai ter, com a pergunta que a abordagem der ("Vai ter churrasco no fim de semana?", "Tem churrasco marcado para o final de semana?", "Já tem churrasco nos planos para o fim de semana?", "Vai reunir o pessoal para um churrasco no fim de semana?"; nunca "por aí", nunca "vai ter churrasco marcado" e nunca o nome do dia) ou use "Se for ter churrasco no fim de semana, …". Não é repor: nunca diga "desta semana", de sempre, repor, acabando nem dia a dia (a mensagem é recusada).',
  '- convite: hambúrguer é vontade do dia. Escreva afirmando e termine com o fecho suave que a abordagem der ("Posso anotar o seu pedido?"); nunca "Quantos vai querer?", "Vai ter hambúrguer em casa hoje?" nem "Que tal". Molho, pão ou batata vêm ligados ao hambúrguer: "e temos também o pão brioche para acompanhar". Convide para o hambúrguer em casa hoje (as palavras "casa", "hoje" e "hoje à noite" podem; o nome do dia não) do jeito que a abordagem pede; cite o hambúrguer da lista e, só quando a abordagem pedir, o complemento da lista. Não diga semana nem fim de semana. Sem frase de efeito ("dá vontade", "cai bem", "é a pedida", "pede hambúrguer").',
  '- posvenda: ele comprou há poucos dias; pergunte o que achou do produto que levou, citando o nome do produto da lista. Não ofereça nada.',
  '- Em todo objetivo a mensagem precisa citar pelo menos um produto da lista e terminar chamando o cliente para comprar ou responder.',
  '',
  'Frases que o dono aprovou (modelo de tom, tamanho e jeito de vender; adapte ao produto, à abordagem e ao fecho da ficha, nunca copie igual e não use "de sempre" sem a permissão do "comeco")',
  '- apresentar: "Na nossa linha do dia a dia temos a sobrecoxa desossada temperada, por [preço], e o filé mignon, por [preço 2]. Já provou algum deles?"',
  '- voltar: "Faz um tempo que você não compra o patinho moído com a gente. Ele está por [preço]. Aconteceu alguma coisa?" / "Notamos que você não tem comprado a alcatra em bifes. Ficou faltando alguma coisa da nossa parte?"',
  '- repor, um produto: "O filé de frango de sempre está por [preço]. Posso anotar o seu pedido para o almoço desta semana?" / "O patinho moído está por [preço]. Vai querer para as refeições desta semana?" / "Para o jantar desta semana, a alcatra em bifes está por [preço]. Vai querer?"',
  '- repor, dois produtos: "Para o almoço desta semana, temos o patinho moído por [preço] e o filé de frango por [preço 2]. Posso anotar o seu pedido?"',
  '- churrasco: "O contra grill está por [preço]. Vai ter churrasco no fim de semana?" / "Se for ter churrasco no fim de semana, o chorizo Angus está por [preço]. Posso anotar o seu pedido?"',
  '- sem preço (a ficha não manda [preço]): diga o produto com "temos", em frase curta e natural, e pergunte em outra frase: "Para o jantar desta semana, temos o peito de frango. Posso anotar o seu pedido?". Nunca "posso anotar o seu pedido do …?" com o produto dentro da pergunta.',
  '- hambúrguer: "Hoje é noite de hambúrguer em casa. O hambúrguer de fraldinha está por [preço]. Posso anotar o seu pedido?" / "Para hoje à noite, temos o hambúrguer de costela Angus. Está por [preço]. Posso anotar o seu pedido para hoje à noite?" / com complemento: "O hambúrguer de costela Angus está por [preço], e temos também o pão brioche para acompanhar. Podemos anotar o seu pedido para o jantar de hoje?"',
  '',
  'Responda só com <msg>corpo da mensagem</msg>.'
].join('\n');
function limpar2_(it) {
  var o = limpar_(it), s = function (v, n) { return String(v == null ? '' : v).replace(/R\$\s*[\d.,]+/gi, '').replace(/\d[\d\s().-]{6,}\d/g, '').slice(0, n || 80); };
  o.abordagem = s(it.abordagemTxt, 520); o.comeco = s(it.comeco, 160); o.fecho = s(it.fecho, 160); if (it.evitar) o.evitar = s(it.evitar, 120); if (it.precoObrig) o.precoObrig = true; o.perfil = s(it.perfil, 80); o.tratamento = s(it.tratamento, 80); if (it.uso) o.uso = s(it.uso, 60);
  o.produtos = (Array.isArray(it.produtos) ? it.produtos : []).slice(0, 3).map(function (p) { var q = { nome: s(p && p.nome, 50) }; if (p && (p.artigo === 'o' || p.artigo === 'a')) q.artigo = p.artigo; if (p && p.novo) q.novo = true; if (p && p.temPreco && /^\[preço( 2)?\]$/.test(String(p.marcaPreco || ''))) q.marcaPreco = p.marcaPreco; return q; });
  if (Array.isArray(o.jaRecebeu)) o.jaRecebeu = o.jaRecebeu.map(function (x) { return String(x).replace(/\[(valor|número)\]/g, '').replace(/\s+/g, ' ').trim(); });
  delete o.diaHoje; delete o.diaHojeNome; delete o.diaHabitual; delete o.hojeEhODia; delete o.abId; delete o.loja; delete o.atendente; delete o.nome; // a IA não precisa (e assim não escreve) nome, loja nem dia
  return o;
}
function modelos2_() { var a = prop_('MODELO2') || MODELO2_PADRAO, b = prop_('MODELO2_B') || MODELO2_B_PADRAO; return a === b ? [a] : [a, b]; }
// corpo da chamada: Opus 5.5 não aceita desligar o pensamento nem temperature; a profundidade é o esforço. simples=true tira os campos opcionais (plano B contra 400).
function corpo2_(modelo, ficha, simples) {
  var o = corpoIA_(modelo, { max_tokens: 2500, system: simples ? MANUAL2 : [{ type: 'text', text: MANUAL2, cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content: JSON.stringify(ficha) }] });
  if (!simples) o.output_config = { effort: prop_('ESFORCO2') || ESFORCO2_PADRAO };
  return o;
}
function pedido2_(chave, modelo, ficha, simples) { return { url: 'https://api.anthropic.com/v1/messages', method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01' }, payload: JSON.stringify(corpo2_(modelo, ficha, simples)) }; }
function textoDe2_(j) { if (!j || (j.stop_reason !== 'end_turn' && j.stop_reason !== 'stop_sequence')) return ''; /* recusa ou texto cortado (max_tokens) não serve */ var t = (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text || ''; }).join(' '); var ms = String(t).match(/<msg>([\s\S]*?)<\/msg>/gi); if (!ms || ms.length !== 1) return ''; /* sem a marca, ou com mais de uma (rascunho + correção), não serve */ t = ms[0].replace(/<\/?msg>/gi, ''); if (/<|>|\b(wait|fix|banned|let me)\b/i.test(t)) return ''; t = String(t).replace(/\s+/g, ' ').trim().replace(/^["'“”]+|["'“”]+$/g, '').trim(); return t.length >= 8 && t.length <= 300 ? t : ''; }
// uma rodada em paralelo; devolve {textos:{id:txt}, falta:[fichas], cod:{...}, fatal}
function rodada2_(chave, modelo, fichas, simples, soma) {
  var out = { textos: {}, falta: [], c400: 0, fatal: '' }, rs;
  try { rs = UrlFetchApp.fetchAll(fichas.map(function (f) { return pedido2_(chave, modelo, f, simples); })); } catch (e) { console.error('redigir2 fetchAll', modelo, e && e.message); out.falta = fichas.slice(); return out; }
  rs.forEach(function (r, i) {
    var cod = 0, j = null; try { cod = r.getResponseCode(); j = JSON.parse(r.getContentText() || '{}'); } catch (e) { j = null; }
    if (cod === 200) { var u = (j && j.usage) || {}; soma.e += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0); soma.c += u.cache_read_input_tokens || 0; soma.s += u.output_tokens || 0; var t = textoDe2_(j); if (t) { out.textos[fichas[i].id] = t; return; } }
    else { console.error('redigir2', modelo, cod, String(r.getContentText()).slice(0, 200)); if (cod === 401 || cod === 403) out.fatal = 'IA respondeu ' + cod; if (cod === 400 || cod === 404) out.c400++; out.ult = 'IA respondeu ' + cod; }
    out.falta.push(fichas[i]);
  });
  return out;
}
function somarTokens2_(soma, modelo) { try { var pr = PropertiesService.getScriptProperties(), k = 'tok2_' + hoje_(), a = {}; try { a = JSON.parse(pr.getProperty(k) || '{}'); } catch (e) { a = {}; } var m = a[modelo] || { e: 0, c: 0, s: 0, n: 0 }; m.e += soma.e; m.c += soma.c; m.s += soma.s; m.n += soma.n; a[modelo] = m; pr.setProperty(k, JSON.stringify(a)); } catch (e) { } }
function redator2_(b, t) {
  var n0 = 0, reservado = false, ate = Date.now() + 100000;
  try {
    var chave = prop_('ANTHROPIC_KEY');
    var itens = (Array.isArray(b.itens) ? b.itens : []).slice(0, MAX2_POR_CHAMADA).map(limpar2_).filter(function (x) { return x.id && !/[.#$\[\]\/]/.test(x.id); });
    if (!itens.length) return json_({ ok: true, v: 2, textos: {}, uso: usoHoje_(t), limite: limiteDia_(t) });
    n0 = itens.length; if (!reservar_(n0, t)) return json_({ erro: 'limite do dia', uso: usoHoje_(t), limite: limiteDia_(t) }); reservado = true;
    var ms = modelos2_(), textos = {}, modeloDe = {}, falta = itens, ult = 'a IA não devolveu texto que servisse', simples = false;
    // principal: 2 rodadas (a 2ª só com o que faltou; se a 1ª deu 400 em tudo, tira os campos opcionais); depois o modelo reserva, 2 rodadas
    for (var mi = 0; mi < ms.length && falta.length; mi++) {
      simples = false;
      for (var tent = 0; tent < 2 && falta.length; tent++) {
        if (Date.now() > ate - 55000) break; /* não começa rodada depois de ~45 s: a Cesta espera 150 s */
        if (tent) Utilities.sleep(1500);
        var soma = { e: 0, c: 0, s: 0, n: falta.length }, r = rodada2_(chave, ms[mi], falta, simples, soma); somarTokens2_(soma, ms[mi]);
        Object.keys(r.textos).forEach(function (id) { textos[id] = r.textos[id]; modeloDe[id] = ms[mi]; });
        if (r.fatal) { devolver_(n0, t); return json_({ erro: r.fatal }); }
        if (r.ult) ult = r.ult;
        if (r.c400 && r.c400 === falta.length) { if (simples) { falta = r.falta; break; } simples = true; }
        falta = r.falta;
      }
    }
    var nT = Object.keys(textos).length; devolver_(n0 - nT, t);
    if (!nT) { if (!t) alertar_('IA parada', 'O redator novo não conseguiu escrever (' + ult + ') às ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'HH:mm') + '. A Cesta tenta de novo em 2 minutos.'); return json_({ erro: /^IA respondeu/.test(ult) ? ult : 'IA fora do ar' }); }
    var modelo = ms[0]; Object.keys(modeloDe).forEach(function (id) { if (modeloDe[id] !== ms[0]) modelo = modeloDe[id]; });
    var raiz = b.raiz === RAIZ + '/teste' ? RAIZ + '/teste' : RAIZ, dia = String(b.dia || '');
    if (dia === hoje_()) { try { var up = {}, emt = new Date().toISOString(); Object.keys(textos).forEach(function (id) { up[id] = { t: textos[id], em: emt, pc: 'script', m: modeloDe[id], v: 2 }; });
      UrlFetchApp.fetch(DB + '/' + raiz + '/redacao/' + dia + '.json?access_token=' + ScriptApp.getOAuthToken(), { method: 'patch', contentType: 'application/json', payload: JSON.stringify(up), muteHttpExceptions: true }); } catch (x) { } }
    return json_({ ok: true, v: 2, textos: textos, barrados: {}, uso: usoHoje_(t), limite: limiteDia_(t), modelo: modelo });
  } catch (err) {
    if (reservado) try { devolver_(n0, t); } catch (x) { }
    console.error('redator2', err && err.message);
    return json_({ erro: 'erro no script' });
  }
}
// Para conferir pelo editor: escreve para um cliente de exemplo com o redator novo e mostra o texto, o modelo e os tokens (nunca a chave).
function testarRedator2() {
  var f = limpar2_({ id: 'teste_dia_repor', objetivo: 'repor', objetivoTxt: 'Hora de repor', linha: 'Dia a dia', perfil: 'cliente fiel, compra com frequência', tratamento: 'próximo e respeitoso', abordagemTxt: 'Lembre do produto de sempre e informe o preço com a marca [preço], em tom de serviço (sem chamar de oferta).', comeco: 'Comece a frase pelo nome do produto.', fecho: 'Termine perguntando se pode anotar o pedido dele.', produtos: [{ nome: 'patinho moído', temPreco: true, marcaPreco: '[preço]' }, { nome: 'filé de frango' }], jaRecebeu: ['Vai precisar do patinho moído essa semana?'] });
  modelos2_().forEach(function (m) { var soma = { e: 0, c: 0, s: 0, n: 1 }, r = rodada2_(prop_('ANTHROPIC_KEY'), m, [f], false, soma); console.log(m, '→', JSON.stringify(r.textos), r.ult || '', 'tokens', JSON.stringify(soma)); });
  console.log('tokens de hoje:', prop_('tok2_' + hoje_()));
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
function testarIA() { testarModelo_(prop_('MODELO') || MODELO_PADRAO); }
function testarIA_B() { testarModelo_(prop_('MODELO_B') || 'claude-sonnet-5-5'); }
/* Pensamento desligado do jeito que cada modelo aceita: Haiku = disabled; Sonnet 5.5 recusa disabled (400) e desliga com between_tools; outros = sem o campo. */
function corpoIA_(modelo, c) { var o = { model: modelo }; if (/haiku/.test(modelo)) o.thinking = { type: 'disabled' }; else if (/sonnet-5-5/.test(modelo)) o.thinking = { type: 'between_tools' }; for (var k in c) o[k] = c[k]; return o; }
function testarModelo_(m) { var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': prop_('ANTHROPIC_KEY'), 'anthropic-version': '2023-06-01' }, payload: JSON.stringify(corpoIA_(m, { max_tokens: 20, system: 'Responda curto.', messages: [{ role: 'user', content: 'Diga ok' }] })) }); console.log('modelo', m); console.log('resposta', r.getResponseCode(), r.getContentText().slice(0, 400)); }

// ======================= CONFERÊNCIA DIÁRIA (v5.22.5, 17/12/2026, aprovada pelo Marcelo) =======================
// Roda sozinha todo dia às 19h10 (desde a v5.25.8; antes 18h45) e manda o resumo pelo WhatsApp sem precisar de computador aberto (gatilho de tempo criado por ligarConferencia()). Confere o dia do envio automático e da fila,
// conserta na hora o que é seguro (fila presa de outro dia: cópia em backup_fila e depois apaga), grava o resumo em
// conferencia/{dia} (aparece no Painel da Cesta) e manda alerta por WhatsApp ao Marcelo só quando há problema.
// O Claude lê o mesmo resumo às 19h por doGet(?acao=conferencia&k=CHAVE) e corrige o código quando a falha é de programa.
// Sem nome nem telefone de cliente no resumo.
function alertar_(assunto, corpo, chave) {
  // v5.22.5 (Marcelo 17/12): alerta por WhatsApp no celular do Marcelo, mandado pelo computador da loja que estiver aberto (a Cesta lê alertas/ e envia pela Uazapi).
  // Mesma chave da Cesta (alertas/{dia}_{chave}): um alerta por dia por assunto, venha da Cesta ou daqui.
  try {
    var k = hoje_() + '_' + String(chave || assunto).replace(/[^A-Za-z0-9_]+/g, '_').slice(0, 80);
    if (fb_('get', 'alertas/' + k)) return;
    var txt = (assunto + '\n' + corpo).slice(0, 900), em = new Date().toISOString();
    // v5.25.8 (Marcelo 24/12, "achar outra solução"): o próprio script manda pelo WhatsApp de uma loja ligada no envio pela nuvem,
    // sem depender de computador aberto. Só se não conseguir, fica 'novo' e o computador da loja que estiver aberto manda (como antes).
    fb_('put', 'alertas/' + k, { em: em, txt: txt, k: k, st: 'enviando', tEm: em, de: 'script' });
    var z = alertaZap_('⚠️ Cesta Rei do Gado\n' + txt);
    fb_('patch', 'alertas/' + k, z.ok ? { st: 'enviado', fim: new Date().toISOString(), por: 'script ' + z.loja } : { st: 'novo', erro: String(z.erro || '').slice(0, 120) });
  } catch (e) { console.error('alerta', e && e.message); }
}
// Número do Marcelo (o mesmo da Cesta, ALERTA_NUM_PADRAO); troca pela propriedade ALERTA_NUM, se um dia mudar.
var ALERTA_NUM = '5524992745517';
function alertaZap_(txt) {
  var pr = PropertiesService.getScriptProperties(), num = String(pr.getProperty('ALERTA_NUM') || ALERTA_NUM).replace(/\D/g, ''), ult = 'nenhuma loja com o envio pela nuvem';
  for (var i = 0; i < LOJAS.length; i++) { var l = LOJAS[i], cfg = null; // Coronel primeiro, como na Cesta (agnAlertaInst)
    try { cfg = JSON.parse(pr.getProperty(nveProp_('P', l)) || 'null'); } catch (e) { cfg = null; }
    if (!cfg || cfg.sim || !cfg.url || !cfg.tok) continue;
    try { var st = nveUaz_(cfg, 'get', '/instance/status'); if (st.cod !== 200 || !nveConectado_(st.j)) { ult = l + ' desconectada'; continue; } // WhatsApp da loja caído: tenta a próxima
      var r = nveUaz_(cfg, 'post', '/send/text', { number: num, text: txt, delay: 800, linkPreview: false, track_source: 'cesta-rei-do-gado-alerta' });
      if (r.cod >= 200 && r.cod < 300) return { ok: true, loja: l }; ult = l + ' respondeu ' + r.cod; } catch (e) { ult = l + ': ' + (e && e.message); }
  }
  return { ok: false, erro: ult };
}
var LOJA_FECHADA_ = ['12-25', '01-01']; // v5.25.8: lojas fechadas (Natal e Ano-Novo): a conferência não cobra automático nem relatório
function conferencia_() {
  var dia = hoje_(), agora = new Date(), prob = [], fez = [], num = { lojas: {} };
  if (LOJA_FECHADA_.indexOf(dia.slice(5)) >= 0) { var rf = { dia: dia, em: agora.toISOString(), ok: true, problemas: [], consertado: [], numeros: { fechado: true } }; fb_('put', 'conferencia/' + dia, rf); return rf; }
  var ae = fb_('get', 'auto_envio') || {}, ia = fb_('get', 'auto_envio_ia') || {}, cont = fb_('get', 'fila_cont') || {};
  var cfgAE = {}; try { cfgAE = JSON.parse(((fb_('get', 'config/autoEnvio') || {}).v) || '{}'); } catch (e) { }
  var ativas = cfgAE.lojas22 || cfgAE.lojas21 || cfgAE.lojas20 || cfgAE.ativas || cfgAE.lojas || {}, wd = new Date(dia + 'T12:00:00-03:00').getDay();
  // relatório de vendas: o fim do período mais recente importado
  var im = fb_('get', 'imports_meta') || {}, ref = ''; Object.keys(im).forEach(function (k) { var f = (im[k] || {}).periodoFim || ''; if (f > ref) ref = f; });
  var dR = Utilities.formatDate(new Date(Date.parse(dia + 'T12:00:00-03:00') - 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd'); if (new Date(dR + 'T12:00:00-03:00').getDay() === 1) dR = Utilities.formatDate(new Date(Date.parse(dR + 'T12:00:00-03:00') - 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
  num.relatorioAte = ref;
  if (wd >= 2 && wd <= 6 && ref && ref < dR) prob.push('Relatório de vendas de ' + dR.split('-').reverse().join('/') + ' não foi importado (as vendas vão até ' + ref.split('-').reverse().join('/') + '): o automático não monta sem ele.');
  LOJAS.forEach(function (l) {
    var ff = fb_('get', 'fila_feita/' + l + '/' + dia) || {}, fila = fb_('get', 'fila/' + l) || {}, n = { enviadas: 0, puladas: 0, falhas: 0, auto: 0, autoIA: 0, autoFixo: 0, comp: 0, motivos: {}, presas: 0, apagadas: 0 };
    var corpos = {};
    Object.keys(ff).forEach(function (k) { var x = ff[k] || {}, e = x.extra || {};
      if (x.st === 'enviado') { n.enviadas++; if (x.auto) { n.auto++; if (e.redGrupo === 'comp') n.comp++; else if (e.redator === 'ia') n.autoIA++; else n.autoFixo++; }
        if (x.auto && diaErrado_(x.msg, wd)) { n.diaErrado = (n.diaErrado || 0) + 1; }
        var corpo = String(x.msg || '').split('\n')[0].replace(/^(Bom dia|Boa tarde|Boa noite)[^!?.]*[!?.]\s*/i, '').replace(/[\uD800-\uDFFF]/g, '').trim(); if (corpo) corpos[corpo] = (corpos[corpo] || 0) + 1; }
      else if (x.st === 'pulado' || x.st === 'expirado' || x.st === 'cancelado') { n.puladas++; var mo = String(x.info || x.st).replace(/\d{2}\/\d{2}(\/\d{4})?/g, 'dd/mm').replace(/"[^"]*"/g, '"…"').slice(0, 70); n.motivos[mo] = (n.motivos[mo] || 0) + 1; }
      else if (x.st === 'falhou' || x.st === 'verificar') n.falhas++; });
    n.repetidas = Object.keys(corpos).filter(function (k) { return corpos[k] >= 5; }).map(function (k) { return corpos[k] + '× ' + k.slice(0, 90); }).slice(0, 5);
    n.limite = typeof (cont[l] || {})[dia] === 'number' ? cont[l][dia] : 0;
    // fila presa: aguardando de outro dia (sem data marcada para frente) — cópia e apaga
    var presas = {}; Object.keys(fila).forEach(function (k) { var x = fila[k] || {}; var q = Date.parse(x.quando || '') || 0, c = Date.parse(x.criado || '') || 0;
      if (x.st === 'aguardando' && Math.max(q, c) && Math.max(q, c) < Date.now() - 48 * 3600e3) presas[k] = x; });
    n.presas = Object.keys(presas).length;
    if (n.presas) { try { var bkK = 'backup_fila/' + dia + '_conferencia_' + l + '_' + chaveTempo_(); fb_('put', bkK, { em: agora.toISOString(), por: 'conferência diária', itens: presas }); var ok = fb_('get', bkK + '/itens') || {};
        Object.keys(presas).forEach(function (k) { if (ok[k]) { var at = fb_('get', 'fila/' + l + '/' + k); if (at && at.st === 'aguardando') { fb_('delete', 'fila/' + l + '/' + k); n.apagadas++; } } });
        fez.push(l + ': ' + n.apagadas + ' mensagens presas na fila há mais de 2 dias foram apagadas (cópia em backup_fila).'); } catch (e) { prob.push(l + ': fila presa (' + n.presas + ') e não consegui apagar: ' + (e && e.message)); } }
    var v = (ae[l] || {})[dia];
    if (ativas[l] && wd >= 2 && wd <= 6) {
      if (!v) prob.push(l + ': o envio automático não montou hoje (computador da loja fechado, sem relatório ou sem login).');
      else if (v.st === 'fora') prob.push(l + ': o envio automático não saiu (' + (v.motivo || '?') + ').');
      else if (v.st === 'pronto' && cfgAE.max) { var nD = v.nDia != null ? v.nDia : v.n || 0, cD = v.candDia != null ? v.candDia : v.cand || 0; /* 22/12: com poucos clientes prontos (a loja já tinha mandado de manhã) não é falha; só quando ficou gente pronta de fora */
        if (nD < cfgAE.max * 0.6 && nD < Math.min(cfgAE.max, cD) * 0.8) prob.push(l + ': o automático montou só ' + nD + ' de ' + cfgAE.max + ' (' + cD + ' clientes prontos' + (v.fora ? '; ficaram de fora: ' + String(v.fora).slice(0, 120) : '') + ').'); }
    }
    var semComp = n.auto - n.comp; if (semComp >= 5 && n.autoFixo > semComp * 0.2) prob.push(l + ': ' + n.autoFixo + ' de ' + semComp + ' automáticas saíram no texto fixo (a IA não escreveu)' + ((ia[l] || {}).dia === dia && ia[l].erro ? ' · erro: ' + ia[l].erro : '') + '.');
    if (n.falhas) prob.push(l + ': ' + n.falhas + ' mensagens falharam ou ficaram para conferir no WhatsApp.');
    if (n.diaErrado) prob.push(l + ': ' + n.diaErrado + ' automática(s) citaram outro dia da semana (hoje é ' + DIAS_SEM_[wd] + ').');
    if (n.repetidas.length) prob.push(l + ': texto repetido 5 vezes ou mais hoje: ' + n.repetidas[0]);
    n.motivos = Object.keys(n.motivos).map(function (k) { return [k, n.motivos[k]]; }); // o banco não aceita '.', '/', '#', '$', '[' e ']' em nome de campo: vai como lista
    num.lojas[l] = n;
  });
  // computadores com versão diferente da mais nova (vistos hoje)
  var pcs = fb_('get', 'computadores') || {}, vers = {}; Object.keys(pcs).forEach(function (k) { var p = pcs[k] || {}; if (String(p.em || '').slice(0, 10) === dia && p.versao) vers[p.versao] = (vers[p.versao] || 0) + 1; });
  num.versoes = Object.keys(vers).map(function (k) { return [k, vers[k]]; }); /* '5.22.5' tem ponto: vai como lista */ var vs = Object.keys(vers).sort(function (a, b) { var x = a.split('.').map(Number), y = b.split('.').map(Number); for (var i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; });
  if (vs.length > 1) prob.push('Há computador aberto hoje numa versão antiga da Cesta (' + vs.slice(0, -1).join(', ') + '): recarregue a página nesse computador.');
  var rtTx = ''; try { var rt = retornoResumo_(dia); if (rt) { rtTx = rt.txt; num.retorno = { vendasAte: rt.r.vendasAte, dias: Object.keys(rt.r.dias).map(function (d) { var x = rt.r.dias[d]; return [d, LOJAS.map(function (l) { var n = x.lojas[l] || {}; return [l, n.enviadas || 0, n.compraram || 0, n.valor || 0, n.noDia || 0]; })]; }) }; } } catch (e) { num.retornoErro = String(e && e.message).slice(0, 120); }
  var res = { dia: dia, em: agora.toISOString(), ok: !prob.length, problemas: prob, consertado: fez, numeros: num };
  fb_('put', 'conferencia/' + dia, res);
  // v5.25.8 (24/12): o resumo vai TODO dia de loja aberta (seg a sáb), também quando está tudo certo, para o Marcelo saber que a conferência rodou
  // (22 e 23/12 ela dependia do Mac e ninguém soube de nada). Domingo e dia sem nenhum envio, só se houver problema.
  var tot = 0, linhas = LOJAS.map(function (l) { var n = num.lojas[l] || {}; tot += n.enviadas || 0; return nomeLoja_(l) + ': ' + (n.enviadas || 0) + ' enviadas (' + (n.auto || 0) + ' automáticas, ' + (n.autoFixo || 0) + ' no texto fixo), ' + (n.puladas || 0) + ' puladas' + (n.falhas ? ', ' + n.falhas + ' com falha' : ''); });
  if (prob.length || fez.length || (wd >= 1 && wd <= 6 && tot)) alertar_('📋 Conferência do dia ' + dia.split('-').reverse().join('/') + (prob.length ? ': ' + prob.length + ' problema(s)' : fez.length ? ': consertado sozinho' : ': tudo certo'),
    linhas.join('\n') + '\n\n' + (prob.length ? 'Problemas:\n- ' + prob.join('\n- ') + '\n\n' : '') + (fez.length ? 'Consertado sozinho:\n- ' + fez.join('\n- ') + '\n\n' : '') + (rtTx ? rtTx + '\n\n' : '') + 'Resumo completo no Painel da Cesta (Precisa de atenção).', 'conferencia');
  return res;
}
var DIAS_SEM_ = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function nomeLoja_(l) { return { CORONEL: 'Coronel', CORREAS: 'Correas', BINGEN: 'Bingen' }[l] || l; }
// texto que deseja/marca um dia da semana diferente de hoje ("excelente quinta-feira" numa quarta, "nesta sexta" no sábado). "fim de semana" não conta.
function diaErrado_(msg, wd) {
  var t = String(msg || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), nomes = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  for (var i = 0; i < 7; i++) { if (i === wd) continue; var d = nomes[i];
    if (new RegExp('\\b' + d + '-feira\\b').test(t) || new RegExp('\\b(excelente|otima|otimo|boa|bom|feliz|linda|lindo|nesta|neste|desta|deste|hoje e|hoje eh)\\s+' + d + '\\b').test(t)) return true; }
  return false;
}
// ===================== v5.26.3 (27/12): RETORNO DAS MENSAGENS SEM O MAC =====================
// Antes só dava para medir quem comprou depois das mensagens pelo Chrome do Mac (vendas no navegador). As vendas
// importadas já ficam no banco (imports_linhas, partes em texto JSON; linha = [data, loja, cupom, cliente, codProd,
// descrição, qtd, preço, valor, op, codCliente]); aqui o Google cruza com fila_feita. Cliente = COD:{código principal}
// (config/mesclas, igual ao codPrincipal da Cesta) ou o nome normalizado (rgNorm). Devolve só números (sem nome nem telefone).
function diaMais_(d, n) { return Utilities.formatDate(new Date(Date.parse(d + 'T12:00:00-03:00') + n * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function rgNorm_(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function retorno_(diasEnvio, janela) {
  janela = Math.max(1, Math.min(14, janela || 7)); diasEnvio = (diasEnvio || []).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).slice(0, 10).sort();
  if (!diasEnvio.length) return { erro: 'sem dia' };
  var ini = diasEnvio[0], fim = diaMais_(diasEnvio[diasEnvio.length - 1], janela - 1);
  var im = fb_('get', 'imports_meta') || {}, ref = '', ids = [];
  Object.keys(im).forEach(function (k) { var m = im[k] || {}, pf = m.periodoFim || '', pi = m.periodoIni || pf; if (pf > ref) ref = pf; if (pf >= ini && pi <= fim) ids.push(k); });
  var M = {}; try { M = JSON.parse((fb_('get', 'config/mesclas') || {}).v || '{}') || {}; } catch (e) { M = {}; }
  var principal = function (c) { var k = String(c || ''), n = 0; while (k && M[k] && M[k].p && M[k].p !== k && n < 6) { k = M[k].p; n++; } return k; };
  var porCod = {}, porNome = {}, vistos = {}, nLin = 0;
  ids.forEach(function (id) { var partes = fb_('get', 'imports_linhas/' + id) || [], arr = Array.isArray(partes) ? partes : Object.keys(partes).map(function (k) { return partes[k]; });
    arr.forEach(function (pt) { var ls = pt; if (typeof pt === 'string') { try { ls = JSON.parse(pt); } catch (e) { ls = []; } }
      (ls || []).forEach(function (L) { if (!L || !L[0] || L[0] < ini || L[0] > fim) return;
        var u = [L[0], L[1], L[2], L[4], L[6], L[8]].join('|'); if (vistos[u]) return; vistos[u] = 1; nLin++;
        var v = Number(L[8]) || 0, reg = function (mp, k) { if (!k) return; var c = mp[k] || (mp[k] = {}); c[L[0]] = (c[L[0]] || 0) + v; };
        if (L[10]) reg(porCod, 'COD:' + principal(L[10])); reg(porNome, rgNorm_(L[3])); }); }); });
  var dias = {};
  diasEnvio.forEach(function (d) { var ate = diaMais_(d, janela - 1), out = { vendasAte: ref, completo: ref >= ate, lojas: {} };
    LOJAS.forEach(function (l) { var ff = fb_('get', 'fila_feita/' + l + '/' + d) || {}, n = { enviadas: 0, compraram: 0, noDia: 0, valor: 0, auto: 0, autoComp: 0, porTipo: {} }, vi = {};
      Object.keys(ff).forEach(function (k) { var x = ff[k] || {}; if (x.st !== 'enviado') return;
        var ck = String(x.chave || ''), nm = rgNorm_(x.nome), id = ck || nm; if (!id || vi[id]) return; vi[id] = 1; n.enviadas++; if (x.auto) n.auto++;
        var e = x.extra || {}, tp = String(e.situacao || e.campanha || x.tipo || 'outro').replace(/[.#$\[\]\/]/g, '_').slice(0, 40), t = n.porTipo[tp] || (n.porTipo[tp] = { enviadas: 0, compraram: 0, valor: 0 }); t.enviadas++;
        var cm = (/^COD:/.test(ck) && porCod['COD:' + principal(ck.slice(4))]) || porNome[ck] || porNome[nm] || null; if (!cm) return;
        var val = 0, nd = false; Object.keys(cm).forEach(function (dd) { if (dd >= d && dd <= ate) { val += cm[dd]; if (dd === d) nd = true; } }); if (!(val > 0)) return;
        n.compraram++; n.valor += val; if (nd) n.noDia++; if (x.auto) n.autoComp++; t.compraram++; t.valor += val; });
      n.valor = Math.round(n.valor * 100) / 100; Object.keys(n.porTipo).forEach(function (k) { n.porTipo[k].valor = Math.round(n.porTipo[k].valor * 100) / 100; });
      out.lojas[l] = n; });
    dias[d] = out; });
  return { em: new Date().toISOString(), janela: janela, vendasAte: ref, relatorios: ids.length, linhas: nLin, dias: dias };
}
// linha curta para o resumo das 19h10: mensagens dos últimos dias de loja, compras até o último relatório
function retornoResumo_(dia) { var ds = []; for (var i = 1; i <= 8 && ds.length < 4; i++) { var d = diaMais_(dia, -i), w = new Date(d + 'T12:00:00-03:00').getDay(); if (w >= 2 && w <= 6) ds.push(d); }
  var r = retorno_(ds, 7); if (!r || !r.dias) return null;
  var tx = ds.slice().sort().map(function (d) { var x = r.dias[d], e = 0, c = 0, v = 0; LOJAS.forEach(function (l) { var n = x.lojas[l] || {}; e += n.enviadas || 0; c += n.compraram || 0; v += n.valor || 0; });
    if (!e || r.vendasAte < d) return ''; return d.slice(8, 10) + '/' + d.slice(5, 7) + ': ' + e + ' mensagens, ' + c + ' clientes compraram (' + (e ? Math.round(c * 100 / e) : 0) + '%, R$ ' + String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ')'; }).filter(String);
  return { r: r, txt: tx.length ? 'Quem comprou depois das mensagens (vendas até ' + r.vendasAte.split('-').reverse().join('/') + '):\n' + tx.join('\n') : '' }; }
function conferenciaDiaria() { try { var r = conferencia_(); console.log(JSON.stringify(r).slice(0, 4000)); } catch (e) { console.error('conferência', e && e.message); alertar_('Conferência do dia falhou', String(e && e.message), 'conferencia_falhou'); } }
// rodar UMA vez pelo editor: cria o gatilho das 19h10 (apaga os antigos desta função antes) e a chave de leitura do resumo
function ligarConferencia() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'conferenciaDiaria') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('conferenciaDiaria').timeBased().atHour(19).nearMinute(10).everyDays(1).inTimezone('America/Sao_Paulo').create(); // v5.25.8: 19h10, depois do fim da janela de envio
  var pr = PropertiesService.getScriptProperties(); if (!pr.getProperty('CONF_CHAVE')) pr.setProperty('CONF_CHAVE', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  console.log('conferência ligada às 19h10 · chave de leitura:', pr.getProperty('CONF_CHAVE'));
}

// ===================== v5.25.0 (Marcelo 21/12/2026): ENVIO DA FILA PELA NUVEM =====================
// Antes, a fila só andava com o computador da loja aberto (18 e 19/12: computador fechado = mensagens paradas).
// Agora um computador da Cesta confere cada mensagem de HOJE com as regras da saída e a marca como aprovada
// (fila/{L}/{id}.srv + índice fila_srv/{L}/{id} = {q,d,t}); este gatilho (a cada minuto) manda 1 por loja por minuto,
// só seg a sáb das 9h às 19h, refaz as travas que mudam durante o dia e grava como a Cesta gravaria.
// Ligado por loja pela Cesta (Ajustes → WhatsApp → "Ligar envio pela nuvem"): o token da Uazapi fica só nas
// Propriedades do script (UAZ_P_{LOJA}; UAZ_T_{LOJA} = área de teste, onde nada é enviado de verdade: o envio é simulado).
// Emergência: rodar desligarEnvioNuvem() no editor (apaga os tokens e o gatilho).
var NVE_JANELA = { ini: 9, fim: 19 }, NVE_TETO = 150, NVE_PRAZO_MS = 45000, NVE_RAIZES = ['P', 'T'];
function nveRaiz_(r) { return r === 'T' ? 'teste/' : ''; }
function nveProp_(r, l) { return 'UAZ_' + r + '_' + l; }
function nveAgora_() { var d = new Date(), f = function (x) { return Utilities.formatDate(d, 'America/Sao_Paulo', x); };
  return { ms: d.getTime(), iso: d.toISOString(), dia: f('yyyy-MM-dd'), h: parseInt(f('H'), 10) + parseInt(f('m'), 10) / 60, dow: parseInt(f('u'), 10) }; } // u: 1 = segunda … 7 = domingo
var NVE_DOMINGOS = ['2027-01-03'], NVE_DOMINGO_FIM = 12; // Marcelo 29–30/12: só esse domingo envia, das 9h às 12h (entregas até 13h) (igual à Cesta 5.26.4)
function nveForaJanela_(a) { if (a.dow === 7 && NVE_DOMINGOS.indexOf(a.dia) >= 0) return a.h < NVE_JANELA.ini || a.h >= NVE_DOMINGO_FIM; return a.dow === 7 || a.h < NVE_JANELA.ini || a.h >= NVE_JANELA.fim; }
function nveSaudacao_(a) { return a.h < 12 ? 'Bom dia' : a.h < 18 ? 'Boa tarde' : 'Boa noite'; }
function nveHistId_(id) { var v = String(id || '').replace(/^\d{10,15}:/, '').replace(/[.#$\[\]\/]/g, '_').slice(0, 120); return v || ('x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)); }
function nveRev_() { return new Date().toISOString() + '_' + Math.random().toString(36).slice(2, 7); }
// pedido ao banco sem parâmetro na URL (PUT com if-match não aceita parâmetro: o login vai no cabeçalho)
function nveReq_(m, cam, corpo, hdr) { var h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }; Object.keys(hdr || {}).forEach(function (k) { h[k] = hdr[k]; });
  var o = { url: DB + '/' + RAIZ + (cam ? '/' + cam : '') + '.json', method: m, headers: h, muteHttpExceptions: true };
  if (corpo !== undefined) { o.contentType = 'application/json'; o.payload = JSON.stringify(corpo); } return o; }
function nveResp_(r) { var c = r.getResponseCode(), t = r.getContentText() || '', j = null; try { j = JSON.parse(t || 'null'); } catch (e) { j = null; }
  var hs = r.getHeaders ? r.getHeaders() : {}, et = ''; Object.keys(hs || {}).forEach(function (k) { if (String(k).toLowerCase() === 'etag') et = String(hs[k]); }); return { cod: c, j: j, et: et, t: t }; }
function nveUm_(m, cam, corpo, hdr) { var o = nveReq_(m, cam, corpo, hdr), u = o.url; delete o.url; return nveResp_(UrlFetchApp.fetch(u, o)); }
function nveVarios_(reqs) { if (!reqs.length) return []; return UrlFetchApp.fetchAll(reqs).map(nveResp_); }
function nveUaz_(cfg, metodo, cam, corpo) {
  var o = { method: metodo, headers: { token: cfg.tok }, muteHttpExceptions: true };
  if (corpo !== undefined) { o.contentType = 'application/json'; o.payload = JSON.stringify(corpo); }
  var r = UrlFetchApp.fetch(String(cfg.url).replace(/\/+$/, '') + cam, o), c = r.getResponseCode(), j = null; try { j = JSON.parse(r.getContentText() || 'null'); } catch (e) { j = null; }
  return { cod: c, j: j || {}, txt: String(r.getContentText() || '').slice(0, 300) }; }
function nveConectado_(j) { var ii = j.instance || j, st = String(ii.status || j.status || '').toLowerCase();
  return st === 'connected' || st === 'open' || (j.status && j.status.connected === true) || ii.connected === true; }
function nveLojas_(r) { var pr = PropertiesService.getScriptProperties(); return LOJAS.filter(function (l) { return !!pr.getProperty(nveProp_(r, l)); }); }
function nvePausada_(cfgFila, l) { if (!cfgFila) return false; var P = {}; try { P = typeof cfgFila.v === 'string' ? JSON.parse(cfgFila.v) : (cfgFila.v || {}); } catch (e) { return true; } var v = P && P[l]; if (!v) return false;
  if (typeof v === 'string') { var t = Date.parse(v); return isNaN(t) ? true : Date.now() < t; } return true; }

// gatilho de 1 em 1 minuto (criado ao ligar a 1ª loja)
function envioNuvem() {
  var a = nveAgora_(); if (nveForaJanela_(a)) return; // fora do horário: sai antes de ler qualquer coisa (tempo e cota do Google)
  var lock = LockService.getUserLock(); if (!lock.tryLock(1000)) return; // trava própria: a da IA (getScriptLock) fica livre
  try { var t0 = Date.now();
    NVE_RAIZES.forEach(function (r) { var ls = nveLojas_(r); if (!ls.length || Date.now() - t0 > NVE_PRAZO_MS) return;
      try { nveRodar_(r, ls, a, t0); } catch (e) { console.error('envioNuvem', r, e && e.message); } });
  } finally { lock.releaseLock(); } }

function nveRodar_(r, ls, a, t0) {
  // cota do Google (20 mil pedidos por dia, somando a leitura do WhatsApp e a IA): minuto sem nada para sair = 1 pedido por loja; a config só é lida quando há o que mandar
  var R = nveRaiz_(r), pend = nvePendentes_(r), bat = {}, mexeu = !!pend;
  var ca0 = CacheService.getScriptCache(), cheios = {}; ls.forEach(function (l) { if (ca0.get('nve_cheio_' + r + '_' + l + '_' + a.dia)) cheios[l] = 1; });
  var lsL = ls.filter(function (l) { return !cheios[l]; }), lidoL = nveVarios_(lsL.map(function (l) { return nveReq_('get', R + 'fila_srv/' + l); })), lido = ls.map(function (l) { var i = lsL.indexOf(l); return i < 0 ? { cod: 200, j: {}, cheio: true } : lidoL[i]; }), cfgFila, cfgOk = true, cfgLido = false;
  var leCfg = function () { if (cfgLido) return; cfgLido = true; var kc = 'nve_fp_' + r, c0 = ca0.get(kc); if (c0) { cfgFila = JSON.parse(c0).v; return; } // pausa da fila: guardada 60 s
    var x = nveUm_('get', R + 'config/filaPausa'); cfgOk = x.cod === 200; cfgFila = cfgOk ? x.j : undefined; if (cfgOk) ca0.put(kc, JSON.stringify({ v: cfgFila === undefined ? null : cfgFila }), 60); };
  ls.forEach(function (l, i) { var b = { em: new Date().toISOString(), st: 'ok' }, kn = 'nve_n_' + r + '_' + l + '_' + a.dia, ku = 'nve_u_' + r + '_' + l; bat[l] = b;
    b.hoje = parseInt(ca0.get(kn), 10) || 0; if (ca0.get(ku)) b.ult = ca0.get(ku);
    try {
      if (lido[i].cheio) { b.st = 'limite'; return; }
      var ix = lido[i].cod === 200 ? (lido[i].j || {}) : null; if (!ix) { b.st = 'erro'; b.erro = 'não leu a fila'; mexeu = true; return; }
      var ids = Object.keys(ix), velhos = {}; ids.forEach(function (id) { var x = ix[id]; if (!x || typeof x !== 'object' || x.d < a.dia) velhos['fila_srv/' + l + '/' + id] = null; });
      if (Object.keys(velhos).length) nveUm_('patch', R.replace(/\/$/, ''), velhos); // aprovação de outro dia não vale: o computador confere de novo
      var prontos = ids.filter(function (id) { var x = ix[id]; return x && x.d === a.dia && (+x.q || 0) <= a.ms; }).sort(function (p, q) { return ((+ix[p].q || 0) - (+ix[q].q || 0)) || (p < q ? -1 : 1); });
      b.fila = prontos.length; if (!prontos.length || Date.now() - t0 > NVE_PRAZO_MS) return;
      mexeu = true; leCfg(); if (!cfgOk) { b.st = 'erro'; b.erro = 'não leu a config'; return; }
      if (nvePausada_(cfgFila, l)) { b.st = 'pausada'; return; }
      var cfg = null; try { cfg = JSON.parse(PropertiesService.getScriptProperties().getProperty(nveProp_(r, l)) || 'null'); } catch (e) { cfg = null; }
      if (!cfg || (!cfg.sim && !(cfg.url && cfg.tok))) { b.st = 'sem token'; return; }
      var cont = nveVarios_([nveReq_('get', R + 'fila_cont/' + l + '/' + a.dia), nveReq_('get', R + 'fila_cont_ext/' + l + '/' + a.dia)]);
      if (cont[0].cod !== 200 || cont[1].cod !== 200) { b.st = 'erro'; b.erro = 'não leu o limite'; return; }
      var usados = (typeof cont[0].j === 'number' ? cont[0].j : 0) + (cont[1].j && typeof cont[1].j === 'object' ? Object.keys(cont[1].j).length : 0), cheio = usados >= NVE_TETO;
      b.usados = usados; if (cheio) { prontos = prontos.filter(function (id) { return !ix[id].t; }); b.st = 'limite'; if (!prontos.length) { if (!ids.some(function (id) { return ix[id] && !ix[id].t; })) ca0.put('nve_cheio_' + r + '_' + l + '_' + a.dia, '1', 600); return; } }
      if (!cfg.sim) { var stU; try { stU = nveUaz_(cfg, 'get', '/instance/status'); } catch (e) { b.st = 'sem internet'; return; }
        if (stU.cod === 401) { b.st = 'token'; return; } if (stU.cod !== 200 || !nveConectado_(stU.j)) { b.st = 'caiu'; if (r === 'P') alertar_('⚠️ Cesta Rei do Gado', 'O WhatsApp da loja ' + l + ' está desconectado: a fila pela nuvem parou. Reconecte com o QR code.', 'nuvem_caiu_' + l); return; } }
      for (var k = 0; k < Math.min(prontos.length, 4); k++) { // no máx. 1 envio; pula até 3 itens que já não valem
        var res = nveUmItem_(r, l, prontos[k], a, cfg, b, usados); if (res === 'enviado' || res === 'parar') break; }

    } catch (e) { b.st = 'erro'; b.erro = String(e && e.message).slice(0, 120); }
    if (b.n) { b.hoje += b.n; ca0.put(kn, String(b.hoje), 21600); ca0.put(ku, b.ult, 21600); } delete b.n; });
  // sinal de vida: a cada 2 min (ou na hora, se algo aconteceu) — a Cesta considera o Google parado depois de 6 min sem sinal
  var ca = CacheService.getScriptCache(), kb = 'nve_bat_' + r; if (!mexeu && ca.get(kb)) return;
  var up = {}; Object.keys(bat).forEach(function (l) { up['envio_nuvem/bat/l/' + l] = bat[l]; }); up['envio_nuvem/bat/em'] = new Date().toISOString(); up['envio_nuvem/bat/pend'] = pend || 0;
  try { var x = nveUm_('patch', R.replace(/\/$/, ''), up); if (x.cod === 200) ca.put(kb, '1', 110); } catch (e) {} }

// um item: confere, trava (ETag), envia e grava. Devolve 'enviado' | 'pulado' | 'outro' | 'parar'
function nveSrvOk_(s) { return !!(s && s.v === 1 && s.reg && s.reg.nome && s.msg && Array.isArray(s.nks) && Array.isArray(s.ch) && s.ch.length); }
function nveDiaDe_(iso) { var t = Date.parse(iso || ''); return isNaN(t) ? '' : Utilities.formatDate(new Date(t), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function nveDias_(d1, d2) { return Math.round((Date.parse(d2 + 'T12:00:00Z') - Date.parse(d1 + 'T12:00:00Z')) / 864e5); }
function nveUmItem_(r, l, id, a, cfg, b, usados) {
  var R = nveRaiz_(r), cam = R + 'fila/' + l + '/' + id, g = nveUm_('get', cam, undefined, { 'X-Firebase-ETag': 'true' }), v = g.j;
  if (g.cod !== 200) return 'parar';
  if (!v || typeof v !== 'object' || (v.st !== 'aguardando' && v.st !== 'enviando' && v.st !== 'aprovando') || !nveSrvOk_(v.srv) || v.srv.dia !== a.dia || v.kit || (v.srv.num && String(v.numero || '') !== v.srv.num)) { var o = {}; o['fila_srv/' + l + '/' + id] = null; nveUm_('patch', R.replace(/\/$/, ''), o); return 'outro'; }
  if (v.st !== 'aguardando') return 'outro';
  var s = v.srv, chk = []; if (s.teto && usados >= (+s.tt || NVE_TETO)) return 'outro';
  var nks = (s.nks || []).slice(0, 4), rk = (s.rk || []).slice(0, 2), chs = (s.ch || []).slice(0, 4);
  nks.forEach(function (nk) { chk.push(nveReq_('get', R + 'vinculos/' + nk)); });
  rk.forEach(function (k) { chk.push(nveReq_('get', R + 'reclam/' + k)); });
  chs.forEach(function (k) { chk.push(nveReq_('get', R + 'contatos_ult/' + k)); });
  var cr = nveVarios_(chk); if (cr.some(function (x) { return x.cod !== 200; })) return 'parar';
  var nN = nks.length, nR = rk.length, motivo = '';
  cr.slice(0, nN).forEach(function (x) { var vi = x.j; if (!vi || motivo) return; if (vi.optout) motivo = 'cliente pediu SAIR'; else if (vi.pausa && vi.pausa.ate && vi.pausa.ate >= a.dia && !s.pz) motivo = 'cliente em pausa (decisão da loja)'; else if (vi.promo && !s.sp) motivo = 'cliente pediu para receber só promoções'; });
  if (!motivo) cr.slice(nN, nN + nR).forEach(function (x) { var cs = x.j; if (!cs || typeof cs !== 'object' || motivo) return; Object.keys(cs).forEach(function (k) { if (cs[k] && cs[k].st === 'aberto') motivo = 'cliente com reclamação aberta (só volta quando a loja marcar resolvida)'; }); });
  // v5.26.5 (29/12): carimbo da chave de nome (N_) de outra cliente com o mesmo nome (o = código dela) não barra; carimbo antigo sem dono continua barrando
  var codsS = chs.filter(function (k) { return /^C_/.test(k); }).map(function (k) { return k.slice(2); });
  if (!motivo && s.trava) cr.slice(nN + nR).forEach(function (x, ix) { var u = x.j; if (!u || !u.em || motivo) return; if (/^N_/.test(chs[ix] || '') && u.o && codsS.length && codsS.indexOf(String(u.o)) < 0) return; var du = nveDiaDe_(u.em); if (u.em > s.em || (du && nveDias_(du, a.dia) < (+s.dc || 7))) motivo = 'outro computador acabou de enviar'; }); // revisão I5: como o checarRemoto do computador
  var trava = nveUm_('put', cam, Object.assign({}, v, { st: 'enviando', envio: { pc: 'nuvem', em: new Date().toISOString() } }), { 'if-match': g.et || 'x' });
  if (trava.cod !== 200) return 'outro'; // outro computador pegou antes
  if (motivo) { nveConcluir_(r, l, id, v, 'pulado', motivo, null, a); return 'pulado'; }
  var msg = String(s.msg || v.msg || '').replace(/^(Bom dia|Boa tarde|Boa noite)\b/i, nveSaudacao_(a)), out;
  if (cfg.sim) out = { cod: 200, j: { messageid: 'sim_' + chaveTempo_(), chatid: String(v.numero || '') + '@s.whatsapp.net' } };
  else { try { out = nveUaz_(cfg, 'post', '/send/text', { number: v.numero, text: msg, delay: 1500, linkPreview: false, track_source: 'cesta-rei-do-gado' }); }
    catch (e) { nveConcluir_(r, l, id, v, 'verificar', 'a Uazapi não respondeu (' + String(e && e.message).slice(0, 80) + ') — a mensagem pode ter saído: confira no WhatsApp antes de reenviar', null, a); b.st = 'sem internet'; return 'parar'; } }
  var em2 = String((out.j && (out.j.message || out.j.error)) || out.txt || '');
  if (out.cod === 200) { var j = out.j || {}, mid = String(j.messageid || j.id || (j.key && j.key.id) || ''), cid = String(j.chatid || j.wa_chatid || (j.key && j.key.remoteJid) || '');
    nveGravarEnvio_(r, l, id, v, msg, mid, cid, a); b.n = (b.n || 0) + 1; b.ult = new Date().toISOString(); return 'enviado'; }
  if (/not on WhatsApp|não tem WhatsApp|nao tem whatsapp/i.test(em2)) { nveConcluir_(r, l, id, v, 'pulado', 'número sem WhatsApp — cliente pausado até a loja corrigir o número', null, a, true); return 'parar'; } // já houve uma tentativa de envio neste minuto
  if (out.cod === 401) { nveUm_('patch', cam, { st: 'aguardando', envio: null, aviso: 'token da Uazapi recusado (nuvem)' }); b.st = 'token'; return 'parar'; }
  if (out.cod === 429 || /disconnect|desconect/i.test(em2)) { nveUm_('patch', cam, { st: 'aguardando', envio: null, aviso: 'Uazapi respondeu ' + out.cod + ' (nuvem) — tenta de novo' }); b.st = out.cod === 429 ? 'devagar' : 'caiu'; return 'parar'; }
  if (out.cod >= 400 && out.cod < 500) { nveConcluir_(r, l, id, v, 'falhou', 'Uazapi (' + l + ') respondeu ' + out.cod + (em2 ? ': ' + em2.slice(0, 120) : ''), null, a); return 'parar'; }
  nveConcluir_(r, l, id, v, 'verificar', 'Uazapi (' + l + ') respondeu ' + out.cod + ' — confira no WhatsApp antes de reenviar', null, a); return 'parar'; }

function nveFim_(v, st, info, res) { var fim = JSON.parse(JSON.stringify(v)); delete fim.sg; delete fim.canc; fim.st = st; fim.fim = new Date().toISOString(); fim.info = info || ''; fim.res = res || null;
  fim.srv = { dia: v.srv.dia || '', por: v.srv.por || '', q: v.srv.q || 0, nuvem: 1 }; fim.envio = { pc: 'nuvem', em: fim.fim }; return fim; }
function nveConcluir_(r, l, id, v, st, info, res, a, semZap) { var up = {}, ag = new Date().toISOString(), fim = nveFim_(v, st, info, res);
  up['fila_feita/' + l + '/' + a.dia + '/' + id] = fim; up['fila/' + l + '/' + id] = null; up['fila_srv/' + l + '/' + id] = null;
  // v5.26.5 (29/12, Glaucia da Bingen recebeu 2×): "verificar" quase sempre saiu. Carimba contatos_ult (só o horário, sem registro em contatos),
  // como a Cesta faz (filaVerifMarcar), para a saída da fila e a nuvem barrarem um 2º envio comum. Promoção (sem trava) não carimba. Reenviar tira o carimbo.
  if (st === 'verificar' && v.srv && v.srv.trava) (v.srv.ch || []).slice(0, 10).forEach(function (k) { if (/^[^.#$\[\]\/]+$/.test(String(k))) up['contatos_ult/' + k] = { em: fim.envio.em, por: 'envio interrompido', canal: 'verificar', o: (v.srv.reg || {}).cod || '' }; });
  up['eventos/' + chaveTempo_()] = { t: 'fila', loja: l, pc: 'nuvem', em: ag };
  if (semZap) { (v.srv.nks || []).forEach(function (nk) { up['vinculos/' + nk + '/pausa'] = { ate: '9999-12-31', por: 'nuvem', em: ag, motivo: 'número sem WhatsApp (confira o celular no cadastro)' }; up['vinculos/' + nk + '/atualizadoEm'] = ag; }); up['rev_p/vin/nuvem'] = nveRev_(); up['eventos/' + chaveTempo_() + 'v'] = { t: 'vinc', pc: 'nuvem', em: ag }; }
  nveSalvar_(r, up); }
function nveGravarEnvio_(r, l, id, v, msg, mid, cid, a) { var s = v.srv, ag = new Date().toISOString(), rid = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), up = {};
  var reg = JSON.parse(JSON.stringify(s.reg || {})); reg.id = rid; reg.em = ag; reg.dia = a.dia; reg.atu = ag; reg.msg = String(msg).slice(0, 600); reg.envioLoja = reg.envioLoja || l; if (cid) reg.chatid = cid; if (mid) reg.msgid = mid; reg.fila = id; reg.nuvem = 1;
  var hid = nveHistId_(mid || rid), h = { em: ag, de: 'l', txt: String(msg).slice(0, 1000) }; if (s.hl) h.loja = String(s.hl).slice(0, 120); if (s.hp) h.por = String(s.hp).slice(0, 120); if (s.ht) h.tags = String(s.ht).slice(0, 120); if (mid) h.mid = String(mid).slice(0, 120);
  var fimE = nveFim_(v, 'enviado', '', { msgid: mid, chatid: cid }); fimE.msg = String(msg); up['fila_feita/' + l + '/' + a.dia + '/' + id] = fimE; up['fila/' + l + '/' + id] = null; up['fila_srv/' + l + '/' + id] = null;
  up['contatos/' + rid] = reg; (s.ch || []).forEach(function (k) { up['contatos_ult/' + k] = { em: ag, por: reg.por || '', canal: 'cesta', o: reg.cod || '' }; });
  if (s.K) up['hist/' + s.K + '/' + hid] = h;
  if (s.teto) up['fila_cont/' + l + '/' + a.dia] = { '.sv': { increment: 1 } };
  var k0 = chaveTempo_(); up['eventos/' + k0 + 'a'] = { t: 'contatos', ids: [rid], pc: 'nuvem', em: ag }; if (s.K) up['eventos/' + k0 + 'b'] = { t: 'hist', K: s.K, ids: [hid], pc: 'nuvem', em: ag }; up['eventos/' + k0 + 'c'] = { t: 'fila', loja: l, pc: 'nuvem', em: ag };
  up['rev_p/con/nuvem'] = nveRev_();
  nveSalvar_(r, up); }
// grava tudo de uma vez; se o banco falhar, guarda e tenta de novo no próximo minuto (a mensagem já saiu: nunca reenviar)
function nveSalvar_(r, up) { for (var t = 0; t < 2; t++) { try { var x = nveUm_('patch', nveRaiz_(r).replace(/\/$/, ''), up); if (x.cod === 200) return true; } catch (e) {} Utilities.sleep(800); }
  var pr = PropertiesService.getScriptProperties(), k = 'NVE_PEND_' + r + '_' + chaveTempo_(), t = JSON.stringify(up); // uma propriedade por envio (o valor aceita até 9 KB)
  try { if (t.length > 8800) throw new Error('grande'); pr.setProperty(k, t); } catch (e) { try { CacheService.getScriptCache().put(k, t, 21600); pr.setProperty(k, '@cache'); } catch (e2) {} if (r === 'P') alertar_('⚠️ Cesta Rei do Gado', 'O envio pela nuvem mandou uma mensagem e não conseguiu gravar no banco. Confira a Fila (estado "Enviando").', 'nuvem_gravar'); }
  return false; }
function nvePendentes_(r) { var pr = PropertiesService.getScriptProperties(), ks = pr.getKeys().filter(function (k) { return k.indexOf('NVE_PEND_' + r + '_') === 0; }); if (!ks.length) return 0; var fica = 0;
  ks.forEach(function (k) { var t = pr.getProperty(k); if (t === '@cache') t = CacheService.getScriptCache().get(k); if (!t) { pr.deleteProperty(k); return; }
    try { var x = nveUm_('patch', nveRaiz_(r).replace(/\/$/, ''), JSON.parse(t)); if (x.cod === 200) { pr.deleteProperty(k); return; } } catch (e) {} fica++; });
  return fica; }

// a Cesta liga/desliga por loja: {acao:'envioNuvem', token (login), teste, loja, ligar, url, tokUaz}
function envioNuvemCfg_(b) {
  try {
    if (ocupado_()) return json_({ erro: 'ocupado' });
    var em = emailDoToken_(b.token), eu = nomeDoEmail_(em); if (!eu) return json_({ erro: 'login' });
    var meu = fb_('get', 'usuarios/' + eu), l = String(b.loja || '').toUpperCase(), r = b.teste ? 'T' : 'P';
    if (LOJAS.indexOf(l) < 0) return json_({ erro: 'loja inválida' });
    if (!meu || !(meu.papel === 'adm' || (meu.papel === 'loja' && String(meu.loja || '').toUpperCase() === l))) return json_({ erro: 'Só o administrador ou o login da própria loja liga o envio pela nuvem.' });
    var pr = PropertiesService.getScriptProperties(), ag = new Date().toISOString(), up = {};
    if (b.ligar) {
      var cfg;
      if (r === 'T') cfg = { sim: true };
      else { var url = String(b.url || ''), tk = String(b.tokUaz || ''); if (!/^https:\/\/[^\s/]+/.test(url) || tk.length < 8) return json_({ erro: 'endereço ou token da Uazapi inválido' });
        cfg = { url: url.replace(/\/+$/, ''), tok: tk }; var st; try { st = nveUaz_(cfg, 'get', '/instance/status'); } catch (e) { return json_({ erro: 'não consegui falar com a Uazapi da loja' }); }
        if (st.cod === 401) return json_({ erro: 'a Uazapi recusou o token da loja' }); if (st.cod !== 200) return json_({ erro: 'a Uazapi respondeu ' + st.cod }); }
      pr.setProperty(nveProp_(r, l), JSON.stringify(cfg)); nveGatilho_(true);
      up['envio_nuvem/cfg/' + l] = { on: true, em: ag, por: eu };
    } else { pr.deleteProperty(nveProp_(r, l)); up['envio_nuvem/cfg/' + l] = { on: false, em: ag, por: eu }; if (!NVE_RAIZES.some(function (x) { return nveLojas_(x).length; })) nveGatilho_(false); }
    fb_('patch', nveRaiz_(r).replace(/\/$/, ''), up);
    return json_({ ok: true, on: !!b.ligar });
  } catch (e) { return json_({ erro: String(e && e.message).slice(0, 160) }); } }
function nveGatilho_(on) { var ts = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'envioNuvem'; });
  if (on && !ts.length) ScriptApp.newTrigger('envioNuvem').timeBased().everyMinutes(1).create();
  if (!on) ts.forEach(function (t) { ScriptApp.deleteTrigger(t); }); }
// no editor: como está o envio pela nuvem (lojas ligadas, gatilho, último sinal)
function testarEnvioNuvem() { NVE_RAIZES.forEach(function (r) { console.log(r === 'P' ? 'lojas' : 'teste', nveLojas_(r).join(', ') || '(nenhuma)'); });
  console.log('gatilho:', ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'envioNuvem'; }) ? 'ligado' : 'desligado');
  try { console.log('último sinal:', JSON.stringify(fb_('get', 'envio_nuvem/bat')).slice(0, 600)); } catch (e) { console.log('banco:', e.message); } }
// emergência: desliga tudo (tokens, gatilho e o aviso na Cesta)
function desligarEnvioNuvem() { var pr = PropertiesService.getScriptProperties(), ag = new Date().toISOString();
  NVE_RAIZES.forEach(function (r) { var up = {}; LOJAS.forEach(function (l) { if (pr.getProperty(nveProp_(r, l))) { pr.deleteProperty(nveProp_(r, l)); up['envio_nuvem/cfg/' + l] = { on: false, em: ag, por: 'editor' }; } }); if (Object.keys(up).length) fb_('patch', nveRaiz_(r).replace(/\/$/, ''), up); });
  nveGatilho_(false); console.log('envio pela nuvem desligado'); }

// ---------- v5.26.2 (25/12/2026): SAÚDE PARA CONFERIR PELA NUVEM, SEM COMPUTADOR ----------
// doGet ?acao=saude&k=CONF_CHAVE (só leitura). Conversas pela nuvem, aprendizado e fila de áudios das 3 lojas.
// Sem texto, nome nem telefone de cliente: só contagens, horários e versões.
function saudeGet_(cam, q) { var o = nveReq_('get', cam); if (q) o.url += '?' + q; return o; }
function saude_() {
  var agora = Date.now(), ini = agora - 6 * 3600e3, kIni = ini.toString(36); while (kIni.length < 9) kIni = '0' + kIni;
  var qE = 'orderBy=' + encodeURIComponent('"$key"') + '&startAt=' + encodeURIComponent('"' + kIni + '"');
  var base = [saudeGet_('tel_idx_meta'), saudeGet_('computadores'), saudeGet_('perfil_meta/apr'), saudeGet_('apr_vist', 'shallow=true')];
  var porLoja = []; LOJAS.forEach(function (l) { porLoja.push(saudeGet_('entrada/' + l, qE), saudeGet_('audio_fila/' + l)); });
  var r = nveVarios_(base.concat(porLoja)); if (r.some(function (x) { return x.cod >= 300; })) throw new Error('banco respondeu ' + r.map(function (x) { return x.cod; }).join(','));
  var out = { em: new Date(agora).toISOString(), desde: new Date(ini).toISOString(), tel_idx_meta: r[0].j || null, computadores: [], apr: r[2].j || null, apr_vist: Object.keys(r[3].j || {}).length, lojas: {} };
  var pcs = r[1].j || {}; Object.keys(pcs).forEach(function (k) { var x = pcs[k] || {}; if (Date.parse(x.em || 0) > agora - 864e5) out.computadores.push({ pc: k, versao: x.versao || '', em: x.em || '', ate: (x.dados || {}).ate || '' }); });
  var marcas = [];
  LOJAS.forEach(function (l, i) { var ent = r[4 + i * 2].j || {}, af = r[5 + i * 2].j || {}, n = { total: 0, comCv: 0, pOk: 0, semP: 0, maisNovo: '', velhoSemOk: '', fila: 0, filaVelho: '' };
    Object.keys(ent).sort().forEach(function (k) { var x = ent[k] || {}; n.total++; if (x.cv) { n.comCv++; if (marcas.length < 60) marcas.push({ l: l, K: x.cv.K, id: x.cv.id }); }
      if (x.p && x.p.ok) n.pOk++; if (!x.p) n.semP++; if (x.em && x.em > n.maisNovo) n.maisNovo = x.em; if (!(x.p && x.p.ok) && x.em && (!n.velhoSemOk || x.em < n.velhoSemOk)) n.velhoSemOk = x.em; });
    Object.keys(af).forEach(function (k) { var x = af[k] || {}; n.fila++; if (x.em && (!n.filaVelho || x.em < n.filaVelho)) n.filaVelho = x.em; });
    out.lojas[l] = n; });
  // até 20 marcas por loja: conversa com u nas últimas 6 h e hist ainda com g:1
  var sel = []; LOJAS.forEach(function (l) { sel = sel.concat(marcas.filter(function (m) { return m.l === l && /^C_[^.#$\[\]\/]+$/.test(m.K) && m.id; }).slice(-20)); });
  if (sel.length) { var rr = nveVarios_(sel.map(function (m) { return saudeGet_('conv/' + m.K + '~' + m.l + '/u'); }).concat(sel.map(function (m) { return saudeGet_('hist/' + m.K + '/' + m.id + '/g'); })));
    sel.forEach(function (m, i) { var n = out.lojas[m.l]; n.amostra = (n.amostra || 0) + 1; var u = rr[i].j; if (typeof u === 'string' && Date.parse(u) >= ini) n.convU6h = (n.convU6h || 0) + 1; var g = rr[sel.length + i].j; if (g === 1) n.histG1 = (n.histG1 || 0) + 1; else n.histSemG = (n.histSemG || 0) + 1; }); }
  return out; }

// ---------- v5.26 (25/12/2026): CONVERSA DIRETO NA NUVEM ----------
// Toda mensagem que chega pelo webhook (do cliente ou mandada pelo celular / WhatsApp Web da loja) entra em hist/{K}/{id} e no
// índice conv/{K~LOJA} aqui mesmo, sem precisar de nenhuma Cesta aberta. K vem do índice tel_idx/{número} que a Cesta publica
// ('#' = número da loja); número sem cadastro vira contato avulso (C_W{número}), como na Cesta. Não grava por cima do que já
// existe em hist (a Cesta e o envio pela nuvem gravam com o atendente); mensagem enviada pela API fica com quem enviou.
// O registro vai com g:1: a Cesta, quando abre, ainda lê a entrada e faz o resto (reclamação, perfil, conta do limite) uma vez só.
// Áudio de cliente sem transcrição entra em audio_fila/{LOJA}/{id} para a transcrição na nuvem.
function cvHistId_(id) { return String(id || '').replace(/^\d{10,15}:/, '').replace(/[.#$\[\]\/]/g, '_').slice(0, 120); }
function cvVariantes_(n) { n = String(n || '').replace(/\D/g, ''); var o = [n]; if (/^55\d{2}9\d{8}$/.test(n)) o.push(n.slice(0, 4) + n.slice(5)); else if (/^55\d{10}$/.test(n)) o.push(n.slice(0, 4) + '9' + n.slice(4)); return o; }
function cvTs_(t) { t = +t || 0; return t < 1e12 ? t * 1000 : t; }
function cvMt_(m) { var t = String(m.messageType || m.type || '').replace(/Message$/, '').toLowerCase(); return /audio|ptt/.test(t) ? 'audio' : /image|sticker/.test(t) ? 'imagem' : /video/.test(t) ? 'video' : /document/.test(t) ? 'documento' : /location/.test(t) ? 'localização' : /contact/.test(t) ? 'contato' : ''; }
function cvTxt_(m) { var c = m.content && typeof m.content === 'object' ? m.content : {}, tp = m.messageType || m.type || ''; return String(m.text || m.body || (typeof m.content === 'string' ? m.content : '') || c.text || c.caption || c.conversation || (tp ? '[' + String(tp).replace(/Message$/, '') + ']' : '')).trim(); }
// mesmo cálculo de cvAplicar da Cesta (última mensagem, aguardando, tempo de resposta)
function cvAplicar_(e, m) { var em = m.em, mud = false;
  var nt = String((m.mt && !/^🎤/.test(String(m.txt || '')) ? '[' + m.mt + '] ' : '') + String(m.txt || '').replace(/^\[[^\]]*\]\s*/, '')).replace(/\s+/g, ' ').trim().slice(0, 90);
  if (!e.u || em > e.u) { e.u = em; e.ud = m.de; e.ut = nt; mud = true; } else if (em === e.u && m.de === e.ud && nt && nt !== e.ut && (!e.ut || /^\[audio\]/.test(e.ut))) { e.ut = nt; mud = true; }
  if (m.de === 'c') { if (!e.uc || em > e.uc) { e.uc = em; mud = true; } if ((!e.ul || em > e.ul) && (!e.ad || em < e.ad)) { e.ad = em; mud = true; } }
  else { if (!e.ul || em > e.ul) { e.ul = em; mud = true; } if (e.ad && em > e.ad) { e.rp = { em: em, s: Math.max(0, Math.round((Date.parse(em) - Date.parse(e.ad)) / 1000)) }; e.ad = null; mud = true; } }
  return mud; }
// número → chave do histórico: tel_idx (publicado pela Cesta) + nao_conversa (funcionários), com cache
function cvChave_(dig) { var cache = CacheService.getScriptCache(), ck = 'cv_k_' + dig, K = cache.get(ck); if (K) return K;
  var ctl = cache.get('cv_ctl'), c = null; try { c = ctl ? JSON.parse(ctl) : null; } catch (x) { c = null; }
  if (!c) { var r0 = nveVarios_([nveReq_('get', 'tel_idx_meta'), nveReq_('get', 'nao_conversa', undefined, {})].concat([nveReq_('get', 'imports_meta')].map(function (o) { o.url += '?shallow=true'; return o; })));
    if (r0.some(function (x) { return x.cod >= 300; })) throw new Error('banco respondeu ' + r0.map(function (x) { return x.cod; }).join(','));
    var mt = r0[0].j || {}, ult = 0; Object.keys(r0[2].j || {}).forEach(function (k) { var n = +(/(\d{12,14})/.exec(k) || [])[1] || 0; if (n > ult) ult = n; });
    c = { ok: !!(mt.n > 0 && Date.now() - Date.parse(mt.em || 0) < 7 * 864e5), novo: !!(mt.em && Date.parse(mt.em) >= ult), nc: Object.keys(r0[1].j || {}).join(',') };
    cache.put('cv_ctl', JSON.stringify(c), 600); }
  if (!c.ok) return ''; // sem o índice da Cesta (ou parado há 7 dias) não adivinha o cliente: fica só a entrada, como antes
  var vs = cvVariantes_(dig), nc = ',' + c.nc + ','; if (vs.some(function (v) { return nc.indexOf(',' + v + ',') >= 0; })) { cache.put(ck, '#', 3600); return '#'; }
  var r1 = nveVarios_(vs.map(function (v) { return nveReq_('get', 'tel_idx/' + v); })), achou = r1.map(function (x) { return x.j; }).filter(function (x) { return typeof x === 'string' && /^(#|C_[^.#$\[\]\/]+)$/.test(x); })[0];
  if (r1.some(function (x) { return x.cod >= 300; })) throw new Error('banco respondeu');
  if (achou) { cache.put(ck, achou, 21600); return achou; }
  if (!c.novo) return ''; // relatório novo e índice ainda não refeito: pode ser cliente novo, não vira contato avulso
  cache.put(ck, 'C_W' + dig, 300); return 'C_W' + dig; }
function cvGravar_(loja, b, eid, agora) {
  var m = b.message || {}, ch = b.chat || {};
  if (m.wasSentByApi) return null; // enviada pela Cesta ou pelo envio na nuvem: quem enviou já guarda com o atendente
  var jid = String(m.chatid || m.wa_chatid || ch.wa_chatid || '');
  if (!/@s\.whatsapp\.net$/.test(jid)) return null;
  var dig = jid.split('@')[0].replace(/\D/g, ''); if (!/^55\d{10,11}$/.test(dig)) return null;
  var txt = cvTxt_(m), mt = cvMt_(m), ts = cvTs_(m.messageTimestamp || m.timestamp); if (!(txt || mt) || !ts) return null;
  var mid = String(m.messageid || m.id || '').slice(0, 120), hid = cvHistId_(m.messageid || m.id || String(m.messageTimestamp)); if (!hid) return null;
  var K = cvChave_(dig); if (!K || K === '#') return null; // funcionário ou WhatsApp de loja: fica fora das conversas
  var avulso = K === 'C_W' + dig, ckv = K + '~' + loja, em = new Date(ts).toISOString(), de = m.fromMe ? 'l' : 'c';
  var r2 = nveVarios_([nveReq_('get', 'hist/' + K + '/' + hid), nveReq_('get', 'conv/' + ckv, undefined, { 'X-Firebase-ETag': 'true' })].concat(avulso ? [nveReq_('get', 'avulsos/' + dig)] : []));
  if (r2.some(function (x) { return x.cod >= 300; })) throw new Error('banco respondeu');
  if (r2[0].j) return null; // já está no histórico (gravado pela Cesta): não mexe
  var h = { em: em, de: de, txt: txt.slice(0, 1000), loja: loja, g: 1 }; if (mt) h.mt = mt; if (mid) h.mid = mid;
  var up = {}; up['hist/' + K + '/' + hid] = h; up['entrada/' + loja + '/' + eid + '/cv'] = { K: K, id: hid };
  if (avulso) { var av = r2[2].j && typeof r2[2].j === 'object' ? r2[2].j : null, nm = String(ch.wa_contactName || ch.name || ch.wa_name || (!m.fromMe && m.senderName) || '').replace(/\s+/g, ' ').trim().slice(0, 60); if (/^[\d\s()+-]*$/.test(nm)) nm = '';
    if (!av) { up['avulsos/' + dig] = { n: nm, l: loja, em: agora }; } else { if (!av.l) up['avulsos/' + dig + '/l'] = loja; if (!av.n && nm) up['avulsos/' + dig + '/n'] = nm; if (!av.em) up['avulsos/' + dig + '/em'] = agora; } }
  if (de === 'c' && mt === 'audio') up['audio_fila/' + loja + '/' + hid] = { K: K, mid: mid, em: em };
  // índice da conversa: PUT com if-match (sem parâmetro na URL), para não desfazer o que uma Cesta gravou no mesmo instante
  var cur = r2[1], mudou = false;
  for (var t = 0; t < 3; t++) { var e = cur.j && typeof cur.j === 'object' ? JSON.parse(JSON.stringify(cur.j)) : { K: K, l: loja };
    if (!cvAplicar_(e, { em: em, de: de, txt: h.txt, mt: mt })) break; if (!e.ad) delete e.ad;
    var pr = nveUm_('put', 'conv/' + ckv, e, { 'if-match': cur.et || 'null_etag' }); if (pr.cod < 300) { mudou = true; break; }
    if (pr.cod !== 412) throw new Error('banco respondeu ' + pr.cod); cur = nveUm_('get', 'conv/' + ckv, undefined, { 'X-Firebase-ETag': 'true' }); }
  if (mudou) up['eventos/' + chaveTempo_()] = { t: 'conv', ks: [ckv], pc: 'nuvem', em: agora };
  fb_('patch', '', up);
  return { K: K, id: hid }; }
