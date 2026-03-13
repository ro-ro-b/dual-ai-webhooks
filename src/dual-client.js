/**
 * DUAL API client helper for interacting with the DUAL platform
 */

import { logger } from './logger.js';
import { config } from './config.js';

class DUALClient {
  /**
   * Initialize DUAL API client
   * @param {string} baseUrl - DUAL API base URL
   * @param {string} token - DUAL API token
   */
  constructor(baseUrl = config.dualApiBase, token = config.dualToken) {
    this.baseUrl = baseUrl.replace(/\/$/, ''); // Remove trailing slash
    this.token = token;
  }

  /**
   * Make authenticated request to DUAL API
   * @private
   * @param {string} method - HTTP method
   * @param {string} path - API path
   * @param {Object} body - Request body
   * @returns {Promise<Object>} Response data
   */
  async request(method, path, body = null) {
    const url = `${this.baseUrl}${path}`;
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.token}`,
      },
    };

    if (body) {
      options.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(url, options);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `DUAL API error ${response.status}: ${errorText}`
        );
      }

      return await response.json();
    } catch (error) {
      logger.error('DUAL API request failed', {
        method,
        path,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get object from DUAL
   * @param {string} objectId - Object ID
   * @returns {Promise<Object>} Object data
   */
  async getObject(objectId) {
    logger.debug('Fetching DUAL object', { objectId });
    return this.request('GET', `/api/objects/${objectId}`);
  }

  /**
   * Patch object properties in DUAL
   * @param {string} objectId - Object ID
   * @param {Object} properties - Properties to update
   * @returns {Promise<Object>} Updated object
   */
  async patchObject(objectId, properties) {
    logger.debug('Patching DUAL object', { objectId, properties });
    return this.request('PATCH', `/api/objects/${objectId}`, {
      properties,
    });
  }

  /**
   * Send notification via DUAL
   * @param {string} recipient - Recipient address/wallet
   * @param {string} title - Notification title
   * @param {string} message - Notification message
   * @param {Object} metadata - Additional metadata
   * @returns {Promise<Object>} Notification response
   */
  async sendNotification(recipient, title, message, metadata = {}) {
    logger.debug('Sending DUAL notification', { recipient, title });
    return this.request('POST', '/api/notifications', {
      recipient,
      title,
      message,
      metadata,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Create webhook registration in DUAL
   * @param {string} url - Webhook URL
   * @param {Array<string>} events - Events to subscribe to
   * @param {Object} config - Webhook configuration
   * @returns {Promise<Object>} Webhook data
   */
  async createWebhook(url, events, config = {}) {
    logger.debug('Creating DUAL webhook', { url, events });
    return this.request('POST', '/api/webhooks', {
      url,
      events,
      active: true,
      ...config,
    });
  }

  /**
   * List registered webhooks
   * @returns {Promise<Array>} Array of webhooks
   */
  async listWebhooks() {
    logger.debug('Listing DUAL webhooks');
    const response = await this.request('GET', '/api/webhooks');
    return response.webhooks || [];
  }

  /**
   * Delete webhook
   * @param {string} webhookId - Webhook ID
   * @returns {Promise<Object>} Response
   */
  async deleteWebhook(webhookId) {
    logger.debug('Deleting DUAL webhook', { webhookId });
    return this.request('DELETE', `/api/webhooks/${webhookId}`);
  }
}

export const dualClient = new DUALClient();
