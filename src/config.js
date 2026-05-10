require('dotenv').config();

module.exports = {
  BOT_TOKEN: process.env.BOT_TOKEN,
  CHANNEL_ID: process.env.CHANNEL_ID,
  GROUP_ID: process.env.GROUP_ID,
  ADMIN_USER_ID: parseInt(process.env.ADMIN_USER_ID),

  // Provider API Keys
  FIVESIM_API_KEY: process.env.FIVESIM_API_KEY,
  SMSPOOL_API_KEY: process.env.SMSPOOL_API_KEY,
  PVACODES_API_KEY: process.env.PVACODES_API_KEY,
  TIGERSMS_API_KEY: process.env.TIGERSMS_API_KEY,

  // Default provider
  DEFAULT_PROVIDER: process.env.DEFAULT_PROVIDER || '5sim',

  // Polling interval (ms) for checking incoming SMS
  POLL_INTERVAL: parseInt(process.env.POLL_INTERVAL) || 5000,

  // Max wait time for OTP (minutes)
  OTP_WAIT_MINUTES: parseInt(process.env.OTP_WAIT_MINUTES) || 20,

  // Data paths
  DATA_DIR: './data',
  NUMBERS_DIR: './numbers',
};
