/**
 * Configuration loader from environment variables
 */

import dotenv from 'dotenv';

dotenv.config();

/**
 * Configuration object with sensible defaults
 * @type {Object}
 */
const config = {
  // Server configuration
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // API credentials and endpoints
  dualToken: process.env.DUAL_TOKEN,
  dualApiBase: process.env.DUAL_API_BASE || 'https://blockv-labs.io',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY,

  // Admin wallet for escalations
  adminWallet: process.env.ADMIN_WALLET,

  // AI model configuration
  model: process.env.MODEL || 'claude-sonnet-4-5-20250514',

  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',

  // Event store size (in-memory)
  eventStoreMaxSize: parseInt(process.env.EVENT_STORE_MAX_SIZE || '1000', 10),

  // Decision timeout (ms)
  decisionTimeout: parseInt(process.env.DECISION_TIMEOUT || '30000', 10),

  // Retry configuration
  maxRetries: parseInt(process.env.MAX_RETRIES || '3', 10),
  retryDelayMs: parseInt(process.env.RETRY_DELAY_MS || '1000', 10),
};

/**
 * Validate required configuration
 */
function validateConfig() {
  const required = ['dualToken', 'anthropicApiKey', 'adminWallet'];
  const missing = required.filter(key => !config[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.map(k =>
        k === 'dualToken' ? 'DUAL_TOKEN' :
        k === 'anthropicApiKey' ? 'ANTHROPIC_API_KEY' :
        k === 'adminWallet' ? 'ADMIN_WALLET' : k
      ).join(', ')}`
    );
  }
}

export { config, validateConfig };
