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
  if (corpoR && typeof corpoR === 'object' && !Array.isArray(corpoR) && typeof corpoR.acao === 'string') return redator_(corpoR);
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
function emailDoToken_(tok) {
  if (!tok || String(tok).length < 100) return '';
  var h = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(tok))).slice(0, 40);
  var cache = CacheService.getScriptCache(), v = cache.get('tk_' + h);
  if (v) return v === '-' ? '' : v;
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + CHAVE_PUBLICA,
    { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: String(tok) }), muteHttpExceptions: true });
  var em = '';
  if (r.getResponseCode() === 200) { var j = JSON.parse(r.getContentText() || '{}'); em = String((j.users && j.users[0] && j.users[0].email) || '').toLowerCase(); }
  cache.put('tk_' + h, em || '-', 600);
  return em;
}
function limiteDia_() { var v = parseInt(prop_('LIMITE_DIA'), 10); return v > 0 ? v : LIMITE_DIA_PADRAO; }
function usoHoje_() { return parseInt(prop_('uso_' + hoje_()), 10) || 0; }
// reserva n mensagens do limite do dia (com trava, para dois computadores ao mesmo tempo); devolve false se passar
function reservar_(n) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var pr = PropertiesService.getScriptProperties(), k = 'uso_' + hoje_(), u = parseInt(pr.getProperty(k), 10) || 0;
    if (u + n > limiteDia_()) return false;
    pr.setProperty(k, String(u + n));
    // apaga contadores de dias antigos (fica só a última semana)
    var lim = Utilities.formatDate(new Date(Date.now() - 7 * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
    pr.getKeys().forEach(function (x) { if (/^uso_\d{4}-\d{2}-\d{2}$/.test(x) && x.slice(4) < lim) pr.deleteProperty(x); });
    return true;
  } finally { lock.releaseLock(); }
}
function devolver_(n) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { var pr = PropertiesService.getScriptProperties(), k = 'uso_' + hoje_(), u = parseInt(pr.getProperty(k), 10) || 0; pr.setProperty(k, String(Math.max(0, u - n))); }
  finally { lock.releaseLock(); }
}

var REGRAS_IA = [
  'Você escreve mensagens de WhatsApp para clientes do Rei do Gado, um açougue de bairro em Petrópolis (RJ), com três lojas: Rei do Gado Coronel, Rei do Gado Correas e Rei do Gado Bingen.',
  'Escreva em português do Brasil, com acentos certos, no tom de um(a) atendente de açougue de bairro: simples, próximo, educado, sem exagero e sem parecer propaganda.',
  'Você escreve SÓ O MEIO da mensagem. A Cesta já coloca a saudação com o nome ("Bom dia, Ana!"), a assinatura ("Nome · Rei do Gado Loja") e a linha do SAIR. Por isso: NÃO comece com bom dia/boa tarde/oi/olá, NÃO escreva o nome do cliente, NÃO assine, NÃO escreva o nome de quem atende, NÃO escreva SAIR.',
  'Cada texto: no máximo 140 caracteres (nunca mais de 170), uma pergunta só, no máximo 1 emoji (de preferência nenhum).',
  'Produtos: cite SOMENTE os produtos da lista "produtos" daquele cliente, com o nome como está ali (pode escrever em letras minúsculas). Nunca cite outro produto, outro corte, bebida, carvão ou acompanhamento que não esteja na lista. Normalmente 1 produto; em "repor" no máximo 2. Nunca liste 3.',
  'Objetivos: "repor" = lembrar o produto de sempre, pode citar há quantos dias foi a última compra ou o ritmo dele (ex.: "faz 15 dias do seu patinho"), e oferecer separar. "voltar" = o cliente está de 30 a 90 dias sem comprar: retome o contato, pergunte se está tudo bem ou se aconteceu alguma coisa, SEM oferecer produto separado e sem as palavras separar/reservar/guardar; no máximo cite de leve o produto de sempre ("o seu patinho de sempre continua aqui"). "boasvindas" = agradeça a primeira compra e sugira 1 produto da lista para a próxima. "apresentar" = o cliente compra de outra linha; apresente a linha indicada com 1 produto de entrada, citando o PRODUTO ANTES da linha (ex.: "Que tal provar a kafta? Também trabalhamos com produtos para o dia a dia."). Nunca use a palavra "carne" ou "carnes" (o revisor da Cesta barra). "posvenda" = pergunte o que achou do produto da última compra.',
  'Proibido: as palavras fresco, fresca, fresquinho, fresquinha; anunciar chegada ("chegou", "chegaram", "recebemos", "acabamos de receber", "lote novo", "acabou de chegar", "veio hoje"); oferecer preparo, corte, moído, bife, tiras, cubos, tempero ou "do jeito que você gosta"; prometer preço, desconto, promoção, frete, entrega grátis, brinde, prazo, horário ou qualquer condição; inventar serviço que a loja não faz; números de telefone, valores e links.',
  'Se escrever o nome da loja, escreva sempre completo: "Rei do Gado Coronel", "Rei do Gado Correas" ou "Rei do Gado Bingen" (nunca só "Coronel").',
  'Respeite "recusas" (nunca ofereça esses produtos) e use "preferencias" e "ultimasMensagens" só para acertar o tom (nunca copie o que o cliente escreveu, nunca fale de reclamação).',
  'Varie o jeito de escrever entre os clientes; não repita a mesma frase para todos.',
  'Responda APENAS com um objeto JSON válido, sem comentários e sem texto antes ou depois: {"<id>": "<texto>", ...}, com uma chave para cada id recebido.'
].join('\n');

// frases reais da equipe que tiveram resposta (contatos de 01/11 a 06/12/2026), para o tom; o produto de cada uma é só exemplo
var EXEMPLOS_IA = [
  'repor: Vai precisar do filé mignon essa semana?',
  'repor: Quer que eu separe a sobrecoxa pra você passar e pegar?',
  'repor: Acho que o seu frango estrogonofe já tá acabando por aí, né? Quer que eu separe?',
  'repor: Você costuma levar filé mignon mais ou menos a cada 11 dias, então lembrei de você. Quer que eu já separe?',
  'repor: Passando pra ver se está precisando do estrogonofe de frango.',
  'repor: Se quiser, é só me responder aqui que eu já deixo separado.',
  'voltar: Tudo bem com você e com a família? Estamos sentindo sua falta por aqui.',
  'voltar: Já faz um tempinho que não compra conosco, sentimos sua falta. Está precisando de algo para a sua semana?',
  'voltar: Passando pra te dar um alô. Tudo certinho por aí?',
  'voltar: Gostaria de saber se está precisando de algo para a sua semana.',
  'voltar: Estamos sentindo sua falta em nossa loja. Qualquer coisa, estamos à disposição.',
  'posvenda: Com os cortes que levou, estava tudo certo?',
  'posvenda: Passando para saber se a sua última compra estava boa.',
  'boasvindas: Que bom ter você com a gente! Na próxima, vale provar o contra grill.',
  'boasvindas: Agradecemos a preferência! Se quiser, na próxima eu separo a alcatra pra você.',
  'apresentar: Já provou a picanha? Também trabalhamos com produtos para churrasco.'
].join('\n');

function sistemaIA_() { return REGRAS_IA + '\n\nExemplos reais da equipe (tom; o produto de cada um é só exemplo):\n' + EXEMPLOS_IA; }

// limpa o que vai para a IA (só os campos esperados; nada de telefone nem valores)
function limpar_(it) {
  var s = function (v, n) { return String(v == null ? '' : v).replace(/R\$\s*[\d.,]+/gi, '').replace(/\d[\d\s().-]{6,}\d/g, '').slice(0, n || 80); };
  return {
    id: s(it.id, 160), nome: s(it.nome, 30), loja: s(it.loja, 40), atendente: s(it.atendente, 30), objetivo: s(it.objetivo, 20), objetivoTxt: s(it.objetivoTxt, 60), linha: s(it.linha, 30),
    diasSemComprar: typeof it.diasSemComprar === 'number' ? it.diasSemComprar : null,
    produtos: (Array.isArray(it.produtos) ? it.produtos : []).slice(0, 2).map(function (p) { return { nome: s(p && p.nome, 50), diasDesdeUltimaCompra: p && typeof p.diasDesdeUltimaCompra === 'number' ? p.diasDesdeUltimaCompra : null, ritmoDias: p && typeof p.ritmoDias === 'number' ? p.ritmoDias : null, novo: !!(p && p.novo) }; }),
    recusas: (Array.isArray(it.recusas) ? it.recusas : []).slice(0, 6).map(function (x) { return s(x, 40); }),
    preferencias: (Array.isArray(it.preferencias) ? it.preferencias : []).slice(0, 4).map(function (x) { return s(x, 60); }),
    ultimasMensagens: (Array.isArray(it.ultimasMensagens) ? it.ultimasMensagens : []).slice(-3).map(function (m) { return { de: m && m.de === 'cliente' ? 'cliente' : 'loja', txt: s(m && m.txt, 140) }; })
  };
}
function lerJSON_(t) { t = String(t || ''); var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) return null; try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; } }

function redator_(b) {
  try {
    var em = emailDoToken_(b.token);
    if (!em || em.slice(-DOMINIO.length) !== DOMINIO) return json_({ erro: 'login' });
    var chave = prop_('ANTHROPIC_KEY');
    if (b.acao === 'status') return json_(chave ? { ok: true, chave: true, uso: usoHoje_(), limite: limiteDia_(), modelo: prop_('MODELO') || MODELO_PADRAO } : { erro: 'sem chave' });
    if (b.acao !== 'redigir') return json_({ erro: 'ação desconhecida' });
    if (!chave) return json_({ erro: 'sem chave' });
    var itens = (Array.isArray(b.itens) ? b.itens : []).slice(0, MAX_POR_CHAMADA).map(limpar_).filter(function (x) { return x.id; });
    if (!itens.length) return json_({ ok: true, textos: {}, uso: usoHoje_(), limite: limiteDia_() });
    if (!reservar_(itens.length)) return json_({ erro: 'limite do dia', uso: usoHoje_(), limite: limiteDia_() });
    var modelo = prop_('MODELO') || MODELO_PADRAO, r;
    try {
      r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
        payload: JSON.stringify({ model: modelo, max_tokens: 120 * itens.length + 200, temperature: 0.8, system: sistemaIA_(),
          messages: [{ role: 'user', content: 'Escreva o meio da mensagem de cada cliente abaixo e devolva só o JSON {id: texto}.\n' + JSON.stringify({ itens: itens }) }] })
      });
    } catch (x) { devolver_(itens.length); return json_({ erro: 'IA fora do ar' }); }
    if (r.getResponseCode() !== 200) { devolver_(itens.length); console.error('anthropic', r.getResponseCode(), r.getContentText().slice(0, 300)); return json_({ erro: 'IA respondeu ' + r.getResponseCode() }); }
    var j = JSON.parse(r.getContentText() || '{}'), txt = ((j.content || []).filter(function (c) { return c.type === 'text'; })[0] || {}).text || '';
    var o = lerJSON_(txt) || {}, textos = {};
    itens.forEach(function (it) { var t = o[it.id]; if (typeof t === 'string' && t.trim()) textos[it.id] = t.trim().slice(0, 300); });
    return json_({ ok: true, textos: textos, uso: usoHoje_(), limite: limiteDia_(), modelo: modelo });
  } catch (err) {
    console.error('redator', err && err.message);
    return json_({ erro: 'erro no script' });
  }
}

// Para conferir pelo editor (Executar → testarRedator): mostra se a chave está colada e o uso de hoje (não chama a IA).
function testarRedator() { console.log('chave:', prop_('ANTHROPIC_KEY') ? 'ok' : 'FALTA', '· uso hoje:', usoHoje_(), 'de', limiteDia_(), '· modelo:', prop_('MODELO') || MODELO_PADRAO); }
