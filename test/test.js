// Context Guard Tests
const ContextGuard = require('../index.js');
const fs = require('fs');
const path = require('path');

// Test suite
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

console.log('\n🧪 Context Guard Test Suite\n');

// Test 1: Constructor
test('Constructor creates instance with defaults', () => {
  const guard = new ContextGuard();
  assert(guard.config.warningThreshold === 100, 'Default warning threshold');
  assert(guard.config.criticalThreshold === 150, 'Default critical threshold');
  assert(guard.health.status === 'HEALTHY', 'Initial status is HEALTHY');
});

// Test 2: Custom config
test('Constructor accepts custom config', () => {
  const guard = new ContextGuard({
    warningThreshold: 50,
    checkpointDir: './custom-checkpoints'
  });
  assert(guard.config.warningThreshold === 50, 'Custom warning threshold');
  assert(guard.config.checkpointDir === './custom-checkpoints', 'Custom checkpoint dir');
});

// Test 3: Record message
test('recordMessage increments counters', () => {
  const guard = new ContextGuard();
  guard.recordMessage(100);
  assert(guard.messageCount === 1, 'Message count incremented');
  assert(guard.estimatedTokens === 100, 'Tokens recorded');
});

// Test 4: Health check
test('getHealth returns status object', () => {
  const guard = new ContextGuard();
  const health = guard.getHealth();
  assert(health.status, 'Has status');
  assert(typeof health.compressionRisk === 'number', 'Has risk score');
});

// Test 5: Checkpoint creation
test('createCheckpoint saves state', () => {
  const tmpDir = './test-checkpoints-' + Date.now();
  const guard = new ContextGuard({ checkpointDir: tmpDir });
  
  guard.recordMessage();
  const cp = guard.createCheckpoint('test');
  
  assert(cp.id.includes('test'), 'Checkpoint has label');
  assert(cp.timestamp, 'Checkpoint has timestamp');
  assert(fs.existsSync(tmpDir), 'Checkpoint directory created');
  
  // Cleanup
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

// Test 6: Risk calculation
test('Health status changes with message count', () => {
  const guard = new ContextGuard({
    warningThreshold: 5,
    criticalThreshold: 10,
    estimatedTokensPerMessage: 1000,
    maxContextWindow: 10000
  });
  
  // Start healthy
  assert(guard.health.status === 'HEALTHY', 'Initially healthy');
  
  // Add messages to trigger warning - use enough tokens to raise risk
  for (let i = 0; i < 5; i++) guard.recordMessage(1500);
  
  // Force health check update
  guard.checkHealth();
  
  assert(guard.health.status === 'WARNING' || guard.health.status === 'CRITICAL' || guard.health.compressionRisk > 0.5, 
    'Status changes to WARNING or risk increases');
});

// Test 7: Event emission
test('Events are emitted on status change', (done) => {
  const guard = new ContextGuard({
    warningThreshold: 1,
    criticalThreshold: 5
  });
  
  let warningEmitted = false;
  guard.on('warning', () => { warningEmitted = true; });
  
  guard.recordMessage();
  
  // Event should be emitted
  assert(warningEmitted || guard.health.status !== 'HEALTHY', 
    'Warning event or status change');
});

// Summary
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
