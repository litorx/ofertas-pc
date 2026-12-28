// Notificação URGENTE no celular (app ntfy) para promo de TV e de memória RAM.
// Nada para configurar: o nome do tópico (que funciona como senha) sai do token do bot, que já é um secret.
// No Telegram, /celular mostra o link para assinar e manda um aviso de teste.
const crypto = require('crypto');

const topico = () => {
  const tok = (process.env.TG_BOT_TOKEN || '').trim();
  return tok ? 'ofertas-' + crypto.createHmac('sha256', tok).update('ntfy').digest('hex').slice(0, 24) : '';
};

// só TV e RAM apitam; "urgente": true/false na peça do config.json força um lado ou outro
const urgente = (p) => p.urgente ?? /^(tv|ram|mem[oó]ria)\b/i.test(p.nome);

async function publicar(aviso) {
  const topic = topico();
  if (!topic) return false;
  try {
    const r = await fetch('https://ntfy.sh/', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic, priority: 5, tags: ['rotating_light'], ...aviso }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error('celular: ntfy respondeu HTTP ' + r.status); // o log é público: nunca imprimir o tópico
    return r.ok;
  } catch (e) { console.error('celular: falhou:', e.name); return false; }
}

module.exports = { topico, urgente, publicar };
