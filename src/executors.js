/**
 * Action executor implementations for each decision action type
 */

import { logger } from './logger.js';
import { dualClient } from './dual-client.js';
import { config } from './config.js';

/**
 * Sleep utility for retries
 * @private
 * @param {number} ms - Milliseconds to sleep
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry logic helper
 * @private
 * @param {Function} fn - Async function to retry
 * @param {number} maxRetries - Maximum retry attempts
 * @returns {Promise<*>} Function result
 */
async function withRetry(fn, maxRetries = config.maxRetries) {
  let lastError;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      logger.warn('Operation failed, retrying', {
        attempt: attempt + 1,
        maxRetries,
        error: error.message,
      });

      if (attempt < maxRetries - 1) {
        await sleep(config.retryDelayMs * (attempt + 1)); // Exponential backoff
      }
    }
  }

  throw lastError;
}

/**
 * Notify object owner
 * @param {Object} event - Webhook event
 * @param {Object} params - Execution parameters
 * @returns {Promise<Object>} Execution result
 */
export async function notifyOwner(event, params) {
  const { recipient, title, message, severity = 'info' } = params;

  if (!recipient) {
    throw new Error('notify_owner requires recipient in params');
  }

  try {
    logger.info('Executing notify_owner action', {
      objectId: event.object_id,
      recipient,
    });

    const result = await withRetry(async () => {
      return await dualClient.sendNotification(
        recipient,
        title || `Event: ${event.type}`,
        message || `Event occurred on object ${event.object_id}`,
        {
          eventType: event.type,
          objectId: event.object_id,
          severity,
          timestamp: new Date().toISOString(),
        }
      );
    });

    logger.info('notify_owner succeeded', {
      objectId: event.object_id,
      notificationId: result.id,
    });

    return {
      success: true,
      action: 'notify_owner',
      result,
    };
  } catch (error) {
    logger.error('notify_owner failed', {
      objectId: event.object_id,
      error: error.message,
    });
    throw error;
  }
}

/**
 * Update object property
 * @param {Object} event - Webhook event
 * @param {Object} params - Execution parameters
 * @returns {Promise<Object>} Execution result
 */
export async function updateProperty(event, params) {
  const { properties } = params;

  if (!properties || typeof properties !== 'object') {
    throw new Error('update_property requires properties object in params');
  }

  try {
    logger.info('Executing update_property action', {
      objectId: event.object_id,
      properties,
    });

    const result = await withRetry(async () => {
      return await dualClient.patchObject(event.object_id, properties);
    });

    logger.info('update_property succeeded', {
      objectId: event.object_id,
      propertiesUpdated: Object.keys(properties).length,
    });

    return {
      success: true,
      action: 'update_property',
      result,
    };
  } catch (error) {
    logger.error('update_property failed', {
      objectId: event.object_id,
      error: error.message,
    });
    throw error;
  }
}

/**
 * Trigger another webhook
 * @param {Object} event - Webhook event
 * @param {Object} params - Execution parameters
 * @returns {Promise<Object>} Execution result
 */
export async function triggerWebhook(event, params) {
  const { webhookUrl } = params;

  if (!webhookUrl) {
    throw new Error('trigger_webhook requires webhookUrl in params');
  }

  try {
    logger.info('Executing trigger_webhook action', {
      sourceObjectId: event.object_id,
      webhookUrl,
    });

    const payload = {
      triggered_by: 'ai_decision_engine',
      source_event_type: event.type,
      source_object_id: event.object_id,
      timestamp: new Date().toISOString(),
      metadata: event.metadata || {},
    };

    const result = await withRetry(async () => {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(
          `Webhook returned ${response.status}: ${await response.text()}`
        );
      }

      return await response.json();
    });

    logger.info('trigger_webhook succeeded', {
      sourceObjectId: event.object_id,
      webhookUrl,
    });

    return {
      success: true,
      action: 'trigger_webhook',
      result,
    };
  } catch (error) {
    logger.error('trigger_webhook failed', {
      objectId: event.object_id,
      webhookUrl,
      error: error.message,
    });
    throw error;
  }
}

/**
 * Log only (no action)
 * @param {Object} event - Webhook event
 * @param {Object} params - Execution parameters
 * @returns {Promise<Object>} Execution result
 */
export async function logOnly(event, params) {
  const { severity = 'info', tags = [] } = params;

  try {
    logger.info('Executing log_only action', {
      objectId: event.object_id,
      severity,
      tags,
    });

    const logEntry = {
      action: 'log_only',
      event: {
        type: event.type,
        objectId: event.object_id,
        timestamp: event.timestamp,
      },
      severity,
      tags,
      decision_timestamp: new Date().toISOString(),
    };

    logger.info('Event logged', logEntry);

    return {
      success: true,
      action: 'log_only',
      result: logEntry,
    };
  } catch (error) {
    logger.error('log_only failed', {
      error: error.message,
    });
    throw error;
  }
}

/**
 * Escalate to admin
 * @param {Object} event - Webhook event
 * @param {Object} params - Execution parameters
 * @returns {Promise<Object>} Execution result
 */
export async function escalate(event, params) {
  const { severity = 'warning', message } = params;

  try {
    logger.warn('Executing escalate action', {
      objectId: event.object_id,
      severity,
    });

    const escalationMessage = message || `Event ${event.type} on object ${event.object_id} requires review`;

    const result = await withRetry(async () => {
      return await dualClient.sendNotification(
        config.adminWallet,
        `ESCALATION: ${event.type}`,
        escalationMessage,
        {
          isEscalation: true,
          eventType: event.type,
          objectId: event.object_id,
          severity,
          originalEvent: event,
          timestamp: new Date().toISOString(),
        }
      );
    });

    logger.warn('escalate succeeded', {
      objectId: event.object_id,
      escalationId: result.id,
    });

    return {
      success: true,
      action: 'escalate',
      result,
    };
  } catch (error) {
    logger.error('escalate failed', {
      objectId: event.object_id,
      error: error.message,
    });
    throw error;
  }
}

/**
 * Execute action based on decision
 * @param {string} action - Action type
 * @param {Object} event - Webhook event
 * @param {Object} params - Action parameters
 * @returns {Promise<Object>} Execution result
 */
export async function executeAction(action, event, params) {
  logger.debug('Executing action', {
    action,
    objectId: event.object_id,
  });

  try {
    let result;

    switch (action) {
      case 'notify_owner':
        result = await notifyOwner(event, params);
        break;
      case 'update_property':
        result = await updateProperty(event, params);
        break;
      case 'trigger_webhook':
        result = await triggerWebhook(event, params);
        break;
      case 'log_only':
        result = await logOnly(event, params);
        break;
      case 'escalate':
        result = await escalate(event, params);
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return result;
  } catch (error) {
    logger.error('Action execution failed', {
      action,
      objectId: event.object_id,
      error: error.message,
    });
    throw error;
  }
}
