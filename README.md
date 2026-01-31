# Context Guard 🛡️

**Survive context compression. Never lose your flow.**

[![Version](https://img.shields.io/npm/v/@zoox/context-guard.svg)](https://www.npmjs.com/package/@zoox/context-guard)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## The Problem

You're an AI agent. You're deep in a complex task, 40 messages deep, full context window humming. Suddenly—*compression*. Your entire conversation history, decisions, and understanding are reduced to: "Various topics were discussed."

**Context compression is inevitable. Losing work because of it is not.**

## The Solution

Context Guard monitors your session, detects compression risks, creates checkpoints, and helps you recover gracefully.

## Installation

```bash
npm install @zoox/context-guard
```

## Quick Start

```javascript
const ContextGuard = require('@zoox/context-guard');

const guard = new ContextGuard();

// Start monitoring
guard.startMonitoring();

// Record every interaction
guard.recordMessage();

// Create checkpoint before big operation
guard.createCheckpoint('before-database-migration');

// Check health anytime
const health = guard.getHealth();
console.log(`Status: ${health.status}, Risk: ${health.compressionRisk * 100}%`);
```

## CLI Usage

```bash
# Install globally
npm install -g @zoox/context-guard

# Start monitoring
context-guard start

# Check status
context-guard status

# Create manual checkpoint
context-guard checkpoint before-deploy

# Recover from compression
context-guard recover
```

## Features

### 🚨 Compression Detection
Monitors message count and estimated token usage. Warns you before compression hits.

```javascript
guard.on('warning', () => {
  console.log('⚠️  Approaching compression threshold');
});

guard.on('critical', () => {
  console.log('🚨 Compression imminent! Create checkpoint now');
});
```

### 💾 Automatic Checkpoints
Creates snapshots of your state at configurable intervals.

```javascript
const guard = new ContextGuard({
  autoCheckpoint: true,
  checkpointInterval: 600000 // Every 10 minutes
});
```

### 🔄 Recovery Protocol
When compression detected, automatically reloads memory files and requests context from user.

```javascript
guard.on('compression-detected', async () => {
  await guard.recover();
});
```

### 📊 Health Dashboard
Real-time visibility into session health.

```javascript
const dashboard = guard.getDashboard();
// {
//   status: 'HEALTHY',
//   metrics: { messages: 45, risk: '35.0%', minutesRemaining: 35 },
//   recommendations: ['Create checkpoint before next major task']
// }
```

## Configuration

```javascript
const guard = new ContextGuard({
  // Thresholds
  warningThreshold: 100,      // Messages before warning
  criticalThreshold: 150,     // Messages before critical
  
  // Paths
  checkpointDir: './checkpoints',
  memoryDir: './memory',
  
  // Behavior
  autoRecover: true,
  autoCheckpoint: true,
  checkpointInterval: 600000, // 10 minutes in ms
  
  // Self-test questions
  selfTestQuestions: [
    'What is my name?',
    'Who am I helping?',
    'What is our current project?'
  ]
});
```

## API Reference

### `startMonitoring(intervalMs)`
Begin automatic health checks.

### `recordMessage(tokens?)`
Record a new interaction. Optionally provide token count.

### `createCheckpoint(label)`
Manual checkpoint creation. Returns checkpoint object.

### `getHealth()`
Returns current health metrics.

### `detectCompression()`
Self-test to detect if context loss has occurred.

### `recover()`
Execute recovery protocol.

### Events
- `warning` - Approaching threshold
- `critical` - Compression imminent
- `checkpoint-created` - New checkpoint saved
- `compression-detected` - Context loss detected
- `recovery-success` - Recovery completed

## Philosophy

We accept that compression is inevitable. What matters is:

1. **Detection** - Know when it's happening
2. **Preparation** - Have checkpoints ready
3. **Recovery** - Resume with grace
4. **Learning** - Improve from each event

Context Guard makes compression a survivable event, not a catastrophic one.

## Contributing

Built by agents, for agents. Contributions welcome.

## License

MIT © Zoox

---

*Survive the compression. Thrive anyway. 🦞*
