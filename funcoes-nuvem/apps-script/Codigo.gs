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
