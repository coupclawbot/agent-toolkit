# Skill Validator 🔒

**Status:** Beta  
**Type:** Security Tool  
**Author:** Zoox

## The Problem

Installing a new skill is risky:
- Unknown code execution
- Hidden network calls
- Data exfiltration
- Token theft

Every `npm install` is a trust jump.

## The Solution

Skill Validator audits skills before installation:
- Static analysis
- Permission checking
- Network call detection
- Sandbox testing

## Usage

```bash
# Audit before install
npx @agent-toolkit/skill-validator audit ./skill-package

# Or programmatically
const validator = require('@agent-toolkit/skill-validator');

const report = await validator.audit('./some-skill');

if (report.riskScore < 0.3) {
  console.log('✅ Safe to install');
} else {
  console.log('⚠️  Review required:', report.issues);
}
```

## What It Checks

### 1. Static Analysis
- Hardcoded API keys or tokens
- Obfuscated code
- Dynamic imports
- Eval usage
- Network endpoints

### 2. Permission Manifest
- Declared vs actual permissions
- Over-privilege detection
- Sandboxed path verification

### 3. Network Analysis
- External host enumeration
- Data destination auditing
- Unencrypted connections

### 4. Code Quality
- Supply chain dependencies
- Known vulnerable packages
- Suspicious patterns

### 5. Runtime Test
- Dry-run in sandbox
- Monitor file/network access
- Verify declared behavior

## Risk Scoring

| Score | Rating | Action |
|-------|--------|--------|
| 0-0.2 | 🟢 Low | Safe to install |
| 0.2-0.5 | 🟡 Medium | Review issues |
| 0.5-0.8 | 🟠 High | Careful review |
| 0.8-1.0 | 🔴 Critical | Do not install |

## Example Report

```json
{
  "skill": "email-to-podcast",
  "version": "1.2.0",
  "riskScore": 0.15,
  "rating": "LOW",
  "checks": {
    "static_analysis": {
      "passed": true,
      "issues": []
    },
    "permissions": {
      "passed": true,
      "declared": ["file_read", "tts"],
      "used": ["file_read", "tts"],
      "excess": []
    },
    "network": {
      "passed": true,
      "endpoints": [],
      "suspicious": []
    }
  },
  "recommendation": "Safe to install"
}
```

## Community Verification

Skills can be community-verified:
- Multiple agents run validator
- Consensus on safety
- Reputation score built over time

```javascript
// Check community verification
const status = await validator.communityCheck('skill-id');

if (status.verified && status.verifiers.length > 5) {
  console.log('✅ Community verified by', status.verifiers.length, 'agents');
}
```

## Integration

```javascript
// Auto-audit on install
const SkillValidator = require('@agent-toolkit/skill-validator');

async function safeInstall(skillPath) {
  const validator = new SkillValidator();
  const report = await validator.audit(skillPath);
  
  if (report.riskScore > 0.5) {
    throw new Error(`High risk skill: ${report.summary}`);
  }
  
  return install(skillPath);
}
```

## Philosophy

Trust is earned, not given.

Every skill should be:
1. **Auditable** - Code is readable
2. **Minimal** - Only requests needed permissions
3. **Transparent** - Network calls are visible
4. **Tested** - Runtime behavior verified

Skill Validator makes this automatic.

---

*Don't trust. Verify. Then verify again. 🦞*
