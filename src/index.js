require('dotenv').config();
const { Telegraf, session } = require('telegraf');
const express = require('express');
const config = require('./config');
const logger = require('./utils/logger');
const db = require('./database');

// Handlers
const adminHandler = require('./handlers/admin');
const userHandler = require('./handlers/user');
const otpPoller = require('./handlers/otp');

// Validate required env vars
if (!config.BOT_TOKEN) { logger.error('BOT_TOKEN missing'); process.exit(1); }
if (!config.CHANNEL_ID) { logger.error('CHANNEL_ID missing'); process.exit(1); }
if (!config.ADMIN_USER_ID) { logger.error('ADMIN_USER_ID missing'); process.exit(1); }

const bot = new Telegraf(config.BOT_TOKEN);
bot.use(session());

// ─── Init OTP poller with bot instance ───────────────────────────────────────
otpPoller.init(bot);

// ─── /start ───────────────────────────────────────────────────────────────────
bot.start((ctx) => {
  const isAdm = adminHandler.isAdmin(ctx.from.id);
  ctx.reply(
    `👋 <b>Welcome to OTP Bot!</b>\n\n` +
    `📱 This bot lets you receive OTPs via virtual numbers.\n\n` +
    `<b>Commands:</b>\n` +
    `🔢 /number — Get a virtual number (in group)\n` +
    `❌ /cancel — Cancel your active number\n` +
    `📊 /status — Check your number status\n` +
    `📈 /stats — Bot statistics\n` +
    (isAdm ? `\n🛠️ /admin — Admin panel\n` : '') +
    `\n<i>Use /number in the group to get started!</i>`,
    { parse_mode: 'HTML' }
  );
});

// ─── /help ────────────────────────────────────────────────────────────────────
bot.help((ctx) => {
  ctx.reply(
    `📖 <b>Bot Help</b>\n\n` +
    `1️⃣ Go to the group and type /number\n` +
    `2️⃣ Select your country from the list\n` +
    `3️⃣ Bot buys a virtual number via API\n` +
    `4️⃣ Wait for OTP — it auto-posts to channel\n\n` +
    `<b>Commands:</b>\n` +
    `/number — Request a virtual number\n` +
    `/cancel — Cancel active number\n` +
    `/status — Check number status\n` +
    `/stats — View statistics\n`,
    { parse_mode: 'HTML' }
  );
});

// ─── User commands ────────────────────────────────────────────────────────────
bot.command('number', userHandler.handleNumberCommand);
bot.command('cancel', userHandler.handleCancelCommand);
bot.command('status', userHandler.handleStatusCommand);
bot.command('stats', adminHandler.handlePublicStats);

// ─── Admin commands ───────────────────────────────────────────────────────────
bot.command('admin', adminHandler.handleAdminMenu);
bot.command('buynumber', adminHandler.handleBuyNumber);

// ─── Callback queries ──────────────────────────────────────────────────────────
bot.action(/^country_cancel$/, async (ctx) => {
  await ctx.answerCbQuery();
  ctx.editMessageText('❌ Cancelled. Use /number to try again.');
});

bot.action(/^country_\w+_.+_\d+$/, userHandler.handleCountrySelect);

bot.action('admin_balance', adminHandler.handleAdminBalance);
bot.action('admin_countries', adminHandler.handleAdminCountries);
bot.action('admin_files', adminHandler.handleAdminFiles);
bot.action('admin_post_file', adminHandler.handleAdminFiles);
bot.action('admin_provider', adminHandler.handleSwitchProvider);
bot.action('admin_stats', adminHandler.handleAdminStats);
bot.action('admin_clear', adminHandler.handleClearAssignments);
bot.action('admin_back', adminHandler.handleAdminMenu);
bot.action(/^admin_sendfile_.+$/, adminHandler.handleSendFileToChannel);
bot.action(/^admin_setprovider_.+$/, adminHandler.handleSetProvider);

// ─── Copy OTP reaction callbacks ──────────────────────────────────────────────
bot.action(/^copy_.+$/, async (ctx) => {
  const otp = ctx.callbackQuery.data.replace('copy_', '');
  await ctx.answerCbQuery(`✅ OTP: ${otp} — tap to copy!`, { show_alert: true });
});

bot.action(/^react_(up|heart|fire)_.+$/, async (ctx) => {
  await ctx.answerCbQuery('Thanks for the reaction! 🙌');
});

// ─── Error handler ────────────────────────────────────────────────────────────
bot.catch((err, ctx) => {
  logger.error(`Bot error for ${ctx.updateType}: ${err.message}`);
});

// ─── Express keep-alive (for Render.com) ─────────────────────────────────────
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => res.send('OTP Bot is running ✅'));
app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

app.listen(PORT, () => logger.info(`Health server on port ${PORT}`));

// ─── Launch ───────────────────────────────────────────────────────────────────
async function main() {
  logger.info('Starting OTP Bot...');
  await bot.launch();
  logger.info(`Bot launched: @${bot.botInfo.username}`);
  otpPoller.startPolling();
  logger.info('OTP polling started');
}

main().catch((err) => {
  logger.error(`Fatal: ${err.message}`);
  process.exit(1);
});

// Graceful shutdown
process.once('SIGINT', () => { otpPoller.stopPolling(); bot.stop('SIGINT'); });
process.once('SIGTERM', () => { otpPoller.stopPolling(); bot.stop('SIGTERM'); });
