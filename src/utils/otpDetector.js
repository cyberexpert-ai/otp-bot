/**
 * Detects OTP codes from SMS text messages.
 * Supports 4-8 digit codes in various formats.
 */

// Service short name map
const SERVICE_MAP = {
  whatsapp: 'WP', facebook: 'FB', instagram: 'IG', telegram: 'TG',
  google: 'GG', gmail: 'GG', twitter: 'TW', tiktok: 'TT',
  snapchat: 'SC', netflix: 'NF', amazon: 'AZ', paypal: 'PP',
  uber: 'UB', line: 'LN', viber: 'VB', discord: 'DC',
  linkedin: 'LI', microsoft: 'MS', apple: 'AP', yahoo: 'YH',
  unknown: 'UN', any: 'UN',
};

function getServiceShortName(service) {
  if (!service) return 'UN';
  const key = service.toLowerCase();
  return SERVICE_MAP[key] || service.substring(0, 2).toUpperCase();
}

/**
 * Extract OTP code from SMS text
 * @param {string} text - SMS message text
 * @returns {string|null} - OTP code or null
 */
function extractOtp(text) {
  if (!text) return null;

  // Pattern 1: "Your code is 123456"
  let match = text.match(/(?:code|otp|pin|password|verification|verify|token|passcode)[^\d]*(\d{4,8})/i);
  if (match) return match[1];

  // Pattern 2: "123456 is your code"
  match = text.match(/(\d{4,8})\s+(?:is|are)\s+your\s+(?:code|otp|pin|verification|token)/i);
  if (match) return match[1];

  // Pattern 3: "G-123456" or "FB-12345" (service prefix)
  match = text.match(/[A-Z]+-(\d{4,8})/);
  if (match) return match[1];

  // Pattern 4: standalone 6-digit code (most common OTP length)
  const codes = text.match(/\b(\d{6})\b/g);
  if (codes && codes.length === 1) return codes[0];

  // Pattern 5: standalone 4-digit code
  const codes4 = text.match(/\b(\d{4})\b/g);
  if (codes4 && codes4.length === 1) return codes4[0];

  // Pattern 6: standalone 5-8 digit code
  match = text.match(/\b(\d{5,8})\b/);
  if (match) return match[1];

  return null;
}

/**
 * Detect which service sent the SMS
 */
function detectService(text) {
  if (!text) return 'Unknown';
  const lower = text.toLowerCase();
  if (lower.includes('whatsapp')) return 'WhatsApp';
  if (lower.includes('facebook') || lower.includes('fb')) return 'Facebook';
  if (lower.includes('instagram')) return 'Instagram';
  if (lower.includes('telegram')) return 'Telegram';
  if (lower.includes('google') || lower.includes('gmail')) return 'Google';
  if (lower.includes('twitter') || lower.includes('x.com')) return 'Twitter';
  if (lower.includes('tiktok')) return 'TikTok';
  if (lower.includes('snapchat')) return 'Snapchat';
  if (lower.includes('amazon')) return 'Amazon';
  if (lower.includes('paypal')) return 'PayPal';
  if (lower.includes('uber')) return 'Uber';
  if (lower.includes('netflix')) return 'Netflix';
  if (lower.includes('discord')) return 'Discord';
  if (lower.includes('microsoft') || lower.includes('outlook')) return 'Microsoft';
  if (lower.includes('apple') || lower.includes('icloud')) return 'Apple';
  return 'Unknown';
}

module.exports = { extractOtp, detectService, getServiceShortName };
