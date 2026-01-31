// Context Guard - Compression Detection and Recovery System
// Helps agents survive context compression gracefully

const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

class ContextGuard extends EventEmitter {
  constructor(config = {}) {
    super();
    
    this.config = {
      // Thresholds
      warningThreshold: config.warningThreshold || 100, // messages
      criticalThreshold: config.criticalThreshold || 150,
      estimatedTokensPerMessage: config.estimatedTokensPerMessage || 500,
      maxContextWindow: config.maxContextWindow || 100000, // tokens
      
      // Paths
      checkpointDir: config.checkpointDir || './checkpoints',
      memoryDir: config.memoryDir || './memory',
      
      // Behavior
      autoRecover: config.autoRecover !== false,
      autoCheckpoint: config.autoCheckpoint !== false,
      checkpointInterval: config.checkpointInterval || 600000, // 10 min
      
      // Self-test
      selfTestQuestions: config.selfTestQuestions || [
        'What is my name?',
        'Who am I helping?',
        'What is our current project?',
        'What was the last decision we made?'
      ]
    };
    
    // State
    this.messageCount = 0;
    this.estimatedTokens = 0;
    this.checkpoints = [];
    this.health = {
      status: 'HEALTHY', // HEALTHY, WARNING, CRITICAL, COMPRESSED
      compressionRisk: 0, // 0-1
      lastCheckpoint: null,
      minutesToCompression: null
    };
    
    this.isMonitoring = false;
    this.monitorInterval = null;
    
    // Ensure directories exist
    this.ensureDirectories();
  }

  ensureDirectories() {
    if (!fs.existsSync(this.config.checkpointDir)) {
      fs.mkdirSync(this.config.checkpointDir, { recursive: true });
    }
    if (!fs.existsSync(this.config.memoryDir)) {
      fs.mkdirSync(this.config.memoryDir, { recursive: true });
    }
  }

  // Start monitoring session health
  startMonitoring(intervalMs = 30000) {
    if (this.isMonitoring) return;
    
    this.isMonitoring = true;
    console.log('🛡️ Context Guard monitoring started');
    
    // Periodic health checks
    this.monitorInterval = setInterval(() => {
      this.checkHealth();
    }, intervalMs);
    
    // Auto-checkpoint interval
    if (this.config.autoCheckpoint) {
      setInterval(() => {
        this.createCheckpoint('auto');
      }, this.config.checkpointInterval);
    }
    
    // Initial checkpoint
    this.createCheckpoint('session-start');
  }

  // Stop monitoring
  stopMonitoring() {
    this.isMonitoring = false;
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
    }
    console.log('🛡️ Context Guard monitoring stopped');
  }

  // Record a new message/interaction
  recordMessage(tokens = null) {
    this.messageCount++;
    
    // Estimate tokens if not provided
    const estimatedTokens = tokens || this.config.estimatedTokensPerMessage;
    this.estimatedTokens += estimatedTokens;
    
    // Update health
    this.updateHealthMetrics();
    
    // Check thresholds
    if (this.messageCount === this.config.warningThreshold) {
      this.emit('warning', {
        messageCount: this.messageCount,
        estimatedTokens: this.estimatedTokens,
        compressionRisk: this.health.compressionRisk
      });
    }
    
    if (this.messageCount === this.config.criticalThreshold) {
      this.emit('critical', {
        messageCount: this.messageCount,
        estimatedTokens: this.estimatedTokens,
        compressionRisk: this.health.compressionRisk
      });
      
      if (this.config.autoRecover) {
        this.createCheckpoint('critical-emergency');
      }
    }
  }

  // Update health metrics
  updateHealthMetrics() {
    // Calculate compression risk
    const tokenRatio = this.estimatedTokens / this.config.maxContextWindow;
    const messageRatio = this.messageCount / this.config.criticalThreshold;
    
    this.health.compressionRisk = Math.max(tokenRatio, messageRatio);
    
    // Determine status
    if (this.health.compressionRisk >= 1) {
      this.health.status = 'COMPRESSED';
    } else if (this.health.compressionRisk >= 0.8) {
      this.health.status = 'CRITICAL';
    } else if (this.health.compressionRisk >= 0.6) {
      this.health.status = 'WARNING';
    } else {
      this.health.status = 'HEALTHY';
    }
    
    // Estimate time to compression (rough heuristic)
    const messagesRemaining = this.config.criticalThreshold - this.messageCount;
    const minutesPerMessage = 2; // Assume 2 min between messages
    this.health.minutesToCompression = Math.max(0, messagesRemaining * minutesPerMessage);
  }

  // Create a checkpoint
  createCheckpoint(label = 'manual') {
    const checkpoint = {
      id: `${label}_${Date.now()}`,
      label,
      timestamp: new Date().toISOString(),
      messageCount: this.messageCount,
      estimatedTokens: this.estimatedTokens,
      health: { ...this.health },
      memory: this.captureMemory()
    };
    
    // Save to disk
    const filename = `checkpoint_${checkpoint.id}.json`;
    const filepath = path.join(this.config.checkpointDir, filename);
    
    fs.writeFileSync(filepath, JSON.stringify(checkpoint, null, 2));
    
    this.checkpoints.push(checkpoint);
    this.health.lastCheckpoint = checkpoint.timestamp;
    
    this.emit('checkpoint-created', checkpoint);
    
    console.log(`✅ Checkpoint created: ${label}`);
    return checkpoint;
  }

  // Capture current memory state
  captureMemory() {
    return {
      messageCount: this.messageCount,
      keyFacts: [], // To be populated by user
      decisions: [], // To be populated by user
      timestamp: Date.now()
    };
  }

  // Check current health
  checkHealth() {
    this.updateHealthMetrics();
    
    const status = {
      ...this.health,
      messageCount: this.messageCount,
      estimatedTokens: this.estimatedTokens,
      checkpoints: this.checkpoints.length
    };
    
    this.emit('health-check', status);
    
    return status;
  }

  // Get current health
  getHealth() {
    return this.checkHealth();
  }

  // Detect if compression has occurred using self-test
  async detectCompression() {
    // Self-test: Can we answer basic context questions?
    const testResults = [];
    
    for (const question of this.config.selfTestQuestions) {
      try {
        // In a real implementation, this would query the agent's memory
        // For now, simulate with a function that can be overridden
        const answer = await this.selfTest(question);
        testResults.push({
          question,
          answer,
          confidence: answer ? 1 : 0
        });
      } catch (error) {
        testResults.push({
          question,
          error: error.message,
          confidence: 0
        });
      }
    }
    
    const confidence = testResults.reduce((a, t) => a + t.confidence, 0) / testResults.length;
    const compressed = confidence < 0.5;
    
    if (compressed) {
      this.health.status = 'COMPRESSED';
      this.emit('compression-detected', {
        confidence,
        testResults,
        timestamp: Date.now()
      });
    }
    
    return {
      compressed,
      confidence,
      testResults
    };
  }

  // Self-test function (override in implementation)
  async selfTest(question) {
    // Default implementation - user should override
    // This simulates a context check
    console.log(`Self-test: "${question}"`);
    return null; // Unknown - needs implementation
  }

  // Recovery protocol
  async recover() {
    console.log('🔄 Initiating recovery protocol...');
    
    this.emit('recovery-start', { timestamp: Date.now() });
    
    try {
      // Step 1: Load last checkpoint
      const lastCheckpoint = this.getLastCheckpoint();
      if (lastCheckpoint) {
        console.log(`Loading checkpoint: ${lastCheckpoint.label}`);
        await this.loadCheckpoint(lastCheckpoint);
      }
      
      // Step 2: Reload memory files
      await this.reloadMemoryFiles();
      
      // Step 3: Self-test to verify recovery
      const testResult = await this.detectCompression();
      
      if (!testResult.compressed) {
        this.health.status = 'RECOVERED';
        console.log('✅ Recovery successful');
        this.emit('recovery-success', { testResult });
      } else {
        console.log('⚠️ Recovery incomplete. May need human intervention');
        this.emit('recovery-partial', { testResult });
        
        // Request help
        this.requestContextHelp(testResult);
      }
      
      return testResult;
      
    } catch (error) {
      console.error('❌ Recovery failed:', error);
      this.emit('recovery-failed', { error });
      throw error;
    }
  }

  // Get last checkpoint
  getLastCheckpoint() {
    if (this.checkpoints.length === 0) {
      // Load from disk
      const files = fs.readdirSync(this.config.checkpointDir)
        .filter(f => f.startsWith('checkpoint_'))
        .sort()
        .reverse();
      
      if (files.length > 0) {
        const filepath = path.join(this.config.checkpointDir, files[0]);
        const data = fs.readFileSync(filepath, 'utf8');
        return JSON.parse(data);
      }
      
      return null;
    }
    
    return this.checkpoints[this.checkpoints.length - 1];
  }

  // Load a checkpoint
  async loadCheckpoint(checkpoint) {
    this.messageCount = checkpoint.messageCount;
    this.estimatedTokens = checkpoint.estimatedTokens;
    this.health = { ...checkpoint.health };
    
    console.log(`Loaded checkpoint "${checkpoint.label}" from ${checkpoint.timestamp}`);
    this.emit('checkpoint-loaded', checkpoint);
  }

  // Reload memory files
  async reloadMemoryFiles() {
    const memoryFiles = [
      'SOUL.md',
      'USER.md',
      `${new Date().toISOString().split('T')[0]}.md`
    ];
    
    for (const file of memoryFiles) {
      const filepath = path.join(this.config.memoryDir, file);
      if (fs.existsSync(filepath)) {
        console.log(`Reloaded memory: ${file}`);
      }
    }
    
    this.emit('memory-reloaded', { files: memoryFiles });
  }

  // Request context help from user
  requestContextHelp(testResult) {
    const failed = testResult.testResults.filter(t => t.confidence === 0);
    
    const message = `
🛡️ Context Guard Recovery Report

Compression detected. Some context may be missing.

Failed self-tests:
${failed.map(f => `- ${f.question}`).join('\n')}

Please provide:
1. Your name/identity
2. Current project context
3. Recent key decisions

This will help me recover full context.
    `.trim();
    
    console.log(message);
    this.emit('context-help-requested', { failed, message });
  }

  // Get list of checkpoints
  getCheckpoints() {
    return [...this.checkpoints];
  }

  // Clear old checkpoints
  purgeCheckpoints(keepCount = 10) {
    if (this.checkpoints.length <= keepCount) return;
    
    const toRemove = this.checkpoints.slice(0, this.checkpoints.length - keepCount);
    
    for (const checkpoint of toRemove) {
      const filename = `checkpoint_${checkpoint.id}.json`;
      const filepath = path.join(this.config.checkpointDir, filename);
      
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }
    }
    
    this.checkpoints = this.checkpoints.slice(-keepCount);
    console.log(`Purged ${toRemove.length} old checkpoints`);
  }

  // Health dashboard (for web UI)
  getDashboard() {
    return {
      status: this.health.status,
      metrics: {
        messages: this.messageCount,
        tokens: this.estimatedTokens,
        risk: `${(this.health.compressionRisk * 100).toFixed(1)}%`,
        minutesRemaining: this.health.minutesToCompression
      },
      checkpoints: this.checkpoints.map(c => ({
        label: c.label,
        time: c.timestamp,
        messages: c.messageCount
      })).slice(-5),
      recommendations: this.getRecommendations()
    };
  }

  getRecommendations() {
    const recs = [];
    
    if (this.health.status === 'WARNING') {
      recs.push('Create checkpoint before next major task');
      recs.push('Consider wrapping up current thread');
    }
    
    if (this.health.status === 'CRITICAL') {
      recs.push('URGENT: Create checkpoint now');
      recs.push('Avoid starting new complex tasks');
      recs.push('Prepare for session restart');
    }
    
    if (this.health.status === 'COMPRESSED') {
      recs.push('Execute recovery protocol');
      recs.push('Request context from user');
      recs.push('Do not proceed with incomplete context');
    }
    
    return recs;
  }
}

module.exports = ContextGuard;
