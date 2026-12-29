// Alarme no iPhone (app Crit Alarm) para promo de TV e de memória RAM: toca até você confirmar no app.
// Configuração: no Telegram, /celular + o comando curl que o app mostra no tópico (ou "tópico tk_..."). Endereço e
// token ficam cifrados no config.json (o repositório é público); só quem tem o token do bot, que é um secret, lê.
const crypto = require('crypto');

const segredo = () => {
  const tok = (process.env.TG_BOT_TOKEN || '').trim();
  return tok ? crypto.createHmac('sha256', tok).update('critalarm').digest() : null;
};
function cifrar(txt) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', segredo(), iv);
  const corpo = Buffer.concat([c.update(txt, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corpo]).toString('base64');
}
function decifrar(b64) {
  try {
    const b = Buffer.from(b64, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', segredo(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch { return ''; }
}

// aceita o comando curl inteiro copiado do app, ou só "tópico tk_..."
function lerAcesso(s) {
  s = String(s || '');
  const token = (/\btk_[A-Za-z0-9_-]+/.exec(s) || [])[0];
  const topic = (/critalarm\.app\/([-_A-Za-z0-9]{1,64})/i.exec(s) || /^\s*([-_A-Za-z0-9]{1,64})\s+tk_/.exec(s) || [])[1];
  return token && topic ? topic + ' ' + token : '';
}

// só TV e RAM apitam; "urgente": true/false na peça do config.json força um lado ou outro
const urgente = (p) => p.urgente ?? /^(tv|ram|mem[oó]ria)\b/i.test(p.nome);

// o alarme só toca das 10h às 23h de Brasília (config.json > celularHoras muda); fora disso a promo fica só no Telegram
function noHorario(cfg, data = new Date()) {
  const [de, ate] = cfg.celularHoras || [10, 23];
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(data));
  return h >= de && h < ate;
}

// devolve { ok, alarme }: alarme = false quando o tópico está sem a opção "critical" ligada no app
async function publicar(aviso, cfg) {
  const [topic, token] = (cfg.celular && segredo() ? decifrar(cfg.celular) : '').split(' ');
  if (!token) return { ok: false };
  try {
    const r = await fetch('https://api.critalarm.app/', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: JSON.stringify({ topic, priority: 5, ...aviso }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) { console.error('celular: Crit Alarm respondeu HTTP ' + r.status); return { ok: false }; } // o log é público: nunca imprimir tópico/token
    const j = await r.json().catch(() => ({}));
    return { ok: true, alarme: !!j.incident_id };
  } catch (e) { console.error('celular: falhou:', e.name); return { ok: false }; }
}

module.exports = { cifrar, lerAcesso, urgente, noHorario, publicar };
