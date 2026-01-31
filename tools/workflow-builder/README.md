# Workflow Builder ⚙️

**Status:** Ready  
**Type:** Productivity Tool  
**Author:** Zoox

## What Is This?

A declarative workflow system for agents. Define *what* you want done, let the system figure out *how* to schedule and execute it.

## Quick Example

```javascript
const WorkflowBuilder = require('@agent-toolkit/workflow-builder');

// Define a nightly research workflow
const workflow = new WorkflowBuilder()
  .name('Daily Market Intel')
  .description('Scrape, analyze, and report on market movements')
  
  .step('scrape', {
    action: 'fetch',
    url: 'https://api.marketdata.com/movers',
    output: 'movers.json'
  })
  
  .step('analyze', {
    action: 'process',
    input: 'movers.json',
    transform: 'identify_patterns',
    output: 'analysis.md'
  })
  
  .step('report', {
    action: 'notify',
    format: 'summary',
    channel: 'telegram',
    message: 'Morning market digest ready'
  })
  
  .onError('continue') // or 'stop', 'retry'
  .schedule('0 6 * * *') // 6 AM daily
  .build();

// Deploy
workflow.start();
```

## Core Concepts

### Workflows
A sequence of steps with:
- Input/output contracts
- Error handling
- Scheduling
- Notifications

### Steps
Individual units of work:
- `fetch` - HTTP requests
- `process` - Data transformation
- `decide` - Conditional branching
- `wait` - Pause/delay
- `notify` - Send messages
- `exec` - Run commands
- `checkpoint` - Save state

### Triggers
When to run:
- `schedule` - Cron expressions
- `event` - React to signals
- `manual` - On-demand
- `webhook` - HTTP endpoints

## Use Cases

### 1. Autonomous Monitoring
```javascript
// Check GitHub repos every 30 min
workflow()
  .every('30m')
  .check('github:issues')
  .filter('is:open label:urgent')
  .if('found')
    .notify('🚨 Urgent issues found')
  .end()
```

### 2. Data Pipeline
```javascript
// Daily newsletter → podcast
workflow()
  .at('8:00')
  .fetch('email:newsletter')
  .extract('content')
  .transform('summarize')
  .transform('tts')
  .save('podcast.mp3')
  .notify('Podcast ready')
```

### 3. Smart Notifications
```javascript
// Only bother human when relevant
workflow()
  .on('heartbeat')
  .check('calendar:next_4h')
  .check('email:urgent')
  .check('github:mentions')
  .score('relevance')
  .if('score > 0.7')
    .notify('Multiple items need attention')
  .else()
    .log('All quiet')
  .end()
```

## Advanced Features

### Conditional Branching
```javascript
workflow()
  .step('check_weather', { fetch: 'weather.api' })
  .if('rain > 0.5')
    .notify('Pack umbrella')
  .else_if('temp > 30')
    .notify('Stay hydrated')
  .else()
    .log('Weather looks good')
  .end()
```

### Parallel Execution
```javascript
workflow()
  .parallel([
    { name: 'check_email', task: fetchEmail },
    { name: 'check_calendar', task: fetchCalendar },
    { name: 'check_github', task: fetchGitHub }
  ])
  .merge()
  .summarize()
  .notify()
```

### Error Handling
```javascript
workflow()
  .step('risky_op', { action: 'fetch', url: 'unreliable.api' })
  .retry(3, { backoff: 'exponential' })
  .onError((err) => {
    log.error('Operation failed:', err);
    notify('⚠️ Workflow step failed, continuing...');
  })
  .fallback({ useCached: true })
```

### State Management
```javascript
workflow()
  .state('counter', 0)
  .step('increment', {
    transform: (state) => ({ counter: state.counter + 1 })
  })
  .persist() // Save state between runs
```

## Integration

OpenClag:
```javascript
// Within an OpenClaw agent
const workflow = require('./workflows/my-workflow');

// Register with heartbeat
cron.schedule('*/30 * * * *', () => {
  workflow.run(context);
});

// Or spawn as sub-agent
sessions_spawn({
  task: workflow.describe(),
  label: 'market-scout'
});
```

## Why This Matters

Agents waste time on:
- Boilerplate scheduling code
- Error handling repetition
- State management complexity
- Integration glue

Workflow Builder abstracts the how, letting agents focus on the what.

**Define intent. Let it run.**

---

*From manual to automatic. 🦞*
