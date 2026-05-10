const { getServiceShortName } = require('./otpDetector');

// Service full name map
const SERVICE_FULL = {
  WP: 'WhatsApp', FB: 'Facebook', TG: 'Telegram', IG: 'Instagram',
  GG: 'Google', TW: 'Twitter', TT: 'TikTok', SC: 'Snapchat',
  NF: 'Netflix', AZ: 'Amazon', PP: 'PayPal', DC: 'Discord',
  LI: 'LinkedIn', MS: 'Microsoft', AP: 'Apple', UN: 'Unknown',
};

// Country -> flag (extended list)
const FLAG_MAP = {
  russia: '🇷🇺', ukraine: '🇺🇦', usa: '🇺🇸', uk: '🇬🇧',
  india: '🇮🇳', china: '🇨🇳', brazil: '🇧🇷', indonesia: '🇮🇩',
  germany: '🇩🇪', france: '🇫🇷', spain: '🇪🇸', italy: '🇮🇹',
  mexico: '🇲🇽', turkey: '🇹🇷', vietnam: '🇻🇳', philippines: '🇵🇭',
  thailand: '🇹🇭', malaysia: '🇲🇾', nigeria: '🇳🇬', kenya: '🇰🇪',
  ghana: '🇬🇭', ethiopia: '🇪🇹', egypt: '🇪🇬', southafrica: '🇿🇦',
  venezuela: '🇻🇪', colombia: '🇨🇴', argentina: '🇦🇷', chile: '🇨🇱',
  peru: '🇵🇪', pakistan: '🇵🇰', bangladesh: '🇧🇩', srilanka: '🇱🇰',
  myanmar: '🇲🇲', cambodia: '🇰🇭', kazakhstan: '🇰🇿', uzbekistan: '🇺🇿',
  portugal: '🇵🇹', netherlands: '🇳🇱', poland: '🇵🇱', sweden: '🇸🇪',
  norway: '🇳🇴', denmark: '🇩🇰', finland: '🇫🇮', austria: '🇦🇹',
  switzerland: '🇨🇭', czechrepublic: '🇨🇿', romania: '🇷🇴', zambia: '🇿🇲',
  hongkong: '🇭🇰', taiwan: '🇹🇼', southkorea: '🇰🇷', japan: '🇯🇵',
  australia: '🇦🇺', canada: '🇨🇦', israel: '🇮🇱', uae: '🇦🇪',
  iran: '🇮🇷', iraq: '🇮🇶', saudiarabia: '🇸🇦', jordan: '🇯🇴',
};

function getFlag(country) {
  if (!country) return '🌍';
  const key = country.toLowerCase().replace(/[\s_-]/g, '');
  return FLAG_MAP[key] || '🌍';
}

/**
 * Build the formatted channel OTP message text
 */
function buildChannelMessage({ shortName, flag, number, otp, country, service, smsText }) {
  const svcFull = SERVICE_FULL[shortName] || service || 'Unknown';
  const now = new Date();
  const time = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const date = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    `🔔 <b>New OTP Received</b>\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `📱 <b>Number:</b>  <code>${number}</code>\n` +
    `🌍 <b>Country:</b>  ${flag} ${country}\n` +
    `🔑 <b>Service:</b>  ${shortName} — ${svcFull}\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `🔐 <b>OTP Code:</b>\n` +
    `\n` +
    `       <code>${otp}</code>\n` +
    `\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `💬 <i>${escapeHtml(smsText.substring(0, 120))}</i>\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `🕐 ${date} · ${time}`
  );
}

/**
 * Inline keyboard for channel post (tap to copy OTP)
 */
function buildChannelKeyboard(otp, number) {
  return {
    inline_keyboard: [
      [
        { text: `📋 Copy OTP: ${otp}`, callback_data: `copy_${otp}` },
      ],
      [
        { text: '👍', callback_data: `react_up_${number}` },
        { text: '❤️', callback_data: `react_heart_${number}` },
        { text: '🔥', callback_data: `react_fire_${number}` },
      ],
    ],
  };
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

module.exports = { buildChannelMessage, buildChannelKeyboard, getFlag, getServiceShortName };
