const https = require('https');
const fs    = require('fs');
const path  = require('path');

const TOKEN     = '8955872846:AAE_fgMykV2fDfCDRc98mYluqTz1Bl27eI0';
const ADMIN_ID  = 8856637012;
const ADMIN_ID2 = 8527305104;

const DATA_FILE = path.join(__dirname, 'data.json');

const DEFAULT_DATA = {
  welcome: '🌍 *Welcome to 名ZMAN Worldwide*\n\nPREMIUM QUALITY · WORLDWIDE CONNECT 🇩🇪\n\nChoose an option below 👇',
  notificationsEnabled: true,
  users: [],
  links: {
    shop:          'https://venerable-biscotti-2a1f81.netlify.app',
    instagram:     'https://www.instagram.com/gazman.gloabl?igsh=anZ5dnFrY2NqcGZl&utm_source=qr',
    threema:       'https://threema.id/P6WUXTEV',
    viber_main:    'https://invite.viber.com/?g2=AQA4LlL1flnUh1RUl6o0%2FihFFrbYWPPIU04FvX3CAjTnJqdVU18z8%2F9LqN044FEj',
    viber_content: 'https://invite.viber.com/?g2=AQB6m7MDtikowFaYH98%2FAWySGDA%2B84GK4YCN46JW3EXIiJj7r30wjw3Qj7W5c2jb'
  },
  config: { shopOpen: true, autoReply: true, closedMessage: '⛔ Shop is temporarily closed. Check back soon!' },
  orders: [],
  broadcastHistory: [],
  nextOrderId: 0
};

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) return { ...DEFAULT_DATA, ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) };
  } catch(e) { console.error('Load error:', e.message); }
  return { ...DEFAULT_DATA };
}
function saveData() {
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); }
  catch(e) { console.error('Save error:', e.message); }
}
let db = loadData();

function buildKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '🏪 Shop',          web_app: { url: db.links.shop } }],
      [
        { text: '📸 Instagram',    url: db.links.instagram },
        { text: '🛡️ Threema',      url: db.links.threema }
      ],
      [
        { text: '📢 Viber Main',   url: db.links.viber_main },
        { text: '📱 Viber Content', url: db.links.viber_content }
      ]
    ]
  };
}

function isAdmin(id) { return id === ADMIN_ID || id === ADMIN_ID2; }

function adminKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '📊 Dashboard', callback_data: 'adm_dashboard' }, { text: '👥 Users List', callback_data: 'adm_users' }],
      [{ text: '📝 Edit Welcome', callback_data: 'adm_welcome' }, { text: '🔔 Toggle Notif', callback_data: 'adm_notif' }],
      [{ text: '📣 Broadcast', callback_data: 'adm_broadcast' }, { text: '🔗 Edit Links', callback_data: 'adm_links' }],
      [{ text: '⚙️ Config', callback_data: 'adm_config' }, { text: '📦 Orders', callback_data: 'adm_orders' }],
      [{ text: '📈 Reports', callback_data: 'adm_reports' }]
    ]
  };
}

function api(method, data) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(data);
    const req = https.request({
      hostname: 'api.telegram.org',
      path: `/bot${TOKEN}/${method}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
    }, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch(e) { resolve({}); } });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function trackUser(msg) {
  const id   = msg.from.id;
  const name = [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' ') || 'Unknown';
  const user = msg.from.username || '';
  if (!db.users.find(u => u.id === id)) {
    db.users.push({ id, name, username: user, joined: new Date().toISOString().slice(0, 10) });
    saveData();
  }
}

const adminState = {};

async function sendAdminMenu(chatId) {
  await api('sendMessage', {
    chat_id: chatId,
    text: '🔧 *Admin Panel — 名ZMAN*\n\nSelect an option:',
    parse_mode: 'Markdown',
    reply_markup: adminKeyboard()
  });
}

async function handleCallback(cb) {
  const chatId  = cb.message.chat.id;
  const msgId   = cb.message.message_id;
  const cbData  = cb.data;
  await api('answerCallbackQuery', { callback_query_id: cb.id });

  if (cbData === 'adm_dashboard') {
    const up = process.uptime();
    const h = Math.floor(up / 3600), m = Math.floor((up % 3600) / 60), s = Math.floor(up % 60);
    await api('sendMessage', {
      chat_id: chatId,
      text: `✅ *Bot online!*\n\n⏱️ Uptime: ${h}h ${m}m ${s}s\n👥 Users: ${db.users.length}\n📦 Orders: ${db.orders?.length||0}\n🔔 Notif: ${db.notificationsEnabled?'ON':'OFF'}\n🏪 Shop: ${db.config?.shopOpen!==false?'OPEN':'CLOSED'}`,
      parse_mode: 'Markdown'
    });

  } else if (cbData === 'adm_users') {
    const list = db.users.slice(-30).map(u => `• ${u.name}${u.username?' (@'+u.username+')':''} — ${u.id}`).join('\n') || 'No users yet';
    await api('sendMessage', { chat_id: chatId, text: `👥 *Users (${db.users.length} total)*\n\n${list}`, parse_mode: 'Markdown' });

  } else if (cbData === 'adm_welcome') {
    adminState[chatId] = 'awaiting_welcome';
    await api('sendMessage', { chat_id: chatId, text: '📝 Send the new welcome message:' });

  } else if (cbData === 'adm_notif') {
    db.notificationsEnabled = !db.notificationsEnabled;
    saveData();
    await api('sendMessage', { chat_id: chatId, text: `🔔 Notifications: ${db.notificationsEnabled ? 'ON ✅' : 'OFF ❌'}` });

  } else if (cbData === 'adm_broadcast') {
    adminState[chatId] = 'awaiting_broadcast';
    await api('sendMessage', { chat_id: chatId, text: `📣 Send the message to broadcast to all ${db.users.length} users:` });

  } else if (cbData === 'adm_links') {
    const l = db.links;
    await api('sendMessage', {
      chat_id: chatId,
      text: `🔗 *Current Links:*\n\n🏪 shop: \`${l.shop}\`\n📸 instagram: \`${l.instagram}\`\n🛡️ threema: \`${l.threema}\`\n📢 viber_main: \`${l.viber_main}\`\n📱 viber_content: \`${l.viber_content}\``,
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '🏪 Edit Shop URL',      callback_data: 'adm_link_shop' }],
          [{ text: '📸 Edit Instagram',     callback_data: 'adm_link_instagram' }, { text: '🛡️ Edit Threema', callback_data: 'adm_link_threema' }],
          [{ text: '📢 Edit Viber Main',    callback_data: 'adm_link_viber_main' }, { text: '📱 Edit Viber Content', callback_data: 'adm_link_viber_content' }]
        ]
      }
    });

  } else if (cbData.startsWith('adm_link_')) {
    const key = cbData.replace('adm_link_', '');
    adminState[chatId] = `awaiting_link_${key}`;
    await api('sendMessage', { chat_id: chatId, text: `🔗 Send the new URL for *${key}*:`, parse_mode: 'Markdown' });

  } else if (cbData === 'adm_config') {
    await api('sendMessage', {
      chat_id: chatId,
      text: `⚙️ *Configuration:*\n\n🏪 Shop: ${db.config?.shopOpen!==false?'OPEN':'CLOSED'}\n🤖 Auto-reply: ${db.config?.autoReply!==false?'ON':'OFF'}`,
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: db.config?.shopOpen!==false?'🔴 Close Shop':'🟢 Open Shop', callback_data: 'adm_toggle_shop' }],
          [{ text: db.config?.autoReply!==false?'🔕 Disable Auto-reply':'🔔 Enable Auto-reply', callback_data: 'adm_toggle_autoreply' }],
          [{ text: '✏️ Edit Closed Message', callback_data: 'adm_closed_msg' }]
        ]
      }
    });

  } else if (cbData === 'adm_toggle_shop') {
    db.config = db.config || {};
    db.config.shopOpen = !(db.config.shopOpen !== false);
    saveData();
    await api('sendMessage', { chat_id: chatId, text: `🏪 Shop is now ${db.config.shopOpen ? 'OPEN ✅' : 'CLOSED ❌'}` });

  } else if (cbData === 'adm_toggle_autoreply') {
    db.config = db.config || {};
    db.config.autoReply = !(db.config.autoReply !== false);
    saveData();
    await api('sendMessage', { chat_id: chatId, text: `🤖 Auto-reply: ${db.config.autoReply ? 'ON ✅' : 'OFF ❌'}` });

  } else if (cbData === 'adm_closed_msg') {
    adminState[chatId] = 'awaiting_closed_msg';
    await api('sendMessage', { chat_id: chatId, text: '✏️ Send the new closed message:' });

  } else if (cbData === 'adm_orders') {
    const orders = db.orders || [];
    if (!orders.length) {
      await api('sendMessage', { chat_id: chatId, text: '📦 No orders yet.' });
    } else {
      const icon = { pending: '⏳', confirmed: '✅', shipped: '🚀', done: '🏁', cancelled: '❌' };
      let text = `📦 *Orders (${orders.length})*\n\n`;
      orders.slice(-20).forEach(o => {
        text += `${icon[o.status]||'⏳'} *#${o.id}* — ${o.customer} — ${o.product}\n`;
      });
      await api('sendMessage', { chat_id: chatId, text, parse_mode: 'Markdown' });
    }

  } else if (cbData === 'adm_reports') {
    const now = new Date();
    const today = db.users.filter(u => u.joined === now.toISOString().slice(0, 10)).length;
    await api('sendMessage', {
      chat_id: chatId,
      text: `📈 *Reports*\n\n👥 Total users: ${db.users.length}\n🆕 Joined today: ${today}\n📦 Total orders: ${db.orders?.length||0}\n📣 Broadcasts sent: ${db.broadcastHistory?.length||0}`,
      parse_mode: 'Markdown'
    });
  }
}

async function handleMessage(msg) {
  const chatId = msg.chat.id;
  const text   = msg.text || '';
  const name   = msg.from?.first_name || 'there';

  trackUser(msg);
  console.log(`[${new Date().toLocaleTimeString()}] ${name} (${chatId}): ${text}`);

  if (isAdmin(chatId) && adminState[chatId]) {
    const state = adminState[chatId];
    delete adminState[chatId];

    if (state === 'awaiting_welcome') {
      db.welcome = text; saveData();
      await api('sendMessage', { chat_id: chatId, text: '✅ Welcome message updated!' });

    } else if (state === 'awaiting_broadcast') {
      let sent = 0;
      for (const u of db.users) {
        try { await api('sendMessage', { chat_id: u.id, text, parse_mode: 'Markdown' }); sent++; }
        catch(e) {}
      }
      db.broadcastHistory = db.broadcastHistory || [];
      db.broadcastHistory.push({ text, date: new Date().toISOString(), sent });
      saveData();
      await api('sendMessage', { chat_id: chatId, text: `✅ Broadcast sent to ${sent} users.` });

    } else if (state === 'awaiting_closed_msg') {
      db.config = db.config || {};
      db.config.closedMessage = text; saveData();
      await api('sendMessage', { chat_id: chatId, text: '✅ Closed message updated!' });

    } else if (state.startsWith('awaiting_link_')) {
      const key = state.replace('awaiting_link_', '');
      if (!text.startsWith('http')) {
        await api('sendMessage', { chat_id: chatId, text: '❌ URL must start with https://' });
        return;
      }
      db.links[key] = text; saveData();
      await api('sendMessage', { chat_id: chatId, text: `✅ Link *${key}* updated!`, parse_mode: 'Markdown' });
    }
    return;
  }

  if (isAdmin(chatId) && text === '/admin') {
    await sendAdminMenu(chatId); return;
  }

  if (text.startsWith('/start') || text.startsWith('/menu')) {
    if (!isAdmin(chatId) && db.config?.shopOpen === false) {
      await api('sendMessage', { chat_id: chatId, text: db.config.closedMessage || '⛔ Shop is temporarily closed.' });
    } else {
      await api('sendMessage', {
        chat_id: chatId,
        text: db.welcome,
        parse_mode: 'Markdown',
        reply_markup: buildKeyboard()
      });
    }
  } else if (db.notificationsEnabled && db.config?.autoReply !== false) {
    await api('sendMessage', {
      chat_id: chatId,
      text: `Hey ${name}! 👋 Use the menu below 👇`,
      reply_markup: buildKeyboard()
    });
  }
}

let offset = 0;
async function poll() {
  try {
    const res = await api('getUpdates', { offset, timeout: 30, limit: 100, allowed_updates: ['message', 'callback_query'] });
    if (res.ok && res.result?.length) {
      for (const update of res.result) {
        offset = update.update_id + 1;
        if (update.callback_query) await handleCallback(update.callback_query);
        else if (update.message?.text) await handleMessage(update.message);
      }
    }
  } catch(e) { console.error('Poll error:', e.message); }
  setTimeout(poll, 1500);
}

async function start() {
  try {
    await api('deleteWebhook', { drop_pending_updates: true });
    const me = await api('getMe', {});
    console.log(`Bot running: @${me.result?.username}`);
    await api('setMyCommands', { commands: [
      { command: 'start', description: '🌍 Open 名ZMAN menu' },
      { command: 'menu',  description: '📋 Show all options' }
    ]});
    await api('setChatMenuButton', { menu_button: {
      type: 'web_app', text: '🏪 Shop',
      web_app: { url: db.links.shop }
    }});
    console.log('Ready — polling...');
    for (const aid of [ADMIN_ID, ADMIN_ID2]) {
      await api('sendMessage', { chat_id: aid, text: '✅ 名ZMAN bot started! Send /admin to open the admin panel.' });
    }
    poll();
  } catch(e) {
    console.error('Startup error:', e.message);
    setTimeout(start, 5000);
  }
}

start();
