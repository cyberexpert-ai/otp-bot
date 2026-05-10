const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');

const BASE_URL = 'https://5sim.net/v1';

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    Authorization: `Bearer ${config.FIVESIM_API_KEY}`,
    Accept: 'application/json',
  },
  timeout: 15000,
});

// ─── Get account balance ─────────────────────────────────────────────────────
async function getBalance() {
  const res = await api.get('/user/profile');
  return res.data.balance;
}

// ─── Get available countries ─────────────────────────────────────────────────
async function getCountries() {
  const res = await api.get('/guest/countries');
  // Returns object: { countryCode: { iso: .., prefix: .., text_en: .. } }
  return res.data;
}

// ─── Get products for a country ──────────────────────────────────────────────
async function getProducts(country, service = 'any') {
  const res = await api.get(`/guest/products/${country}/${service}`);
  return res.data; // { serviceName: { Category, Qty, Price } }
}

// ─── Buy a number ────────────────────────────────────────────────────────────
async function buyNumber(country, service = 'any') {
  try {
    const res = await api.get(`/user/buy/activation/${country}/any/${service}`);
    const { id, phone, status } = res.data;
    logger.info(`[5sim] Bought number: ${phone} | order: ${id}`);
    return { numberId: String(id), number: phone, orderId: String(id), status };
  } catch (err) {
    const msg = err.response?.data || err.message;
    logger.error(`[5sim] buyNumber error: ${JSON.stringify(msg)}`);
    throw new Error(`5sim: ${err.response?.data || err.message}`);
  }
}

// ─── Check SMS for order ─────────────────────────────────────────────────────
async function checkSms(orderId) {
  try {
    const res = await api.get(`/user/check/${orderId}`);
    const { sms } = res.data;
    if (sms && sms.length > 0) {
      return sms[sms.length - 1].text; // latest SMS text
    }
    return null;
  } catch (err) {
    logger.warn(`[5sim] checkSms error for ${orderId}: ${err.message}`);
    return null;
  }
}

// ─── Finish / cancel order ───────────────────────────────────────────────────
async function finishOrder(orderId) {
  try {
    await api.get(`/user/finish/${orderId}`);
    logger.info(`[5sim] Order ${orderId} finished`);
  } catch (err) {
    logger.warn(`[5sim] finishOrder error: ${err.message}`);
  }
}

async function cancelOrder(orderId) {
  try {
    await api.get(`/user/cancel/${orderId}`);
    logger.info(`[5sim] Order ${orderId} cancelled`);
  } catch (err) {
    logger.warn(`[5sim] cancelOrder error: ${err.message}`);
  }
}

// ─── Get available countries with qty > 0 ────────────────────────────────────
async function getAvailableCountries(service = 'any') {
  try {
    const countries = await getCountries();
    const available = [];
    for (const [code, info] of Object.entries(countries)) {
      try {
        const products = await getProducts(code, service);
        const totalQty = Object.values(products).reduce((sum, p) => sum + (p.Qty || 0), 0);
        if (totalQty > 0) {
          available.push({
            code,
            name: info.text_en || code,
            qty: totalQty,
          });
        }
      } catch {
        // skip country if error
      }
    }
    return available.sort((a, b) => b.qty - a.qty);
  } catch (err) {
    logger.error(`[5sim] getAvailableCountries error: ${err.message}`);
    throw err;
  }
}

module.exports = {
  getBalance,
  getCountries,
  getProducts,
  buyNumber,
  checkSms,
  finishOrder,
  cancelOrder,
  getAvailableCountries,
};
