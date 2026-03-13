# DUAL AI Webhook Responder

An AI-powered webhook automation server for the DUAL platform that uses Claude to intelligently process and respond to webhook events in real-time.

## Overview

The DUAL AI Webhook Responder is a production-ready Node.js server that receives webhook events from the DUAL platform and uses Claude AI to make intelligent decisions about how to respond. Rather than using static rules, each event is analyzed by an AI model that understands context and can detect patterns, anomalies, and make nuanced decisions.

## Architecture

```
Webhook Event (from DUAL)
         |
         v
    ┌─────────────────────────────┐
    │   HTTP POST /webhooks/ai    │  Immediate 200 ACK
    └──────────┬──────────────────┘
               |
               v (async processing)
    ┌─────────────────────────────┐
    │  AI Decision Engine         │  Analyzes event with Claude
    │  (Claude Sonnet)            │
    └──────────┬──────────────────┘
               |
               v
    ┌─────────────────────────────┐
    │  Decision Executor          │  Executes chosen action
    └──────────┬──────────────────┘
               |
    ┌──────────┼──────────────────┬────────────────┬─────────────┐
    v          v                  v                v             v
notify_owner update_property trigger_webhook log_only        escalate
(DUAL API)   (DUAL API)      (external)        (log)         (to admin)
```

## Quick Start

### Prerequisites

- Node.js 18.0.0 or higher
- npm or yarn
- DUAL API token
- Anthropic API key

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd dual-ai-webhooks

# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Edit .env with your credentials
nano .env
```

### Configuration

Edit `.env` with the following required values:

```env
DUAL_TOKEN=your_dual_api_token
ANTHROPIC_API_KEY=your_anthropic_api_key
ADMIN_WALLET=your_admin_wallet_address
PORT=3000
```

### Running the Server

**Development mode** (with auto-reload):
```bash
npm run dev
```

**Production mode**:
```bash
npm start
```

The server will start on the configured port (default: 3000) and display:
```
╔════════════════════════════════════════════════════════════════╗
║                 DUAL AI WEBHOOK RESPONDER                      ║
║                                                                ║
║  Server running on http://localhost:3000
║  Environment: development
║  Model: claude-sonnet-4-5-20250514
║                                                                ║
║  Health Check: GET /health                                    ║
║  Webhook Endpoint: POST /webhooks/ai                          ║
║  Admin Events: GET /admin/events                              ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
```

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Server port |
| `NODE_ENV` | development | Environment (development/production) |
| `DUAL_TOKEN` | - | DUAL API authentication token |
| `DUAL_API_BASE` | https://blockv-labs.io | DUAL API base URL |
| `ANTHROPIC_API_KEY` | - | Anthropic Claude API key |
| `ADMIN_WALLET` | - | Admin wallet for escalations |
| `MODEL` | claude-sonnet-4-5-20250514 | Claude model to use |
| `LOG_LEVEL` | info | Logging level (debug/info/warn/error) |
| `EVENT_STORE_MAX_SIZE` | 1000 | Maximum events to store in memory |
| `DECISION_TIMEOUT` | 30000 | AI decision timeout (ms) |
| `MAX_RETRIES` | 3 | Maximum action execution retries |
| `RETRY_DELAY_MS` | 1000 | Initial retry delay (exponential backoff) |

## How It Works

### Event Processing Flow

1. **Receive**: Webhook event arrives at `POST /webhooks/ai`
2. **Acknowledge**: Server responds immediately with 200 OK
3. **Analyze**: AI decision engine analyzes event using Claude
4. **Decide**: Claude returns decision with action and reasoning
5. **Execute**: Action executor carries out the decision
6. **Store**: Event and decision stored in event store
7. **Log**: Structured logs for monitoring and debugging

### AI Decision Making

The decision engine sends each webhook event to Claude along with a comprehensive system prompt that defines:

- **Available Actions**: 5 distinct response types
- **Escalation Thresholds**: When to escalate to admin
- **Pattern Detection**: Identifying anomalies and suspicious patterns
- **Decision Rules**: Guidelines for safe, effective decisions

Claude analyzes the event and returns a JSON decision containing:

```json
{
  "action": "notify_owner|update_property|trigger_webhook|log_only|escalate",
  "reason": "Clear explanation of the decision",
  "confidence": 0.0-1.0,
  "params": {
    "recipient": "optional",
    "title": "optional",
    "message": "optional",
    "properties": {},
    "webhookUrl": "optional",
    "severity": "info|warning|error|critical",
    "tags": []
  }
}
```

## Available Actions

### notify_owner

Send a notification to the object owner/wallet.

```json
{
  "action": "notify_owner",
  "params": {
    "recipient": "0x123...",
    "title": "Event Notification",
    "message": "Your object has been updated",
    "severity": "info"
  }
}
```

### update_property

Update properties on the DUAL object.

```json
{
  "action": "update_property",
  "params": {
    "properties": {
      "status": "updated",
      "last_action": "automated_response"
    }
  }
}
```

### trigger_webhook

Trigger another webhook to create chains of automation.

```json
{
  "action": "trigger_webhook",
  "params": {
    "webhookUrl": "https://example.com/webhook",
    "severity": "info"
  }
}
```

### log_only

Only log the event without taking any action. Useful for monitoring and analysis.

```json
{
  "action": "log_only",
  "params": {
    "severity": "info",
    "tags": ["monitoring"]
  }
}
```

### escalate

Escalate to admin for manual review. Used for critical issues or anomalies.

```json
{
  "action": "escalate",
  "params": {
    "severity": "critical",
    "message": "Manual review required"
  }
}
```

## API Endpoints

### Webhook Processing

**POST /webhooks/ai**

Process a webhook event through the AI decision engine.

```bash
curl -X POST http://localhost:3000/webhooks/ai \
  -H "Content-Type: application/json" \
  -d '{
    "type": "object.updated",
    "object_id": "obj_123",
    "timestamp": "2026-03-13T10:00:00Z",
    "priority": "normal",
    "metadata": {
      "owner": "0x123...",
      "value": 500
    }
  }'
```

Response (immediate):
```json
{
  "acknowledged": true,
  "requestId": "req_1234567890_abc123",
  "timestamp": "2026-03-13T10:00:00.000Z"
}
```

### Health Check

**GET /health**

Check server health and event store statistics.

```bash
curl http://localhost:3000/health
```

Response:
```json
{
  "status": "healthy",
  "timestamp": "2026-03-13T10:00:00.000Z",
  "uptime": 3600.5,
  "eventStore": {
    "totalEvents": 42,
    "actions": {
      "notify_owner": 15,
      "update_property": 12,
      "escalate": 5,
      "log_only": 10
    },
    "lastEventTime": "2026-03-13T10:00:00.000Z"
  }
}
```

### Admin API: Events

**GET /admin/events**

Retrieve recent webhook events and decisions.

Query parameters:
- `limit` - Maximum number of events (default: 100)
- `action` - Filter by action type
- `days` - Limit to events from last N days

```bash
# Get last 50 events
curl "http://localhost:3000/admin/events?limit=50"

# Get only escalations from last 7 days
curl "http://localhost:3000/admin/events?action=escalate&days=7"
```

**GET /admin/events/:eventId**

Get details of a specific event.

```bash
curl "http://localhost:3000/admin/events/evt_1234567890_abc123"
```

**GET /admin/stats**

Get event store statistics.

```bash
curl "http://localhost:3000/admin/stats"
```

Response:
```json
{
  "timestamp": "2026-03-13T10:00:00.000Z",
  "stats": {
    "totalEvents": 42,
    "actions": {
      "notify_owner": 15,
      "update_property": 12,
      "escalate": 5,
      "log_only": 10
    },
    "lastEventTime": "2026-03-13T10:00:00.000Z"
  }
}
```

## Webhook Registration Guide

Register the webhook responder with the DUAL platform to start receiving events.

### Using the DUAL CLI

```bash
dual webhook create \
  --url http://your-server.com/webhooks/ai \
  --events object.created,object.updated,object.deleted \
  --active true
```

### Using cURL

```bash
curl -X POST https://blockv-labs.io/api/webhooks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $DUAL_TOKEN" \
  -d '{
    "url": "http://your-server.com/webhooks/ai",
    "events": [
      "object.created",
      "object.updated",
      "object.deleted",
      "object.transferred",
      "object.burned"
    ],
    "active": true
  }'
```

### Using the DUAL API Client

```javascript
import { dualClient } from './src/dual-client.js';

const result = await dualClient.createWebhook(
  'http://your-server.com/webhooks/ai',
  ['object.created', 'object.updated', 'object.deleted'],
  { active: true }
);

console.log('Webhook registered:', result.id);
```

## Event Store & Admin API

The server maintains an in-memory event store of the last 1000 decisions. This allows you to:

- Review what decisions were made
- Audit AI reasoning
- Filter by action type or time range
- Monitor system behavior
- Debug issues

### Example: Monitor Escalations

```bash
# Get all escalations from the last 24 hours
curl "http://localhost:3000/admin/events?action=escalate&days=1"
```

### Example: Check Recent Decisions

```bash
# Get the last 20 decisions with details
curl "http://localhost:3000/admin/events?limit=20" | jq '.events[] | {id, timestamp, decision: .decision.action, reason: .decision.reason}'
```

## Decision Rules & Examples

### Example 1: Suspicious Transfer

**Event**: High-value object transferred to unknown address

```json
{
  "type": "object.transferred",
  "object_id": "obj_vip_001",
  "value": 5000,
  "to_address": "0xunknown...",
  "priority": "critical"
}
```

**AI Decision**:
```json
{
  "action": "escalate",
  "reason": "High-value object (5000 units) transferred to unknown address. Requires manual verification.",
  "confidence": 0.95,
  "params": {
    "severity": "critical",
    "message": "Suspicious transfer of valuable object"
  }
}
```

### Example 2: Routine Object Update

**Event**: Standard metadata update on regular object

```json
{
  "type": "object.updated",
  "object_id": "obj_regular_123",
  "timestamp": "2026-03-13T10:00:00Z",
  "priority": "normal",
  "metadata": {
    "owner": "0x123...",
    "field": "description",
    "new_value": "Updated description"
  }
}
```

**AI Decision**:
```json
{
  "action": "log_only",
  "reason": "Routine object update with normal priority. No action required.",
  "confidence": 0.99,
  "params": {
    "severity": "info",
    "tags": ["routine", "metadata_update"]
  }
}
```

### Example 3: Critical Alert Notification

**Event**: Security alert on object

```json
{
  "type": "object.security_alert",
  "object_id": "obj_456",
  "alert_type": "unauthorized_access_attempt",
  "priority": "urgent",
  "owner_wallet": "0xowner..."
}
```

**AI Decision**:
```json
{
  "action": "notify_owner",
  "reason": "Security alert requires immediate owner notification",
  "confidence": 0.99,
  "params": {
    "recipient": "0xowner...",
    "title": "SECURITY ALERT: Unauthorized Access Attempt",
    "message": "An unauthorized access attempt was detected on your object obj_456. Please review your security settings immediately.",
    "severity": "error"
  }
}
```

## Production Deployment

### Using PM2

Install PM2:
```bash
npm install -g pm2
```

Create `ecosystem.config.js`:
```javascript
module.exports = {
  apps: [
    {
      name: 'dual-ai-webhooks',
      script: './src/index.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      error_file: './logs/err.log',
      out_file: './logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      watch: false,
      max_memory_restart: '1G',
    },
  ],
};
```

Start the application:
```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### Using Docker

Create `Dockerfile`:
```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY src ./src
COPY .env ./

EXPOSE 3000

CMD ["node", "src/index.js"]
```

Build and run:
```bash
docker build -t dual-ai-webhooks .
docker run -d \
  --name dual-webhooks \
  -p 3000:3000 \
  --env-file .env \
  dual-ai-webhooks
```

### Environment Variables for Production

```env
NODE_ENV=production
PORT=3000
LOG_LEVEL=warn
EVENT_STORE_MAX_SIZE=5000
DECISION_TIMEOUT=25000
MAX_RETRIES=5
```

## Monitoring & Debugging

### View Logs

```bash
# Using JSON logs (piped to jq for pretty printing)
npm start 2>&1 | jq '.'

# Filter by level
npm start 2>&1 | jq 'select(.level=="ERROR")'

# Filter by component
npm start 2>&1 | jq 'select(.message | contains("webhook"))'
```

### Check Health

```bash
# Simple health check
curl http://localhost:3000/ready

# Detailed health
curl http://localhost:3000/health | jq '.'
```

### Monitor Recent Decisions

```bash
# Get last 10 decisions
curl "http://localhost:3000/admin/events?limit=10" | jq '.'

# Get escalations only
curl "http://localhost:3000/admin/events?action=escalate" | jq '.'

# Get statistics
curl "http://localhost:3000/admin/stats" | jq '.'
```

### Test with Sample Event

```bash
curl -X POST http://localhost:3000/webhooks/ai \
  -H "Content-Type: application/json" \
  -d '{
    "type": "object.test",
    "object_id": "test_001",
    "timestamp": "'$(date -u +'%Y-%m-%dT%H:%M:%SZ')'",
    "priority": "normal",
    "metadata": {
      "test": true,
      "source": "curl_test"
    }
  }'
```

## Troubleshooting

### API Authentication Failed

- Verify `DUAL_TOKEN` is valid
- Check DUAL API is accessible at `DUAL_API_BASE`
- Verify token has required permissions

### Anthropic API Errors

- Verify `ANTHROPIC_API_KEY` is valid
- Check API key is from correct account/org
- Verify rate limits aren't exceeded

### Decision Engine Timeout

- Increase `DECISION_TIMEOUT` env var
- Check Claude API latency
- Review complex event data that might slow analysis

### Action Execution Failures

- Check DUAL API token and permissions
- Verify object IDs exist
- Check recipient addresses are valid
- Review logs for specific error messages

## Resources

- [DUAL Platform Documentation](https://docs.blockv-labs.io)
- [DUAL API Reference](https://api.blockv-labs.io)
- [Claude API Documentation](https://docs.anthropic.com)
- [Webhook Best Practices](https://docs.blockv-labs.io/webhooks)

## License

MIT License - Copyright 2026 DUAL Network

## Support

For issues and questions:
- GitHub Issues: [Create an issue](https://github.com/dual-network/dual-ai-webhooks/issues)
- Documentation: [Read the docs](https://docs.blockv-labs.io)
- Community: [Join Discord](https://discord.gg/dual)
