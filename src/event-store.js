/**
 * In-memory event store for tracking recent decisions
 */

import { logger } from './logger.js';
import { config } from './config.js';

class EventStore {
  /**
   * Initialize event store
   */
  constructor() {
    this.events = [];
    this.maxSize = config.eventStoreMaxSize;
  }

  /**
   * Add event to store
   * @param {Object} event - Event object with decision info
   */
  add(event) {
    const storedEvent = {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      ...event,
    };

    this.events.unshift(storedEvent);

    // Trim to max size
    if (this.events.length > this.maxSize) {
      this.events = this.events.slice(0, this.maxSize);
    }

    logger.debug('Event stored', {
      eventId: storedEvent.id,
      action: event.action,
      eventCount: this.events.length,
    });

    return storedEvent.id;
  }

  /**
   * Get all events or filter by criteria
   * @param {Object} filters - Filter options
   * @param {string} filters.action - Filter by action type
   * @param {number} filters.limitDays - Limit to events from last N days
   * @param {number} filters.limit - Maximum number of events to return
   * @returns {Array} Array of events
   */
  getEvents(filters = {}) {
    let result = [...this.events];

    // Filter by action
    if (filters.action) {
      result = result.filter(e => e.action === filters.action);
    }

    // Filter by time range
    if (filters.limitDays) {
      const cutoff = Date.now() - filters.limitDays * 24 * 60 * 60 * 1000;
      result = result.filter(e => new Date(e.timestamp).getTime() >= cutoff);
    }

    // Apply limit
    const limit = filters.limit || 100;
    return result.slice(0, limit);
  }

  /**
   * Get event by ID
   * @param {string} id - Event ID
   * @returns {Object|null} Event or null if not found
   */
  getEventById(id) {
    return this.events.find(e => e.id === id) || null;
  }

  /**
   * Get summary statistics
   * @returns {Object} Statistics object
   */
  getStats() {
    const stats = {
      totalEvents: this.events.length,
      actions: {},
      lastEventTime: this.events[0]?.timestamp || null,
    };

    this.events.forEach(event => {
      stats.actions[event.action] = (stats.actions[event.action] || 0) + 1;
    });

    return stats;
  }

  /**
   * Clear all events
   */
  clear() {
    const count = this.events.length;
    this.events = [];
    logger.info('Event store cleared', { eventsCleared: count });
  }

  /**
   * Generate unique event ID
   * @private
   * @returns {string} Unique ID
   */
  generateId() {
    return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const eventStore = new EventStore();
