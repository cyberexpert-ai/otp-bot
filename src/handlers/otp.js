const db = require('../database');
const provider = require('../providers');
const { extractOtp, detectService } = require('../utils/otpDetector');
const { buildChannelMessage, buildChannelKeyboard, getFlag } = require('../utils/formatter');
const config = require('../config');
const logger = require('../utils/logger');

let bot = null;
let pollTimer = null;

function init(botInstance) {
  bot = botInstance;
}

/**
 * Main polling loop — checks all active assignments for incoming SMS
 */
async function pollAll() {
  const assignments = db.getActiveAssignments();
  if (!assignments.length) return;

  for (const assignment of assignments) {
    const { userId, orderId, numberId, number, country, flag, service, assignedAt } = assignment;

    // Timeout: cancel if waiting too long
    const elapsedMin = (Date.now() - assignedAt) / 60000;
    if (elapsedMin > config.OTP_WAIT_MINUTES) {
      logger.info(`Number ${number} timed out for user ${userId}`);
      db.updateNumberStatus(numberId, 'timeout');
      db.clearUserAssignment(userId);
      try {
        await provider.cancelOrder(orderId);
        await bot.telegram.sendMessage(userId,
          `⏰ Your number <code>${number}</code> timed out (${config.OTP_WAIT_MINUTES} min). Use /number to get a new one.`,
          { parse_mode: 'HTML' }
        );
      } catch {}
      continue;
    }

    // Poll for SMS
    try {
      const smsText = await provider.checkSms(orderId);
      if (!smsText) continue;

      const otp = extractOtp(smsText);
      if (!otp) {
        logger.info(`SMS received for ${number} but no OTP found: ${smsText.substring(0, 60)}`);
        continue;
      }

      logger.info(`OTP ${otp} received for ${number} (user ${userId})`);

      // Determine service short name
      const detectedService = detectService(smsText);
      const svcShort = getServiceShortName(service !== 'any' ? service : detectedService);
      const countryFlag = flag || getFlag(country);

      // Post to channel
      const text = buildChannelMessage({
        shortName: svcShort,
        flag: countryFlag,
        number,
        otp,
        country,
        service: detectedService,
        smsText,
      });
      const keyboard = buildChannelKeyboard(otp, number);

      await bot.telegram.sendMessage(config.CHANNEL_ID, text, {
        parse_mode: 'HTML',
        reply_markup: keyboard,
      });

      // Notify the user privately
      try {
        await bot.telegram.sendMessage(userId,
          `✅ <b>OTP Received!</b>\n\n📱 Number: <code>${number}</code>\n🔐 OTP: <code>${otp}</code>\n\nCheck the channel for the full post.`,
          { parse_mode: 'HTML' }
        );
      } catch {}

      // Update DB
      db.updateNumberStatus(numberId, 'completed', { otp, smsText, completedAt: Date.now() });
      db.clearUserAssignment(userId);
      db.incrementOtpCount();

      // Finish order on provider
      await provider.finishOrder(orderId);

    } catch (err) {
      logger.warn(`Poll error for ${number}: ${err.message}`);
    }
  }
}

function getServiceShortName(svc) {
  const map = {
    whatsapp: 'WP', facebook: 'FB', instagram: 'IG', telegram: 'TG',
    google: 'GG', twitter: 'TW', tiktok: 'TT', discord: 'DC',
    unknown: 'UN', any: 'UN',
  };
  if (!svc) return 'UN';
  return map[svc.toLowerCase()] || svc.substring(0, 2).toUpperCase();
}

function startPolling() {
  if (pollTimer) return;
  logger.info(`Starting OTP poll loop every ${config.POLL_INTERVAL / 1000}s`);
  pollTimer = setInterval(async () => {
    try { await pollAll(); } catch (err) { logger.error(`Poll loop error: ${err.message}`); }
  }, config.POLL_INTERVAL);
}

function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

module.exports = { init, startPolling, stopPolling };
