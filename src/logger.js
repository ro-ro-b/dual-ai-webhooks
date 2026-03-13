/**
 * Structured logger for consistent log output
 */

import { config } from './config.js';

const logLevels = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const currentLevel = logLevels[config.logLevel] || logLevels.info;

/**
 * Format timestamp for logs
 * @returns {string} ISO timestamp
 */
function getTimestamp() {
  return new Date().toISOString();
}

/**
 * Log a message with level and context
 * @param {string} level - Log level (debug, info, warn, error)
 * @param {string} message - Log message
 * @param {Object} context - Additional context object
 */
function log(level, message, context = {}) {
  if (logLevels[level] < currentLevel) {
    return;
  }

  const logEntry = {
    timestamp: getTimestamp(),
    level: level.toUpperCase(),
    message,
    ...context,
  };

  const output = JSON.stringify(logEntry);

  if (level === 'error') {
    console.error(output);
  } else if (level === 'warn') {
    console.warn(output);
  } else {
    console.log(output);
  }
}

export const logger = {
  /**
   * Debug level log
   */
  debug: (message, context) => log('debug', message, context),

  /**
   * Info level log
   */
  info: (message, context) => log('info', message, context),

  /**
   * Warning level log
   */
  warn: (message, context) => log('warn', message, context),

  /**
   * Error level log
   */
  error: (message, context) => log('error', message, context),
};
