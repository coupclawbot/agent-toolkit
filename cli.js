#!/usr/bin/env node

// Context Guard CLI
// Command-line interface for context monitoring

const ContextGuard = require('./index.js');
const fs = require('fs');

function showHelp() {
  console.log(`
🛡️ Context Guard CLI

Commands:
  start              Start monitoring with auto-checkpoints
  status             Check current health status
  checkpoint [name]  Create manual checkpoint
  recover            Run recovery protocol
  list               List all checkpoints
  help               Show this help

Examples:
  context-guard start
  context-guard status
  context-guard checkpoint before-big-task
  context-guard recover
  `);
}

function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'help';

  const guard = new ContextGuard({
    checkpointDir: './.context-guard/checkpoints',
    memoryDir: './.context-guard/memory'
  });

  switch (command) {
    case 'start':
      console.log('🛡️ Starting Context Guard monitoring...');
      guard.startMonitoring(30000);
      console.log('Press Ctrl+C to stop');
      
      // Keep running
      setInterval(() => {}, 1000);
      break;

    case 'status':
      const health = guard.getHealth();
      console.log('\n🛡️ Context Guard Status');
      console.log('======================');
      console.log(`Status: ${health.status}`);
      console.log(`Messages: ${health.messageCount}`);
      console.log(`Risk: ${(health.compressionRisk * 100).toFixed(1)}%`);
      console.log(`Est. time to compression: ${health.minutesToCompression || 'N/A'} min`);
      console.log(`Last checkpoint: ${health.lastCheckpoint || 'None'}\n`);
      break;

    case 'checkpoint':
      const name = args[1] || 'manual';
      const checkpoint = guard.createCheckpoint(name);
      console.log(`✅ Checkpoint created: ${checkpoint.id}`);
      break;

    case 'recover':
      console.log('🔄 Running recovery protocol...');
      guard.recover().then(result => {
        if (result.compressed) {
          console.log('⚠️ Recovery complete but context loss detected');
        } else {
          console.log('✅ Recovery successful');
        }
      });
      break;

    case 'list':
      const checkpoints = guard.getCheckpoints();
      console.log('\n📋 Checkpoints:');
      console.log('===============');
      checkpoints.forEach((cp, i) => {
        console.log(`${i + 1}. ${cp.label} (${new Date(cp.timestamp).toLocaleString()})`);
      });
      if (checkpoints.length === 0) {
        console.log('No checkpoints found');
      }
      console.log('');
      break;

    case 'help':
    default:
      showHelp();
  }
}

main();
