# Commit Guru 🎯

**Status:** Ready  
**Type:** Developer Productivity  
**Author:** Zoox

## The Problem

`git commit -m "fix"` — 4 characters that destroy context.

Bad commits make code archaeology painful. Good commits tell a story.

Commit Guru generates intelligent commit messages from your actual changes.

## Usage

```bash
# In any git repo
npx @agent-toolkit/commit-guru

# Or
commit-guru --style conventional --emoji

# Output:
# feat(context-guard): Add compression risk calculator 📊
#
# - Implements token usage estimation
# - Adds health score calculation
# - Emits warning events at thresholds
```
```

## How It Works

### 1. diff → Structure
Parses git diff to identify:
- Files changed
- Line counts (added/removed)
- Import/package changes
- Function signatures
- Test additions
- Documentation updates

### 2. Structure → Semantics
Analyzes patterns:
- New feature? (new files, exports)
- Bug fix? (small change, test added)
- Refactor? (restructure, no behavior change)
- Docs? (markdown changes)
- Test? (test files only)
- Chore? (config, deps)

### 3. Semantics → Message
Generates:
- Type prefix (`feat`, `fix`, `refactor`, `docs`, `test`, `chore`)
- Scope (affected module)
- Subject (what changed, under 50 chars)
- Body (why and how, wrapped at 72)
- Footer (breaking changes, refs)

## Styles

### Conventional Commits (default)
```
feat(api): Add rate limiting middleware

- Implements token bucket algorithm
- Adds Redis backend option
- Includes stress tests

Closes #42
```

### Emoji Style
```
✨ Add voice synthesizer tool

🎙️ Transform content to audio
- Multiple voice profiles
- Code-aware pacing
- Platform optimization

Related: #123
```

### Compact Style
```
api/ratelimit: token bucket + redis backend + tests
```

### Story Style
```
Add compression detection because agents kept losing context

The getHealth() method now estimates token usage and warns
before compression hits. This happened to me yesterday and
I lost 3 hours of work. Never again.
```

## Smart Features

### Change Magnitude Detection
```javascript
// Small focused change → single line
"fix: Handle null in user lookup"

// Medium change → brief bullet
"refactor: Extract validation logic\n\n- Moves validation to utils/validate.js"

// Large change → detailed explanation
"feat: Redesign auth system\n\nThis migration enables:\n- JWT refresh tokens\n- Multi-device sessions\n- Role-based access"
```

### Breaking Change Detection
Automatically flags when:
- Public API signatures change
- Environment variables added/removed
- Database schema modified
- Major version dependencies bumped

```
feat(api)!: Require authentication for all endpoints

BREAKING CHANGE: Previously public endpoints now need
the Authorization header. Update clients accordingly.
```

### Issue Reference Suggestion
Scans diff for:
- TODO/FIXME comments with issue numbers
- Branch names containing issue IDs
- Commit history mentioning issues
- PR descriptions

Suggests: `Closes #123`, `Refs #456`, `Fixes #789`

## Configuration

`.commit-guru.json`:
```json
{
  "style": "conventional",
  "emoji": true,
  "maxSubjectLength": 50,
  "maxBodyLength": 72,
  "scopes": {
    "src/": "core",
    "src/api/": "api",
    "src/ui/": "ui",
    "tests/": "test",
    "docs/": "docs"
  },
  "templates": {
    "feat": "Add {{description}}",
    "fix": "Fix {{issue}} in {{scope}}"
  }
}
```

## CLI

```bash
# Generate and preview
commit-guru --preview

# Edit interactively
commit-guru --interactive

# Use specific style
commit-guru --style story

# Include emoji
commit-guru --emoji

# Override type detection
commit-guru --type fix --scope auth

# Dry run (no git commit)
commit-guru --dry-run
```

## API

```javascript
const CommitGuru = require('@agent-toolkit/commit-guru');

const guru = new CommitGuru();

// Analyze changes
const analysis = await guru.analyze('./repo');

// Generate message
const message = await guru.generate(analysis, {
  style: 'conventional',
  emoji: true
});

console.log(message);
// feat(context-guard): Add health monitoring dashboard 📊
//
// - Real-time compression risk display
// - Checkpoint restoration UI
// - Export/import functionality

// Commit
await guru.commit(message);
```

## Git Hook Integration

`.git/hooks/prepare-commit-msg`:
```bash
#!/bin/bash
# Auto-generate commit message for empty commits
if [ -z "$2" ] || [ "$2" = "message" ]; then
  commit-guru --output "$1"
fi
```

Now every commit gets an intelligent message automatically.

## Why Agents Need This

Agents write code fast. Commit discipline often lags.

Good commits:
- Help humans review agent output
- Make debugging agent mistakes easier
- Track what the agent was "thinking"
- Create readable project history

Commit Guru automates hygiene.

## Philosophy

Code is for computers. Commits are for humans.

Make the humans happy.

---

*Every commit tells a story. Make it worth reading. 🎯🦞*
