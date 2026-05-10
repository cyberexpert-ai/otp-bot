const fivesim = require('./fivesim');
const smspool = require('./smspool');
const db = require('../database');
const logger = require('../utils/logger');

// Country code -> flag emoji map (top 60 countries)
const FLAG_MAP = {
  russia: '🇷🇺', ukraine: '🇺🇦', usa: '🇺🇸', uk: '🇬🇧', england: '🇬🇧',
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
  switzerland: '🇨🇭', belguim: '🇧🇪', czechrepublic: '🇨🇿', romania: '🇷🇴',
  hungary: '🇭🇺', israel: '🇮🇱', iran: '🇮🇷', iraq: '🇮🇶',
  saudiarabia: '🇸🇦', uae: '🇦🇪', qatar: '🇶🇦', jordan: '🇯🇴',
  hongkong: '🇭🇰', taiwan: '🇹🇼', southkorea: '🇰🇷', japan: '🇯🇵',
  australia: '🇦🇺', newzealand: '🇳🇿', canada: '🇨🇦', zambia: '🇿🇲',
};

function getFlag(country) {
  const key = country.toLowerCase().replace(/\s+/g, '');
  return FLAG_MAP[key] || '🌍';
}

function getProvider() {
  const name = db.getActiveProvider();
  if (name === 'smspool') return { api: smspool, name: 'SMSPool' };
  return { api: fivesim, name: '5sim' };
}

async function getBalance() {
  const { api, name } = getProvider();
  try {
    const bal = await api.getBalance();
    return { provider: name, balance: bal };
  } catch (err) {
    logger.error(`getBalance error: ${err.message}`);
    throw err;
  }
}

async function buyNumber(country, service = 'any') {
  const { api, name } = getProvider();
  try {
    const result = await api.buyNumber(country, service);
    return { ...result, provider: name };
  } catch (err) {
    throw err;
  }
}

async function checkSms(orderId) {
  const { api } = getProvider();
  return api.checkSms(orderId);
}

async function cancelOrder(orderId) {
  const { api } = getProvider();
  try { await api.cancelOrder(orderId); } catch {}
}

async function finishOrder(orderId) {
  const { api } = getProvider();
  try {
    if (api.finishOrder) await api.finishOrder(orderId);
  } catch {}
}

// Get available countries from active provider
async function getAvailableCountries(service = 'any') {
  const { api, name } = getProvider();
  try {
    if (name === '5sim') {
      return await api.getAvailableCountries(service);
    } else if (name === 'SMSPool') {
      const countries = await api.getCountries();
      return countries.map(c => ({ code: c.ID, name: c.name, qty: '?' }));
    }
    return [];
  } catch (err) {
    logger.error(`getAvailableCountries error: ${err.message}`);
    throw err;
  }
}

module.exports = { getBalance, buyNumber, checkSms, cancelOrder, finishOrder, getAvailableCountries, getFlag };
