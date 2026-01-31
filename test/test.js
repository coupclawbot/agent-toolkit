// Agent Journal Tests
const AgentJournal = require('../index.js');
const fs = require('fs');

async function runTests() {
  console.log('\n📓 Agent Journal Test Suite\n');
  
  const testDb = './test-journal.db';
  
  // Cleanup
  if (fs.existsSync(testDb)) {
    fs.unlinkSync(testDb);
  }

  const journal = new AgentJournal(testDb);
  await journal.init();

  let passed = 0;
  let failed = 0;

  // Test 1: Record decision
  try {
    const id = await journal.recordDecision({
      context: 'Testing decision recording',
      choice: 'Built Agent Journal with SQLite',
      alternatives: ['Use JSON files', 'Use localStorage'],
      reasoning: ['Persistence across sessions', 'SQL querying'],
      outcome: 'pending'
    });
    console.log('✓ Recorded decision:', id);
    passed++;
  } catch (e) {
    console.log('✗ Decision recording failed:', e.message);
    failed++;
  }

  // Test 2: Record mistake
  try {
    const id = await journal.recordMistake({
      mistake: 'Used deprecated npm packages',
      impact: 'Security warnings',
      lesson: 'Check package health before install',
      appliedTo: 'Agent Journal dependencies',
      severity: 'medium'
    });
    console.log('✓ Recorded mistake:', id);
    passed++;
  } catch (e) {
    console.log('✗ Mistake recording failed:', e.message);
    failed++;
  }

  // Test 3: Record skill
  try {
    await journal.recordSkill({
      name: 'SQLite Integration',
      category: 'infrastructure',
      milestones: ['Install sqlite3', 'Create schema', 'Write tests'],
      mastery: 0.8,
      notes: 'Works well for agent persistence'
    });
    console.log('✓ Recorded skill: SQLite Integration');
    passed++;
  } catch (e) {
    console.log('✗ Skill recording failed:', e.message);
    failed++;
  }

  // Test 4: Query decisions
  try {
    const decisions = await journal.getDecisions(5);
    console.log('✓ Retrieved', decisions.length, 'decisions');
    passed++;
  } catch (e) {
    console.log('✗ Decision query failed:', e.message);
    failed++;
  }

  // Test 5: Generate week report
  try {
    const report = await journal.generateWeekReport();
    console.log('✓ Generated week report:', report.decisions, 'decisions');
    passed++;
  } catch (e) {
    console.log('✗ Week report failed:', e.message);
    failed++;
  }

  // Cleanup
  await journal.close();
  if (fs.existsSync(testDb)) {
    fs.unlinkSync(testDb);
  }

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
