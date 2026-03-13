/**
 * DUAL AI Webhook Responder - Main server entry point
 * Express server for webhook processing with AI decision engine
 */

import express from 'express';
import { config, validateConfig } from './config.js';
import { logger } from './logger.js';
import routes from './routes.js';

/**
 * Initialize Express application
 */
function createApp() {
  const app = express();

  // Middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // Request logging middleware
  app.use((req, res, next) => {
    const startTime = Date.now();

    res.on('finish', () => {
      logger.debug('HTTP request completed', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        duration: Date.now() - startTime,
      });
    });

    next();
  });

  // API routes
  app.use('/', routes);

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      error: 'Not found',
      path: req.path,
    });
  });

  // Error handler
  app.use((err, req, res, next) => {
    logger.error('Unhandled error', {
      error: err.message,
      stack: err.stack,
      path: req.path,
    });

    res.status(500).json({
      error: 'Internal server error',
      message: config.nodeEnv === 'development' ? err.message : undefined,
    });
  });

  return app;
}

/**
 * Start server
 */
async function start() {
  try {
    // Validate configuration
    validateConfig();

    logger.info('Configuration valid, starting server', {
      nodeEnv: config.nodeEnv,
      port: config.port,
      model: config.model,
    });

    const app = createApp();

    const server = app.listen(config.port, () => {
      logger.info('Server started', {
        port: config.port,
        url: `http://localhost:${config.port}`,
        version: '1.0.0',
      });

      // Print startup info
      console.log(`
╔════════════════════════════════════════════════════════════════╗
║                 DUAL AI WEBHOOK RESPONDER                      ║
║                                                                ║
║  Server running on http://localhost:${config.port}
║  Environment: ${config.nodeEnv}
║  Model: ${config.model}
║                                                                ║
║  Health Check: GET /health                                    ║
║  Webhook Endpoint: POST /webhooks/ai                          ║
║  Admin Events: GET /admin/events                              ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
      `);
    });

    // Graceful shutdown
    const gracefulShutdown = () => {
      logger.info('Graceful shutdown initiated');

      server.close(() => {
        logger.info('Server closed');
        process.exit(0);
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        logger.error('Forced shutdown due to timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled rejection', {
        reason,
        promise,
      });
    });
  } catch (error) {
    logger.error('Server startup failed', {
      error: error.message,
      stack: error.stack,
    });
    process.exit(1);
  }
}

start();
