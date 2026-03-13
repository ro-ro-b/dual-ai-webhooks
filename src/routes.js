/**
 * Express routes for webhook endpoint and admin API
 */

import express from 'express';
import { logger } from './logger.js';
import { decisionEngine } from './decision-engine.js';
import { executeAction } from './executors.js';
import { eventStore } from './event-store.js';

const router = express.Router();

/**
 * Health check endpoint
 * GET /health
 */
router.get('/health', (req, res) => {
  const stats = eventStore.getStats();

  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    eventStore: stats,
  });
});

/**
 * AI webhook processing endpoint
 * POST /webhooks/ai
 *
 * Accepts webhook events and processes them through the AI decision engine.
 * Responds immediately with 200 ACK and processes asynchronously.
 */
router.post('/webhooks/ai', async (req, res) => {
  const event = req.body;
  const requestId = req.headers['x-request-id'] || generateRequestId();

  // ACK immediately
  res.status(200).json({
    acknowledged: true,
    requestId,
    timestamp: new Date().toISOString(),
  });

  // Process async
  processWebhookEvent(event, requestId).catch(error => {
    logger.error('Webhook processing error (async)', {
      requestId,
      error: error.message,
    });
  });
});

/**
 * Process webhook event asynchronously
 * @private
 * @param {Object} event - Webhook event
 * @param {string} requestId - Request ID for tracking
 */
async function processWebhookEvent(event, requestId) {
  const startTime = Date.now();

  try {
    // Validate event
    if (!event.type || !event.object_id) {
      throw new Error('Event must include type and object_id');
    }

    logger.info('Processing webhook event', {
      requestId,
      eventType: event.type,
      objectId: event.object_id,
    });

    // Get AI decision
    const decision = await decisionEngine.makeDecision(event);

    // Store event
    const eventId = eventStore.add({
      requestId,
      event,
      decision,
      processingTimeMs: Date.now() - startTime,
    });

    logger.info('Decision stored', {
      requestId,
      eventId,
      action: decision.action,
    });

    // Execute action
    if (decision.action !== 'log_only') {
      try {
        const executionResult = await executeAction(
          decision.action,
          event,
          decision.params
        );

        logger.info('Action executed', {
          requestId,
          eventId,
          action: decision.action,
          executionTime: Date.now() - startTime,
        });

        // Update event with execution result
        const storedEvent = eventStore.getEventById(eventId);
        if (storedEvent) {
          storedEvent.executionResult = executionResult;
        }
      } catch (executionError) {
        logger.error('Action execution failed', {
          requestId,
          eventId,
          action: decision.action,
          error: executionError.message,
        });
      }
    }

    logger.info('Webhook processing completed', {
      requestId,
      totalTime: Date.now() - startTime,
      action: decision.action,
    });
  } catch (error) {
    logger.error('Webhook processing failed', {
      requestId,
      error: error.message,
      duration: Date.now() - startTime,
    });
  }
}

/**
 * Admin API: Get recent decisions
 * GET /admin/events
 *
 * Query parameters:
 * - action: Filter by action type
 * - limit: Maximum number of events (default: 100)
 * - days: Limit to events from last N days
 */
router.get('/admin/events', (req, res) => {
  try {
    const filters = {
      action: req.query.action,
      limitDays: req.query.days ? parseInt(req.query.days, 10) : undefined,
      limit: req.query.limit ? parseInt(req.query.limit, 10) : 100,
    };

    // Remove undefined values
    Object.keys(filters).forEach(key => {
      if (filters[key] === undefined) {
        delete filters[key];
      }
    });

    const events = eventStore.getEvents(filters);

    res.json({
      count: events.length,
      filters,
      events,
      stats: eventStore.getStats(),
    });
  } catch (error) {
    logger.error('Admin events request failed', {
      error: error.message,
    });
    res.status(400).json({
      error: error.message,
    });
  }
});

/**
 * Admin API: Get single event
 * GET /admin/events/:eventId
 */
router.get('/admin/events/:eventId', (req, res) => {
  try {
    const event = eventStore.getEventById(req.params.eventId);

    if (!event) {
      return res.status(404).json({
        error: 'Event not found',
      });
    }

    res.json(event);
  } catch (error) {
    logger.error('Admin event details request failed', {
      error: error.message,
    });
    res.status(400).json({
      error: error.message,
    });
  }
});

/**
 * Admin API: Get statistics
 * GET /admin/stats
 */
router.get('/admin/stats', (req, res) => {
  try {
    res.json({
      timestamp: new Date().toISOString(),
      stats: eventStore.getStats(),
    });
  } catch (error) {
    logger.error('Admin stats request failed', {
      error: error.message,
    });
    res.status(400).json({
      error: error.message,
    });
  }
});

/**
 * Health check with minimal response
 * GET /ready
 */
router.get('/ready', (req, res) => {
  res.sendStatus(200);
});

/**
 * Generate unique request ID
 * @private
 * @returns {string} Request ID
 */
function generateRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export default router;
