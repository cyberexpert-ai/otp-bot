const { Markup } = require('telegraf');
const db = require('../database');
const provider = require('../providers');
const config = require('../config');
const logger = require('../utils/logger');

// Paginate country list into chunks of 20 per page
function paginateCountries(countries, page = 0, pageSize = 20) {
  const start = page * pageSize;
  return countries.slice(start, start + pageSize);
}

/**
 * /number command — user requests a virtual number from group
 */
async function handleNumberCommand(ctx) {
  const userId = ctx.from.id;
  const chatId = ctx.chat.id;

  // Only allow in configured group
  if (config.GROUP_ID && String(chatId) !== String(config.GROUP_ID)) {
    return ctx.reply('⛔ This command can only be used in the designated group.');
  }

  // Check if user already has an active assignment
  const existing = db.getUserAssignment(userId);
  if (existing && existing.status === 'waiting') {
    const waited = Math.floor((Date.now() - existing.assignedAt) / 60000);
    return ctx.reply(
      `⚠️ You already have an active number.\n\n` +
      `📱 Number: <code>${existing.number}</code>\n` +
      `⏳ Waiting for OTP... (${waited} min)\n\n` +
      `Use /cancel to release and request a new one.`,
      { parse_mode: 'HTML' }
    );
  }

  // Send loading message
  const msg = await ctx.reply('🔄 Fetching available countries...');

  try {
    const countries = await provider.getAvailableCountries('any');
    if (!countries || countries.length === 0) {
      return ctx.telegram.editMessageText(chatId, msg.message_id, undefined,
        '❌ No countries available right now. Try again later.');
    }

    // Store countries in a temporary session (in-memory)
    ctx.session = ctx.session || {};
    ctx.session[userId] = { countries, step: 'selectCountry' };

    const page = paginateCountries(countries, 0);
    const buttons = page.map(c => ([
      Markup.button.callback(
        `${provider.getFlag(c.name)} ${c.name} ${c.qty !== '?' ? `(${c.qty})` : ''}`,
        `country_${c.code}_${encodeCountryName(c.name)}_0`
      )
    ]));

    // Add next page button if needed
    if (countries.length > 20) {
      buttons.push([Markup.button.callback('➡️ Next Page', `countrypage_1_${userId}`)]);
    }
    buttons.push([Markup.button.callback('❌ Cancel', 'country_cancel')]);

    await ctx.telegram.editMessageText(chatId, msg.message_id, undefined,
      `🌍 <b>Select a Country</b>\n\nShowing ${Math.min(20, countries.length)} of ${countries.length} available countries.\nTap to select:`,
      {
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: buttons },
      }
    );
  } catch (err) {
    logger.error(`handleNumberCommand error: ${err.message}`);
    ctx.telegram.editMessageText(chatId, msg.message_id, undefined,
      `❌ Error fetching countries: ${err.message}`);
  }
}

function encodeCountryName(name) {
  return encodeURIComponent(name).substring(0, 30);
}

/**
 * Callback: user selects a country
 */
async function handleCountrySelect(ctx) {
  await ctx.answerCbQuery();
  const userId = ctx.from.id;
  const data = ctx.callbackQuery.data; // country_<code>_<name>_<page>

  if (data === 'country_cancel') {
    return ctx.editMessageText('❌ Cancelled. Use /number to try again.');
  }

  const parts = data.split('_');
  const countryCode = parts[1];
  const countryName = decodeURIComponent(parts[2] || countryCode);

  const msg = await ctx.editMessageText(`⏳ Buying number in <b>${countryName}</b>...`, { parse_mode: 'HTML' });

  try {
    const result = await provider.buyNumber(countryCode, 'any');
    const flag = provider.getFlag(countryName);

    // Save to DB
    db.saveNumber(result.numberId, {
      number: result.number,
      country: countryName,
      service: 'any',
      provider: result.provider,
      orderId: result.orderId,
      userId,
      status: 'waiting',
    });

    db.setUserAssignment(userId, {
      numberId: result.numberId,
      number: result.number,
      country: countryName,
      flag,
      service: 'any',
      provider: result.provider,
      orderId: result.orderId,
      status: 'waiting',
    });

    // Save to country file
    db.saveNumberToFile(countryName, result.number);

    await ctx.telegram.editMessageText(
      ctx.chat.id, msg.message_id, undefined,
      `✅ <b>Number Assigned!</b>\n\n` +
      `${flag} <b>Country:</b> ${countryName}\n` +
      `📱 <b>Number:</b> <code>${result.number}</code>\n` +
      `🔌 <b>Provider:</b> ${result.provider}\n\n` +
      `⏳ Waiting for OTP (up to ${config.OTP_WAIT_MINUTES} min)...\n` +
      `When OTP arrives, it will be posted to the channel automatically.\n\n` +
      `Use /cancel to release this number.`,
      { parse_mode: 'HTML' }
    );

    logger.info(`User ${userId} assigned number ${result.number} (${countryName})`);
  } catch (err) {
    logger.error(`handleCountrySelect error: ${err.message}`);
    await ctx.telegram.editMessageText(
      ctx.chat.id, msg.message_id, undefined,
      `❌ Failed to buy number: ${err.message}\n\nTry /number again.`
    );
  }
}

/**
 * /cancel — user cancels their active number
 */
async function handleCancelCommand(ctx) {
  const userId = ctx.from.id;
  const assignment = db.getUserAssignment(userId);

  if (!assignment) {
    return ctx.reply('ℹ️ You have no active number assignment.');
  }

  try {
    await provider.cancelOrder(assignment.orderId);
  } catch {}

  db.clearUserAssignment(userId);
  ctx.reply(`✅ Your number <code>${assignment.number}</code> has been released.`, { parse_mode: 'HTML' });
}

/**
 * /status — user checks their active assignment
 */
async function handleStatusCommand(ctx) {
  const userId = ctx.from.id;
  const assignment = db.getUserAssignment(userId);

  if (!assignment) {
    return ctx.reply('ℹ️ You have no active number. Use /number to request one.');
  }

  const waited = Math.floor((Date.now() - assignment.assignedAt) / 60000);
  ctx.reply(
    `📊 <b>Your Number Status</b>\n\n` +
    `📱 Number: <code>${assignment.number}</code>\n` +
    `🌍 Country: ${assignment.flag} ${assignment.country}\n` +
    `⏳ Waiting: ${waited} min\n` +
    `📡 Status: ${assignment.status === 'waiting' ? '🟡 Waiting for OTP' : '✅ ' + assignment.status}`,
    { parse_mode: 'HTML' }
  );
}

module.exports = { handleNumberCommand, handleCountrySelect, handleCancelCommand, handleStatusCommand };
