const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');

const BASE_URL = 'https://api.smspool.net';

const api = axios.create({ baseURL: BASE_URL, timeout: 15000 });

async function getBalance() {
  const res = await api.post('/request/balance', null, {
    params: { key: config.SMSPOOL_API_KEY },
  });
  return res.data.balance;
}

async function getCountries() {
  const res = await api.post('/country/retrieve_all', null, {
    params: { key: config.SMSPOOL_API_KEY },
  });
  return res.data; // array of { ID, name, code }
}

async function getServices(countryId) {
  const res = await api.post('/service/retrieve_all', null, {
    params: { key: config.SMSPOOL_API_KEY, country_id: countryId },
  });
  return res.data;
}

async function buyNumber(countryId, serviceId = '1') {
  try {
    const res = await api.post('/purchase/sms', null, {
      params: {
        key: config.SMSPOOL_API_KEY,
        country: countryId,
        service: serviceId,
      },
    });
    const data = res.data;
    if (data.success !== 1) throw new Error(data.message || 'Purchase failed');
    return {
      numberId: String(data.order_id),
      number: '+' + data.number,
      orderId: String(data.order_id),
      status: 'waiting',
    };
  } catch (err) {
    logger.error(`[SMSPool] buyNumber error: ${err.message}`);
    throw new Error(`SMSPool: ${err.message}`);
  }
}

async function checkSms(orderId) {
  try {
    const res = await api.post('/sms/check', null, {
      params: { key: config.SMSPOOL_API_KEY, orderid: orderId },
    });
    if (res.data.sms) return res.data.sms;
    return null;
  } catch (err) {
    logger.warn(`[SMSPool] checkSms error: ${err.message}`);
    return null;
  }
}

async function cancelOrder(orderId) {
  try {
    await api.post('/sms/cancel', null, {
      params: { key: config.SMSPOOL_API_KEY, orderid: orderId },
    });
  } catch (err) {
    logger.warn(`[SMSPool] cancelOrder error: ${err.message}`);
  }
}

module.exports = { getBalance, getCountries, getServices, buyNumber, checkSms, cancelOrder };
