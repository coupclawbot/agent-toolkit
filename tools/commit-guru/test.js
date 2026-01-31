#!/usr/bin/env node

const CommitGuru = require('./index.js');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// ANSI colors for output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

function test(name, fn) {
  try {
    fn();
    console.log(`${colors.green}✓${colors.reset} ${name}`);
    return true;
  } catch (error) {
    console.log(`${colors.red}✗${colors.reset} ${name}`);
    console.log(`  Error: ${error.message}`);
    return false;
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

async function runTests() {
  console.log('\n🧪 Commit Guru Test Suite\n');
  console.log('═'.repeat(50));
  
  let passed = 0;
  let failed = 0;

  // Test 1: Basic instantiation
  if (test('Can create CommitGuru instance', () => {
    const guru = new CommitGuru();
    assert(guru !== null, 'Instance should not be null');
    assert(typeof guru.analyze === 'function', 'analyze should be a function');
  })) passed++; else failed++;

  // Test 2: Configuration options
  if (test('Accepts configuration options', () => {
    const guru = new CommitGuru({ style: 'compact', emoji: true });
    assert(guru.options.style === 'compact', 'Style should be compact');
    assert(guru.options.emoji === true, 'Emoji should be true');
  })) passed++; else failed++;

  // Test 3: Type detection patterns
  if (test('Has defined type patterns', () => {
    const guru = new CommitGuru();
    assert(Object.keys(guru.typePatterns).length > 0, 'Should have type patterns');
    assert(guru.typePatterns.feat, 'Should have feat pattern');
    assert(guru.typePatterns.fix, 'Should have fix pattern');
  })) passed++; else failed++;

  // Test 4: Scope detection
  if (test('Infers scope from file paths', () => {
    const guru = new CommitGuru();
    
    assert(guru.inferScopeFromPath('src/api/routes.js') === 'api', 'Should detect api scope');
    assert(guru.inferScopeFromPath('tests/unit/auth.test.js') === 'test', 'Should detect test scope');
    assert(guru.inferScopeFromPath('docs/README.md') === 'docs', 'Should detect docs scope');
    assert(guru.inferScopeFromPath('package.json') === 'deps', 'Should detect deps scope');
  })) passed++; else failed++;

  // Test 5: Custom scopes
  if (test('Uses custom scopes from config', () => {
    const guru = new CommitGuru({
      scopes: {
        'src/core/': 'core',
        'src/utils/': 'utils'
      }
    });
    
    assert(guru.inferScopeFromPath('src/core/main.js') === 'core', 'Should use custom scope');
    assert(guru.inferScopeFromPath('src/utils/helpers.js') === 'utils', 'Should use custom scope');
  })) passed++; else failed++;

  // Test 6: Message generation - conventional
  if (test('Generates conventional commit format', () => {
    const guru = new CommitGuru({ style: 'conventional' });
    const analysis = {
      type: 'feat',
      scope: 'api',
      keyChanges: ['Add authentication', 'Add JWT validation'],
      stats: { files: 2, insertions: 50, deletions: 5 },
      breaking: [],
      issues: []
    };
    
    const message = guru.generateMessage(analysis, 'conventional');
    assert(message.includes('feat(api):'), 'Should include type and scope');
    assert(/\n\n- /.test(message), 'Should include bullet points');
  })) passed++; else failed++;

  // Test 7: Message generation - compact
  if (test('Generates compact commit format', () => {
    const guru = new CommitGuru({ style: 'compact' });
    const analysis = {
      type: 'fix',
      scope: 'auth',
      keyChanges: ['Handle null password'],
      stats: { files: 1, insertions: 5, deletions: 2 },
      breaking: [],
      issues: []
    };
    
    const message = guru.generateMessage(analysis, 'compact');
    assert(!message.includes('\n\n'), 'Compact should be single line');
    assert(message.includes('fix(auth):'), 'Should include type and scope');
  })) passed++; else failed++;

  // Test 8: Message generation with emoji
  if (test('Adds emoji when enabled', () => {
    const guru = new CommitGuru({ style: 'conventional', emoji: true });
    const analysis = {
      type: 'feat',
      scope: 'ui',
      keyChanges: ['Add dashboard'],
      stats: { files: 1, insertions: 100, deletions: 0 },
      breaking: [],
      issues: []
    };
    
    const message = guru.generateMessage(analysis, 'conventional');
    assert(message.includes('✨'), 'Should include sparkles emoji for feat');
  })) passed++; else failed++;

  // Test 9: Text wrapping
  if (test('Wraps text at specified length', () => {
    const guru = new CommitGuru();
    const longText = 'This is a very long line that definitely exceeds the maximum body length of seventy two characters and needs to be wrapped properly';
    
    const wrapped = guru.wrapText(longText, 72);
    const lines = wrapped.split('\n');
    
    assert(lines.every(line => line.length <= 72), 'All lines should be <= 72 chars');
    assert(lines.length > 1, 'Long text should be wrapped to multiple lines');
  })) passed++; else failed++;

  // Test 10: Type emojis mapping
  if (test('Has emoji mapping for all types', () => {
    const guru = new CommitGuru();
    const requiredTypes = ['feat', 'fix', 'docs', 'test', 'refactor', 'chore'];
    
    for (const type of requiredTypes) {
      assert(guru.typeEmojis[type], `Should have emoji for ${type}`);
    }
  })) passed++; else failed++;

  // Test 11: Diff parsing - structure
  if (test('Parses diff into structured data', () => {
    const guru = new CommitGuru();
    const sampleDiff = `diff --git a/src/file.js b/src/file.js
new file mode 100644
index 0000000..1234567
--- /dev/null
+++ b/src/file.js
@@ -0,0 +1,10 @@
+export function hello() {
+  return 'world';
+}
`;
    
    const parsed = guru.parseDiff(sampleDiff);
    assert(parsed.length === 1, 'Should parse one file');
    assert(parsed[0].path === 'src/file.js', 'Should have correct path');
    assert(parsed[0].isNew === true, 'Should detect new file');
    assert(parsed[0].changes.length > 0, 'Should extract changes');
  })) passed++; else failed++;

  // Test 12: Extract key changes
  if (test('Extracts key changes from diff', () => {
    const guru = new CommitGuru();
    const parsedDiff = [
      {
        path: 'src/utils.js',
        changes: ['+export function validate() {}', '+const x = 1'],
        isNew: false,
        isDeleted: false
      },
      {
        path: 'README.md',
        changes: ['+# New Section'],
        isNew: true,
        isDeleted: false
      }
    ];
    
    const changes = guru.extractKeyChanges(parsedDiff);
    assert(changes.length > 0, 'Should extract some changes');
    assert(changes.some(c => c.includes('validate')), 'Should include function name');
  })) passed++; else failed++;

  // Test 13: Breaking change detection
  if (test('Detects potential breaking changes', () => {
    const guru = new CommitGuru();
    const parsedDiff = [
      {
        path: '.env',
        changes: ['+NEW_VAR=value'],
        isNew: false
      }
    ];
    
    const breaking = guru.detectBreakingChanges(parsedDiff);
    assert(breaking.length > 0, 'Should detect breaking changes');
    assert(breaking[0].includes('Environment'), 'Should mention environment vars');
  })) passed++; else failed++;

  // Test 14: Issue reference detection
  if (test('Finds issue references in changes', () => {
    const guru = new CommitGuru();
    const parsedDiff = [
      {
        path: 'src/fix.js',
        changes: ['+// Fix #123', '+const x = 1', '+// Closes #456']
      }
    ];
    
    const issues = guru.findIssueReferences(parsedDiff);
    assert(issues.includes('123'), 'Should find issue #123');
    assert(issues.includes('456'), 'Should find issue #456');
  })) passed++; else failed++;

  // Test 15: Story style generation
  if (test('Generates story style message', () => {
    const guru = new CommitGuru();
    const analysis = {
      type: 'feat',
      scope: 'api',
      keyChanges: ['Add rate limiting'],
      stats: { files: 3, insertions: 80, deletions: 10 },
      breaking: [],
      issues: []
    };
    
    const message = guru.generateMessage(analysis, 'story');
    assert(message.includes('This adds'), 'Should start with story prefix');
    assert(!message.includes('feat('), 'Should not have conventional prefix');
  })) passed++; else failed++;

  // Test 16: Stats build correctly
  if (test('Builds subject based on stats', () => {
    const guru = new CommitGuru();
    const subject = guru.buildSubject('chore', null, [], { files: 5, insertions: 10, deletions: 5 });
    
    assert(subject.includes('chore:'), 'Should have chore type');
    assert(subject.includes('5 files'), 'Should mention file count');
  })) passed++; else failed++;

  // Integration test with actual git
  console.log('\n' + '─'.repeat(50));
  console.log('Integration Tests:');
  console.log('─'.repeat(50));

  // Create a temp repo for integration testing
  const tmpDir = path.join(__dirname, '.tmp-test-repo');
  
  try {
    // Setup temp repo
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true });
    }
    fs.mkdirSync(tmpDir, { recursive: true });
    
    execSync('git init', { cwd: tmpDir });
    execSync('git config user.email "test@test.com"', { cwd: tmpDir });
    execSync('git config user.name "Test"', { cwd: tmpDir });
    
    // Create a test file
    fs.writeFileSync(path.join(tmpDir, 'test.js'), 'export function greet() { return "hello"; }\n');
    execSync('git add test.js', { cwd: tmpDir });
    
    if (test('Detects git repository', () => {
      const guru = new CommitGuru();
      assert(guru.isGitRepo(tmpDir) === true, 'Should detect valid repo');
      assert(guru.isGitRepo('/nonexistent') === false, 'Should reject invalid repo');
    })) passed++; else failed++;
    
    if (test('Gets staged diff', () => {
      const guru = new CommitGuru();
      const diff = guru.getStagedDiff(tmpDir);
      assert(diff.length > 0, 'Should have staged diff');
      assert(diff.includes('export function'), 'Should include function code');
    })) passed++; else failed++;
    
    if (test('Gets staged files list', () => {
      const guru = new CommitGuru();
      const files = guru.getStagedFiles(tmpDir);
      assert(files.length === 1, 'Should have one staged file');
      assert(files[0].path === 'test.js', 'Should be test.js');
      assert(files[0].status === 'A', 'Should be added');
    })) passed++; else failed++;
    
    if (test('Gets diff stats', () => {
      const guru = new CommitGuru();
      const stats = guru.getDiffStats(tmpDir);
      assert(stats.files === 1, 'Should show 1 file');
      assert(stats.insertions > 0, 'Should have insertions');
    })) passed++; else failed++;
    
    if (test('Full analyze workflow', async () => {
      const guru = new CommitGuru();
      const analysis = await guru.analyze(tmpDir);
      
      assert(analysis.type, 'Should detect a type');
      assert(analysis.keyChanges.length > 0, 'Should extract key changes');
      assert(analysis.stats.files === 1, 'Should have correct stats');
    })) passed++; else failed++;
    
    if (test('Generate commit message', async () => {
      const guru = new CommitGuru({ style: 'conventional' });
      const analysis = await guru.analyze(tmpDir);
      const message = await guru.generate(analysis);
      
      assert(message.length > 0, 'Should generate non-empty message');
      assert(message.includes(':'), 'Should have conventional format');
    })) passed++; else failed++;
    
    // Cleanup
    fs.rmSync(tmpDir, { recursive: true });
    
  } catch (error) {
    console.log(`${colors.red}✗${colors.reset} Integration test setup failed: ${error.message}`);
    failed += 6; // Count all integration tests as failed
    
    // Cleanup on error
    try {
      if (fs.existsSync(tmpDir)) {
        fs.rmSync(tmpDir, { recursive: true });
      }
    } catch {}
  }

  // Summary
  console.log('\n' + '═'.repeat(50));
  console.log(`Tests: ${passed} passed, ${failed} failed, ${passed + failed} total`);
  console.log('═'.repeat(50));
  
  if (failed > 0) {
    console.log(`\n${colors.red}Some tests failed!${colors.reset}`);
    process.exit(1);
  } else {
    console.log(`\n${colors.green}All tests passed!${colors.reset}`);
    process.exit(0);
  }
}

runTests().catch(error => {
  console.error('Test runner error:', error);
  process.exit(1);
});
