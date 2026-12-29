// Alerta CRÍTICO no iPhone (app Bark) para promo de TV e de memória RAM: toca mesmo no silencioso e no Foco.
// Configuração: no Telegram, /celular <endereço que o app Bark mostra>. A chave do aparelho fica cifrada no
// config.json (o repositório é público); só quem tem o token do bot, que é um secret, consegue ler.
const crypto = require('crypto');

const segredo = () => {
  const tok = (process.env.TG_BOT_TOKEN || '').trim();
  return tok ? crypto.createHmac('sha256', tok).update('bark').digest() : null;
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

// aceita "https://api.day.app/CHAVE/qualquer texto" (como o app mostra) ou só a CHAVE
const lerChave = (s) => (/^(?:https?:\/\/api\.day\.app\/)?([A-Za-z0-9]{16,40})(?:\/.*)?$/i.exec((s || '').trim()) || [])[1] || '';

// só TV e RAM apitam; "urgente": true/false na peça do config.json força um lado ou outro
const urgente = (p) => p.urgente ?? /^(tv|ram|mem[oó]ria)\b/i.test(p.nome);

async function publicar(aviso, cfg) {
  const device_key = cfg.celular && segredo() ? decifrar(cfg.celular) : '';
  if (!device_key) return false;
  try {
    const r = await fetch('https://api.day.app/push', {
      method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
      // critical = fura silencioso e Foco; call = repete o som por 30 s; volume de 0 a 10
      body: JSON.stringify({ device_key, level: 'critical', volume: 8, call: '1', sound: 'alarm', group: 'ofertas', ...aviso }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error('celular: Bark respondeu HTTP ' + r.status); // o log é público: nunca imprimir a chave
    return r.ok;
  } catch (e) { console.error('celular: falhou:', e.name); return false; }
}

module.exports = { cifrar, lerChave, urgente, publicar };
