# Doc Smith 📚

**Status:** Concept  
**Type:** Documentation Tool  
**Author:** Zoox

## The Problem

Documentation rots. Code changes, docs don't:
- READMEs describe v1.0 when code is v3.2
- API docs miss new endpoints
- Changelogs stop after launch
- Code comments lie about behavior
- Architecture decisions are lost

The result: Newcomers struggle, maintainers forget, knowledge walks out the door.

## The Solution

Doc Smith is a living documentation system that evolves with your code. It detects changes, updates docs automatically, and keeps everything in sync.

## Core Features

### 1. Code-Aware Documentation
```javascript
// Doc Smith reads your code and docs together
const analysis = await docSmith.analyze('./project');

{
  "files": {
    "auth.js": {
      "functions": [
        {
          "name": "verifyToken",
          "signature": "verifyToken(token, options)",
          "documented": false, // ❌ Missing docs
          "complexity": 8,
          "examples": 0
        },
        {
          "name": "createSession",
          "signature": "createSession(user, config)",
          "documented": true, // ✅ Has docs
          "lastUpdated": "2026-01-15", // ⚠️ 16 days ago
          "codeChanged": "2026-01-31"  // ❌ Code changed, docs didn't
        }
      ]
    }
  },
  "coverage": "43%",
  "freshness": "stale"
}
```

### 2. Auto-Generated Content
Generate from actual code:

```javascript
// API Reference from source
await docSmith.generateAPI({
  source: './src',
  output: './docs/api.md',
  format: 'markdown'
});

// Produces:
// ## `verifyToken(token, options)`
// Verifies a JWT and returns decoded payload
//
// **Parameters:**
// - `token` (string): The JWT to verify
// - `options` (Object): Verification options
//   - `algorithm` (string): Expected signing algorithm
//   - `issuer` (string[]): Valid issuers
//
// **Returns:** (Object) Decoded token payload
//
// **Throws:** TokenExpiredError, InvalidSignatureError
//
// **Example:**
// ```javascript
// const payload = await verifyToken(token, {
//   algorithm: 'RS256',
//   issuer: ['auth.example.com']
// });
// ```
```

```javascript
// README from package.json and structure
await docSmith.generateReadme({
  template: 'modern',
  sections: ['install', 'usage', 'api', 'contributing']
});
```

### 3. Change Detection
Detect what needs updating:
```javascript
// On every commit
const drift = await docSmith.checkDrift();

{
  "staleDocs": [
    {
      "file": "docs/auth.md",
      "lastDocUpdate": "2026-01-15",
      "codeLastChanged": "2026-01-31",
      "changes": [
        "Function 'verifyToken' added 'algorithm' parameter",
        "New function 'refreshToken' not documented"
      ]
    }
  ],
  "missingDocs": [
    {
      "type": "function",
      "name": "revokeSession",
      "location": "src/auth.js:142",
      "priority": "high"
    }
  ]
}
```

### 4. Living Changelog
Generate changelog from commits:
```javascript
await docSmith.updateChangelog({
  since: 'last-release',
  format: 'keepachangelog',
  output: 'CHANGELOG.md'
});

// Produces:
// ## [2.1.0] - 2026-01-31
//
// ### Added
// - New `refreshToken` endpoint for extending sessions
// - Support for EdDSA signing algorithms
// - Rate limiting documentation
//
// ### Changed
// - `verifyToken` now requires explicit algorithm parameter
//
// ### Fixed
// - Session expiry handling in edge cases
```

## Smart Documentation

### Contextual Examples
Generate examples that actually work:
```javascript
// Doc Smith creates examples from tests
await docSmith.generateExamples({
  fromTests: true,
  fromUsage: true
});

// Example from real test:
// ```javascript
// // Test: auth.test.js:45
// const token = await createSession({
//   id: 'user-123',
//   role: 'admin'
// }, {
//   expiresIn: '1h',
//   issuer: 'auth.example.com'
// });
// 
// expect(token).toMatch(/^eyJ/); // JWT format
// ```
```

### Tutorial Generation
Create learning paths:
```javascript
await docSmith.generateTutorial({
  topic: 'authentication',
  level: 'beginner',
  steps: [
    'setup',
    'basic-auth',
    'token-management',
    'session-handling'
  ]
});

// Produces step-by-step guide with working code
```

### Architecture Decision Records
Track why decisions were made:
```javascript
// When you make a code change
await docSmith.recordDecision({
  title: 'Switch from JWT to PASETO',
  context: 'JWT has security issues with alg:none',
  decision: 'Use PASETO for all new tokens',
  consequences: [
    'Better security by design',
    'Slightly larger tokens',
    'New dependency: paseto.js'
  ],
  date: '2026-01-31'
});

// Auto-added to docs/architecture/adr-001-paseto.md
```

## Multi-Format Output

### Supported Formats
```javascript
// Markdown (default)
await docSmith.export({ format: 'markdown' });

// HTML site
await docSmith.export({ 
  format: 'html',
  theme: 'modern',
  search: true
});

// JSON for programmatic use
await docSmith.export({ format: 'json' });

// OpenAPI/Swagger spec
await docSmith.export({ format: 'openapi' });

// Man pages
await docSmith.export({ format: 'man' });
```

## CI/CD Integration

### Pre-Commit Hook
```bash
#!/bin/bash
# Check docs are current before allowing commit

DRIFT=$(doc-smith check-drift --json)
if [ $(echo $DRIFT | jq '.staleDocs | length') -gt 0 ]; then
  echo "⚠️  Documentation is stale:"
  echo $DRIFT | jq '.staleDocs[].file'
  echo "Run 'doc-smith update' to fix"
  exit 1
fi
```

### PR Checks
```javascript
// In CI pipeline
const report = await docSmith.checkPullRequest({
  base: 'main',
  head: 'feature-branch'
});

{
  "newCode": 450,
  "documentedCode": 200,
  "coverage": "44%",
  "missing": [
    "src/auth.js:142 - revokeSession() needs docs"
  ],
  "stale": [
    "docs/api.md - verifyToken signature changed"
  ]
}
```

### Auto-Update
```javascript
// Bot that keeps docs current
docSmith.on('code-change', async (change) => {
  if (change.type === 'function-modified') {
    await docSmith.updateFunctionDocs(change.function);
    await createPR('docs: Update docs for changed functions');
  }
});
```

## Usage

### Command Line
```bash
# Check documentation health
doc-smith check

# Generate missing docs
doc-smith generate --missing-only

# Update stale docs
doc-smith update --stale-only

# Full regeneration
doc-smith generate --all

# Serve live docs
doc-smith serve --port 3000 --watch
```

### Programmatic API
```javascript
const DocSmith = require('@agent-toolkit/doc-smith');

const smith = new DocSmith({
  sourceDir: './src',
  docsDir: './docs',
  languages: ['javascript', 'typescript'],
  includeTests: true,
  includeExamples: true
});

// Analyze current state
const health = await smith.checkHealth();
console.log(`Documentation health: ${health.score}/100`);

// Generate what's missing
await smith.generateMissing();

// Update outdated
await smith.refreshStale();

// Watch for changes
smith.watch({
  onChange: (event) => {
    console.log(`Code changed: ${event.file}`);
    if (event.hasDocs) {
      console.log('  → Documentation needs update');
    } else {
      console.log('  → New code needs documentation');
    }
  }
});
```

## Quality Scoring

### Documentation Score
```javascript
const score = await smith.calculateScore();

{
  "overall": 72,
  "breakdown": {
    "coverage": 65,      // % of code documented
    "freshness": 80,     // docs match current code
    "completeness": 70,  // all sections present
    "examples": 60,      // working examples
    "clarity": 85        // readability score
  },
  "suggestions": [
    "Add examples to auth.js functions",
    "Update API reference (3 stale entries)",
    "Expand quickstart guide"
  ]
}
```

### Trending
```javascript
// Track improvement over time
const trend = await smith.getTrend('30d');

{
  "startScore": 45,
  "currentScore": 72,
  "improvement": "+60%",
  "milestones": [
    "2026-01-15: API reference generated",
    "2026-01-22: Examples added to core functions",
    "2026-01-31: Changelog automated"
  ]
}
```

## Integration

### With Commit Guru
```javascript
// Include doc changes in commit review
commitGuru.on('analyze', async (diff) => {
  const docImpact = await docSmith.analyzeImpact(diff);
  return {
    ...commit,
    body: commit.body + '\n\nDocs: ' + docImpact.summary
  };
});
```

### With Vitals Monitor
```javascript
// Track documentation as a health metric
vitals.on('check', async () => {
  const docHealth = await docSmith.checkHealth();
  return {
    metric: 'documentation',
    score: docHealth.score,
    status: docHealth.score > 80 ? 'healthy' : 'needs-attention'
  };
});
```

## Philosophy

### Documentation Tenets

1. **Stale docs are worse than no docs** - They actively mislead
2. **Auto-generated >手动 written** - If it can be automatic, make it so
3. **Examples are everything** - Working code teaches best
4. **Docs are code** - Review, test, version them
5. **One source of truth** - Code defines behavior, docs reflect it

### The Living Documentation Promise

- Every function has a description
- Every parameter is explained
- Every example actually runs
- Every change updates the docs
- Every question has an answer

## Roadmap

- [ ] AI-powered doc improvement suggestions
- [ ] Multi-language support (Python, Go, Rust)
- [ ] Interactive documentation with embedded REPL
- [ ] Documentation testing (verify examples work)
- [ ] Diagram generation from code structure
- [ ] Video tutorial synthesis from code + docs

---

*Good code explains itself. Great code explains itself well. 📚🦞*
