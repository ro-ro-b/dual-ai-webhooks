/**
 * AI decision engine using Claude to analyze webhook events
 */

import Anthropic from '@anthropic-ai/sdk';
import { logger } from './logger.js';
import { config } from './config.js';

class DecisionEngine {
  /**
   * Initialize decision engine with Claude client
   */
  constructor() {
    this.client = new Anthropic({
      apiKey: config.anthropicApiKey,
    });

    this.model = config.model;

    // System prompt that defines decision logic
    this.systemPrompt = `You are an AI decision engine for the DUAL platform webhook automation system. Your role is to analyze webhook events and make intelligent decisions about how to respond.

AVAILABLE ACTIONS:
1. notify_owner - Send a notification to the object owner/wallet
2. update_property - Update a property on the object
3. trigger_webhook - Trigger another webhook
4. log_only - Only log the event, take no action
5. escalate - Escalate to admin for review

DECISION RULES:

Escalation Thresholds:
- Escalate if event priority is "critical" or "urgent"
- Escalate if the same action repeats more than 5 times in 1 hour
- Escalate if object value is very high (>1000 units)
- Escalate if unusual patterns detected

Pattern Detection:
- Look for anomalies in event data
- Detect potential fraud or abuse
- Identify suspicious timing or frequency patterns
- Flag unusual metadata or parameters

Guidelines:
- Always provide clear reasoning for your decision
- Include specific object IDs and relevant metrics in your response
- Consider the impact and risk level of each action
- Prefer safe, reversible actions when uncertain
- Only escalate when truly necessary

RESPONSE FORMAT:
You must respond with valid JSON matching this structure:
{
  "action": "notify_owner|update_property|trigger_webhook|log_only|escalate",
  "reason": "Clear explanation of why this action was chosen",
  "confidence": 0.0-1.0,
  "params": {
    "recipient": "optional recipient for notifications",
    "title": "optional title for notifications",
    "message": "optional message content",
    "properties": {"key": "value"},
    "webhookUrl": "url for trigger_webhook",
    "severity": "info|warning|error|critical",
    "tags": ["tag1", "tag2"]
  }
}

Always respond with valid JSON only, no additional text.`;
  }

  /**
   * Make decision about webhook event using Claude
   * @param {Object} event - Webhook event data
   * @returns {Promise<Object>} Decision with action, reason, and params
   */
  async makeDecision(event) {
    const eventSummary = this.summarizeEvent(event);

    const userPrompt = `Analyze this webhook event and decide what action to take:

${eventSummary}

Based on the DUAL platform rules and patterns, respond with a JSON decision object.`;

    try {
      logger.debug('Requesting AI decision', {
        eventType: event.type,
        objectId: event.object_id,
      });

      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 1024,
        system: this.systemPrompt,
        messages: [
          {
            role: 'user',
            content: userPrompt,
          },
        ],
      });

      const responseText = response.content[0].text;
      const decision = JSON.parse(responseText);

      // Validate decision structure
      this.validateDecision(decision);

      logger.info('AI decision made', {
        action: decision.action,
        confidence: decision.confidence,
        reason: decision.reason.substring(0, 100),
      });

      return decision;
    } catch (error) {
      if (error instanceof SyntaxError) {
        logger.error('AI response was not valid JSON', {
          error: error.message,
        });
        // Return safe default
        return {
          action: 'escalate',
          reason: 'AI decision engine error - escalating to admin',
          confidence: 0.0,
          params: {
            severity: 'error',
            message: error.message,
          },
        };
      }

      logger.error('AI decision failed', {
        error: error.message,
        eventType: event.type,
      });

      // Return safe default
      return {
        action: 'escalate',
        reason: `Error in decision engine: ${error.message}`,
        confidence: 0.0,
        params: {
          severity: 'error',
        },
      };
    }
  }

  /**
   * Summarize event for AI analysis
   * @private
   * @param {Object} event - Webhook event
   * @returns {string} Event summary
   */
  summarizeEvent(event) {
    const parts = [
      `Event Type: ${event.type}`,
      `Object ID: ${event.object_id}`,
      `Timestamp: ${event.timestamp}`,
      `Source: ${event.source || 'unknown'}`,
    ];

    if (event.priority) {
      parts.push(`Priority: ${event.priority}`);
    }

    if (event.value) {
      parts.push(`Value: ${event.value}`);
    }

    if (event.metadata) {
      parts.push(`Metadata: ${JSON.stringify(event.metadata, null, 2)}`);
    }

    if (event.data) {
      parts.push(`Data: ${JSON.stringify(event.data, null, 2)}`);
    }

    return parts.join('\n');
  }

  /**
   * Validate decision structure
   * @private
   * @param {Object} decision - Decision object to validate
   * @throws {Error} If decision is invalid
   */
  validateDecision(decision) {
    const validActions = [
      'notify_owner',
      'update_property',
      'trigger_webhook',
      'log_only',
      'escalate',
    ];

    if (!decision.action || !validActions.includes(decision.action)) {
      throw new Error(
        `Invalid action: ${decision.action}. Must be one of: ${validActions.join(', ')}`
      );
    }

    if (!decision.reason || typeof decision.reason !== 'string') {
      throw new Error('Decision must include a reason string');
    }

    if (typeof decision.confidence !== 'number' || decision.confidence < 0 || decision.confidence > 1) {
      throw new Error('Confidence must be a number between 0 and 1');
    }

    if (!decision.params || typeof decision.params !== 'object') {
      throw new Error('Decision must include params object');
    }
  }
}

export const decisionEngine = new DecisionEngine();
