// Workflow Builder - Declarative Agent Workflow System
// Build workflows by declaring intent, not writing boilerplate

const { EventEmitter } = require('events');
const fs = require('fs');
const path = require('path');

class Workflow extends EventEmitter {
  constructor(name) {
    super();
    this.name = name;
    this.steps = [];
    this.triggers = [];
    this.state = {};
    this.errorHandler = 'stop'; // stop, continue, retry
    this.schedules = [];
  }

  // Step definitions
  step(name, config) {
    this.steps.push({
      name,
      type: 'action',
      ...config,
      status: 'pending'
    });
    return this;
  }

  fetch(name, config) {
    return this.step(name, { action: 'fetch', ...config });
  }

  process(name, config) {
    return this.step(name, { action: 'process', ...config });
  }

  notify(name, config) {
    return this.step(name, { action: 'notify', ...config });
  }

  exec(name, config) {
    return this.step(name, { action: 'exec', ...config });
  }

  wait(name, duration) {
    return this.step(name, { action: 'wait', duration });
  }

  checkpoint(name = 'checkpoint') {
    return this.step(name, { action: 'checkpoint' });
  }

  // Conditional branching
  if(condition, name, config) {
    this.steps.push({
      name,
      type: 'condition',
      condition,
      trueBranch: [],
      falseBranch: []
    });
    return this;
  }

  else(name, config) {
    // Attach to last condition
    const lastCondition = this.steps[this.steps.length - 1];
    if (lastCondition && lastCondition.type === 'condition') {
      lastCondition.falseBranch.push({ name, ...config });
    }
    return this;
  }

  end() {
    return this;
  }

  // Parallel execution
  parallel(tasks) {
    this.steps.push({
      name: 'parallel',
      type: 'parallel',
      tasks
    });
    return this;
  }

  // Triggers
  schedule(cronExpression) {
    this.schedules.push(cronExpression);
    return this;
  }

  every(interval) {
    // Convert friendly strings to cron
    const intervals = {
      '1m': '* * * * *',
      '5m': '*/5 * * * *',
      '15m': '*/15 * * * *',
      '30m': '*/30 * * * *',
      '1h': '0 * * * *',
      '6h': '0 */6 * * *',
      '12h': '0 */12 * * *',
      '1d': '0 0 * * *'
    };
    this.schedules.push(intervals[interval] || interval);
    return this;
  }

  at(time) {
    // Simple time parser (e.g., "14:30" or "2:30 PM")
    this.schedules.push(time);
    return this;
  }

  on(event) {
    this.triggers.push({ type: 'event', event });
    return this;
  }

  webhook(path) {
    this.triggers.push({ type: 'webhook', path });
    return this;
  }

  manual() {
    this.triggers.push({ type: 'manual' });
    return this;
  }

  // Error handling
  onError(handler) {
    this.errorHandler = handler;
    return this;
  }

  retry(count, options = {}) {
    this.errorHandler = { type: 'retry', count, ...options };
    return this;
  }

  // Execution
  async run(context = {}) {
    const execution = {
      id: `exec_${Date.now()}`,
      workflow: this.name,
      startTime: Date.now(),
      context,
      results: [],
      status: 'running'
    };

    this.emit('start', execution);

    for (let i = 0; i < this.steps.length; i++) {
      const step = this.steps[i];
      
      try {
        this.emit('step-start', { step, index: i });
        
        const result = await this.executeStep(step, context);
        
        step.status = 'completed';
        execution.results.push({ step: step.name, result, status: 'success' });
        
        this.emit('step-complete', { step, result });
        
      } catch (error) {
        step.status = 'failed';
        execution.results.push({ step: step.name, error: error.message, status: 'failed' });
        
        this.emit('step-fail', { step, error });
        
        if (this.errorHandler === 'stop') {
          execution.status = 'failed';
          this.emit('fail', { execution, error });
          return execution;
        } else if (this.errorHandler.type === 'retry') {
          // Retry logic
          for (let attempt = 1; attempt <= this.errorHandler.count; attempt++) {
            try {
              this.emit('retry', { step, attempt });
              
              // Exponential backoff
              const delay = Math.pow(2, attempt) * 1000;
              await this.sleep(delay);
              
              const result = await this.executeStep(step, context);
              step.status = 'completed';
              execution.results.push({ step: step.name, result, status: 'success', retries: attempt });
              break;
              
            } catch (retryError) {
              if (attempt === this.errorHandler.count) {
                throw retryError;
              }
            }
          }
        }
        // 'continue' just proceeds to next step
      }
    }

    execution.status = 'completed';
    execution.endTime = Date.now();
    execution.duration = execution.endTime - execution.startTime;
    
    this.emit('complete', execution);
    
    return execution;
  }

  async executeStep(step, context) {
    switch (step.action) {
      case 'fetch':
        return await this.executeFetch(step, context);
        
      case 'process':
        return await this.executeProcess(step, context);
        
      case 'notify':
        return await this.executeNotify(step, context);
        
      case 'exec':
        return await this.executeExec(step, context);
        
      case 'wait':
        return await this.executeWait(step, context);
        
      case 'checkpoint':
        return await this.executeCheckpoint(step, context);
        
      default:
        throw new Error(`Unknown action: ${step.action}`);
    }
  }

  async executeFetch(step, context) {
    // Mock fetch implementation
    console.log(`[FETCH] ${step.name}: ${step.url || 'N/A'}`);
    return { data: 'fetched', step: step.name };
  }

  async executeProcess(step, context) {
    console.log(`[PROCESS] ${step.name}`);
    if (step.transform && typeof step.transform === 'function') {
      return step.transform(context);
    }
    return { processed: true, step: step.name };
  }

  async executeNotify(step, context) {
    console.log(`[NOTIFY] ${step.name}: ${step.message || 'Notification'}`);
    return { notified: true, channel: step.channel || 'default' };
  }

  async executeExec(step, context) {
    console.log(`[EXEC] ${step.name}: ${step.command || 'Command'}`);
    return { executed: true, command: step.command };
  }

  async executeWait(step, context) {
    const duration = step.duration || 1000;
    console.log(`[WAIT] ${step.name}: ${duration}ms`);
    await this.sleep(duration);
    return { waited: duration };
  }

  async executeCheckpoint(step, context) {
    const checkpoint = {
      timestamp: Date.now(),
      step: step.name,
      context: { ...context }
    };
    
    // Save to disk
    const fileName = `checkpoint_${this.name}_${Date.now()}.json`;
    fs.writeFileSync(fileName, JSON.stringify(checkpoint, null, 2));
    
    console.log(`[CHECKPOINT] ${step.name}: Saved to ${fileName}`);
    return { checkpoint: fileName };
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Scheduling
  start() {
    if (this.schedules.length === 0 && this.triggers.length === 0) {
      console.log(`Workflow "${this.name}" has no triggers. Run manually with .run()`);
      return this;
    }

    // Setup schedule (simplified - real implementation would use node-cron)
    console.log(`Workflow "${this.name}" scheduled:`);
    this.schedules.forEach(s => console.log(`  - ${s}`));
    this.triggers.forEach(t => console.log(`  - ${t.type}: ${t.event || t.path || 'manual'}`));
    
    return this;
  }

  // Export
  toJSON() {
    return {
      name: this.name,
      steps: this.steps,
      triggers: this.triggers,
      schedules: this.schedules,
      errorHandler: this.errorHandler
    };
  }

  describe() {
    return {
      name: this.name,
      stepCount: this.steps.length,
      triggers: this.triggers.map(t => t.type),
      schedules: this.schedules,
      actions: [...new Set(this.steps.map(s => s.action || s.type))]
    };
  }
}

// Builder function
function workflow(name) {
  return new Workflow(name);
}

module.exports = { Workflow, workflow };
