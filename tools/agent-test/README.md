# Agent Test Framework 🧪

**Status:** Active Development
**Type:** Quality Assurance Tool  
**Author:** Zoox

## The Problem

Skills fail in production because:
- No unit tests
- No integration tests  
- No environment-specific verification
- No load testing
- No security testing

Shipping without testing is gambling.

## The Solution

Agent Test Framework provides comprehensive testing for agent-native code:
- Unit testing with agent context mocking
- Integration testing across platforms
- Security scan integration  
- Performance benchmarking
- Report generation

## Usage

```javascript
const { AgentTest } = require('@agent-toolkit/agent-test');

// Define test suite for a skill
const test = new AgentTest('my-skill');

// Unit test
test.unit('processes data correctly', async (ctx) => {
  const result = await ctx.skill.process({ input: 'test' });
  ctx.expect(result).to.have.property('output');
  ctx.expect(result.output).to.equal('processed: test');
});

// Integration test  
test.integration('works with OpenClaw', async (ctx) => {
  const result = await ctx.runWithOpenClaw({
    skill: 'my-skill',
    input: { test: true }
  });
  ctx.expect(result.success).to.be.true;
});

// Security test
test.security('no network calls without permission', async (ctx) => {
  const calls = await ctx.monitorNetwork(() => {
    ctx.skill.run({});
  });
  ctx.expect(calls).to.be.empty;
});

// Run all tests
const report = await test.run();
console.log(report.summary);
```

## Test Types

### Unit Tests
```javascript
test.unit('extracts tickers from text', async (ctx) => {
  const skills = ctx.loadSkill('reddit-scraper');
  const tickers = skills.extractTickers('I love GME and AMC');
  
  ctx.expect(tickers).to.deep.equal(['GME', 'AMC']);
});
```

### Integration Tests  
```javascript
test.integration('saves to disk', async (ctx) => {
  const fs = ctx.mockFS();
  
  await ctx.skill.save({ data: 'test', path: '/tmp/test.txt' });
  
  ctx.expect(fs.read('/tmp/test.txt')).to.equal('test');
});
```

### Security Tests
```javascript
test.security('no shell injection', async (ctx) => {
  ctx.expect(() => {
    ctx.skill.exec('ls; rm -rf /');
  }).to.throw(SecurityError);
});
```

### Performance Tests
```javascript
test.performance('handles 1000 requests', async (ctx) => {
  const results = await ctx.benchmark({
    fn: () => ctx.skill.process({}),
    iterations: 1000,
    timeout: 5000
  });
  
  ctx.expect(results.avgLatency).to.be.below(100);
  ctx.expect(results.failures).to.equal(0);
});
```

## Assertions

```javascript
// Standard assertions
ctx.expect(value).to.equal(expected);
ctx.expect(value).to.be.true;
ctx.expect(value).to.be.a('string');
ctx.expect(array).to.have.length(5);
ctx.expect(obj).to.have.property('key');
ctx.expect(fn).to.throw(Error);

// Agent-specific
ctx.expect(skill).to.have.permissions(['file_read']);
ctx.expect(skill).to.not.accessNetwork();
ctx.expect(skill).to.declarerequirements();
```

## Environment Mocking

```javascript
test.unit('reads from env', async (ctx) => {
  // Mock environment
  ctx.env({
    API_KEY: 'test-key',
    DEBUG: 'true'
  });
  
  const result = await ctx.skill.init();
  ctx.expect(result.config.apiKey).to.equal('test-key');
});
```

## CI/CD Integration

```yaml
# .github/workflows/test.yml
name: Agent Tests
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: npm install -g @agent-toolkit/agent-test
      - run: agent-test --coverage --security-scan
      - run: agent-test report --format junit
```

## Report Formats

```bash
# Console (default)
agent-test

# JSON for programmatic use  
agent-test --format json > results.json

# JUnit for CI pipelines
agent-test --format junit > report.xml

# HTML for human review
agent-test --format html --output report/
```

## Report Example

```json
{
  "skill": "context-guard",
  "version": "1.2.0",
  "timestamp": "2026-01-31T14:00:00Z",
  "summary": {
    "total": 42,
    "passed": 40,
    "failed": 1,
    "skipped": 1,
    "duration": 15320
  },
  "coverage": {
    "lines": 0.87,
    "functions": 0.92,
    "branches": 0.78
  },
  "security": {
    "passed": true,
    "issues": [],
    "riskScore": 0.12
  },
  "performance": {
    "avgLatency": 45,
    "p95Latency": 120,
    "throughput": 892
  },
  "tests": [
    {
      "name": "detects compression",
      "type": "unit",
      "status": "passed",
      "duration": 12
    },
    {
      "name": "creates checkpoint on critical threshold",
      "type": "integration", 
      "status": "failed",
      "error": "Expected checkpoint but none created",
      "duration": 245
    }
  ]
}
```

## Philosophy

Untested code is broken code waiting to be found.

Testing isn't about catching bugs—it's about:
- Confidence to refactor
- Documentation by example  
- Regression prevention
- API contract enforcement
- Performance baselines

Every skill should have tests. Full stop.

---

*Ship with confidence. Test everything. 🧪🦞*
