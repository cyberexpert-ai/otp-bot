const { Markup } = require('telegraf');
const fs = require('fs');
const path = require('path');
const db = require('../database');
const provider = require('../providers');
const config = require('../config');
const logger = require('../utils/logger');

function isAdmin(userId) {
  return userId === config.ADMIN_USER_ID;
}

// ─── /admin ─────────────────────────────────────────────────────────────────
async function handleAdminMenu(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.reply('⛔ Admin only.');
  ctx.reply(
    `🛠️ <b>Admin Panel</b>\n\nChoose an option:`,
    {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: '💰 Check Balance', callback_data: 'admin_balance' }],
          [{ text: '🌍 Browse Countries (API)', callback_data: 'admin_countries' }],
          [{ text: '📁 List Country Files', callback_data: 'admin_files' }],
          [{ text: '📤 Post File to Channel', callback_data: 'admin_post_file' }],
          [{ text: '🔌 Switch Provider', callback_data: 'admin_provider' }],
          [{ text: '📊 Stats', callback_data: 'admin_stats' }],
          [{ text: '🗑️ Clear All Assignments', callback_data: 'admin_clear' }],
        ],
      },
    }
  );
}

// ─── Balance ─────────────────────────────────────────────────────────────────
async function handleAdminBalance(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.answerCbQuery('⛔ Admin only.');
  await ctx.answerCbQuery();
  try {
    const { provider: pName, balance } = await provider.getBalance();
    ctx.editMessageText(`💰 <b>${pName} Balance:</b> $${balance}`, { parse_mode: 'HTML' });
  } catch (err) {
    ctx.editMessageText(`❌ Balance error: ${err.message}`);
  }
}

// ─── Browse countries from API ────────────────────────────────────────────────
async function handleAdminCountries(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.answerCbQuery('⛔ Admin only.');
  await ctx.answerCbQuery('Fetching... please wait');
  const msg = await ctx.reply('🔄 Fetching available countries from API...');
  try {
    const countries = await provider.getAvailableCountries('any');
    if (!countries.length) return ctx.telegram.editMessageText(ctx.chat.id, msg.message_id, undefined, '❌ No countries found.');
    const list = countries.slice(0, 30).map((c, i) =>
      `${i + 1}. ${provider.getFlag(c.name)} <b>${c.name}</b> — ${c.qty} numbers`
    ).join('\n');
    ctx.telegram.editMessageText(ctx.chat.id, msg.message_id, undefined,
      `🌍 <b>Available Countries (Top 30)</b>\n\n${list}\n\n<i>Use /buynumber [country] to buy</i>`,
      { parse_mode: 'HTML' }
    );
  } catch (err) {
    ctx.telegram.editMessageText(ctx.chat.id, msg.message_id, undefined, `❌ Error: ${err.message}`);
  }
}

// ─── /buynumber command ───────────────────────────────────────────────────────
async function handleBuyNumber(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.reply('⛔ Admin only.');
  const args = ctx.message.text.split(' ').slice(1);
  if (args.length < 1) {
    return ctx.reply('Usage: /buynumber [country] [service?]\nExample: /buynumber india any');
  }
  const country = args[0];
  const service = args[1] || 'any';
  const msg = await ctx.reply(`⏳ Buying ${service} number in <b>${country}</b>...`, { parse_mode: 'HTML' });
  try {
    const result = await provider.buyNumber(country, service);
    const flag = provider.getFlag(country);
    db.saveNumber(result.numberId, {
      number: result.number,
      country,
      service,
      provider: result.provider,
      orderId: result.orderId,
      userId: 'admin',
      status: 'admin_purchased',
    });
    db.saveNumberToFile(country, result.number);
    ctx.telegram.editMessageText(ctx.chat.id, msg.message_id, undefined,
      `✅ <b>Number Purchased!</b>\n\n${flag} Country: ${country}\n📱 Number: <code>${result.number}</code>\n🔌 Provider: ${result.provider}\n\nSaved to <code>${country}.txt</code>`,
      { parse_mode: 'HTML' }
    );
  } catch (err) {
    ctx.telegram.editMessageText(ctx.chat.id, msg.message_id, undefined, `❌ Failed: ${err.message}`);
  }
}

// ─── List files ───────────────────────────────────────────────────────────────
async function handleAdminFiles(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.answerCbQuery('⛔');
  await ctx.answerCbQuery();
  const countries = db.listCountryFiles();
  if (!countries.length) return ctx.editMessageText('📁 No country files yet. Buy numbers first.');
  const buttons = countries.map(c => ([{ text: `📄 ${c}`, callback_data: `admin_sendfile_${c}` }]));
  buttons.push([{ text: '🔙 Back', callback_data: 'admin_back' }]);
  ctx.editMessageText('📁 <b>Country Files</b>\nSelect to post to channel:', {
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: buttons },
  });
}

// ─── Post file to channel ─────────────────────────────────────────────────────
async function handleSendFileToChannel(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.answerCbQuery('⛔');
  await ctx.answerCbQuery();
  const country = ctx.callbackQuery.data.replace('admin_sendfile_', '');
  const content = db.getCountryFile(country);
  if (!content) return ctx.editMessageText('❌ File not found.');
  const filePath = path.join(config.NUMBERS_DIR, `${country}.txt`);
  const lines = content.split('\n').filter(Boolean);
  try {
    await ctx.telegram.sendDocument(config.CHANNEL_ID, { source: filePath, filename: `${country}.txt` }, {
      caption: `📋 <b>${country} Numbers</b>\n📞 ${lines.length} numbers available\n\n📌 Copy a number and send to bot for OTP`,
      parse_mode: 'HTML',
    });
    ctx.editMessageText(`✅ <b>${country}.txt</b> posted to channel (${lines.length} numbers).`, { parse_mode: 'HTML' });
  } catch (err) {
    ctx.editMessageText(`❌ Error posting file: ${err.message}`);
  }
}

// ─── Switch provider ──────────────────────────────────────────────────────────
async function handleSwitchProvider(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.answerCbQuery('⛔');
  await ctx.answerCbQuery();
  const current = db.getActiveProvider();
  ctx.editMessageText(
    `🔌 <b>Switch Provider</b>\nCurrent: <b>${current}</b>`,
    {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: `${current === '5sim' ? '✅ ' : ''}5sim`, callback_data: 'admin_setprovider_5sim' }],
          [{ text: `${current === 'smspool' ? '✅ ' : ''}SMSPool`, callback_data: 'admin_setprovider_smspool' }],
          [{ text: '🔙 Back', callback_data: 'admin_back' }],
        ],
      },
    }
  );
}

async function handleSetProvider(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.answerCbQuery('⛔');
  const p = ctx.callbackQuery.data.replace('admin_setprovider_', '');
  db.setActiveProvider(p);
  await ctx.answerCbQuery(`✅ Provider set to ${p}`);
  ctx.editMessageText(`✅ Provider switched to <b>${p}</b>`, { parse_mode: 'HTML' });
}

// ─── Stats ────────────────────────────────────────────────────────────────────
async function handleAdminStats(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.answerCbQuery('⛔');
  await ctx.answerCbQuery();
  const s = db.getStats();
  ctx.editMessageText(
    `📊 <b>Bot Statistics</b>\n\n` +
    `📦 Total Numbers Bought: ${s.totalBought}\n` +
    `🔐 Total OTPs Received: ${s.totalOtpReceived}\n` +
    `👥 Active Assignments: ${s.activeAssignments}\n` +
    `📁 Saved Countries: ${s.savedCountries}\n` +
    `🔌 Active Provider: ${db.getActiveProvider()}`,
    { parse_mode: 'HTML' }
  );
}

// ─── Clear all assignments ────────────────────────────────────────────────────
async function handleClearAssignments(ctx) {
  if (!isAdmin(ctx.from.id)) return ctx.answerCbQuery('⛔');
  await ctx.answerCbQuery();
  const dbData = require('fs').existsSync('./data/db.json')
    ? JSON.parse(require('fs').readFileSync('./data/db.json'))
    : {};
  dbData.userAssignments = {};
  require('fs').writeFileSync('./data/db.json', JSON.stringify(dbData, null, 2));
  ctx.editMessageText('✅ All user assignments cleared.');
}

// ─── /stats (public command) ──────────────────────────────────────────────────
async function handlePublicStats(ctx) {
  const s = db.getStats();
  ctx.reply(
    `📊 <b>Bot Stats</b>\n\n🔐 OTPs Delivered: ${s.totalOtpReceived}\n👥 Active Numbers: ${s.activeAssignments}`,
    { parse_mode: 'HTML' }
  );
}

module.exports = {
  handleAdminMenu,
  handleAdminBalance,
  handleAdminCountries,
  handleBuyNumber,
  handleAdminFiles,
  handleSendFileToChannel,
  handleSwitchProvider,
  handleSetProvider,
  handleAdminStats,
  handleClearAssignments,
  handlePublicStats,
  isAdmin,
};
