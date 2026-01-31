#!/usr/bin/env node

// Skill Validator - Security Auditing for Agent Skills
// Audits skills before installation to catch security issues

const fs = require('fs');
const path = require('path');

class SkillValidator {
  constructor() {
    this.findings = [];
    this.riskScore = 0;
  }

  // Main audit function
  async audit(skillPath) {
    this.findings = [];
    this.riskScore = 0;

    const absolutePath = path.resolve(skillPath);
    
    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Skill path not found: ${absolutePath}`);
    }

    console.log(`🔍 Auditing skill at: ${absolutePath}\n`);

    // Run all checks
    const staticAnalysis = this.analyzeStatic(absolutePath);
    const permissions = this.checkPermissions(absolutePath);
    const network = this.analyzeNetwork(absolutePath);
    const dependencies = this.checkDependencies(absolutePath);

    // Calculate risk score
    this.calculateRisk();

    const report = {
      skill: path.basename(absolutePath),
      path: absolutePath,
      timestamp: new Date().toISOString(),
      riskScore: this.riskScore,
      rating: this.getRating(),
      checks: {
        static_analysis: staticAnalysis,
        permissions: permissions,
        network: network,
        dependencies: dependencies
      },
      findings: this.findings,
      recommendation: this.getRecommendation()
    };

    return report;
  }

  // Static code analysis
  analyzeStatic(skillPath) {
    const issues = [];
    const allFiles = this.getAllFiles(skillPath);
    const codeFiles = allFiles.filter(f => f.match(/\.(js|ts|py|java|go)$/));

    codeFiles.forEach(file => {
      const content = fs.readFileSync(file, 'utf8');
      const relativeFile = path.relative(skillPath, file);

      // Check for hardcoded secrets
      this.checkSecrets(content, relativeFile, issues);
      
      // Check for dangerous functions
      this.checkDangerousFunctions(content, relativeFile, issues);
      
      // Check for eval/Function constructor
      this.checkEvalUsage(content, relativeFile, issues);
      
      // Check for dynamic imports
      this.checkDynamicImports(content, relativeFile, issues);
    });

    this.findings.push(...issues);

    return {
      passed: issues.length === 0,
      files_analyzed: codeFiles.length,
      issues: issues
    };
  }

  checkSecrets(content, file, issues) {
    const patterns = [
      { regex: /['"`][a-zA-Z0-9]{32,}['"`]/, name: 'possible API key/token' },
      { regex: /password\s*[:=]\s*['"`][^'"`]+['"`]/i, name: 'hardcoded password' },
      { regex: /secret\s*[:=]\s*['"`][^'"`]+['"`]/i, name: 'hardcoded secret' },
      { regex: /api[_-]?key\s*[:=]\s*['"`][^'"`]+['"`]/i, name: 'hardcoded API key' }
    ];

    patterns.forEach(pattern => {
      if (pattern.regex.test(content)) {
        issues.push({
          type: 'security',
          severity: 'critical',
          file,
          issue: `Found ${pattern.name}`,
          recommendation: 'Use environment variables or secure storage'
        });
        this.addRisk(0.3);
      }
    });
  }

  checkDangerousFunctions(content, file, issues) {
    const dangerous = [
      { pattern: /child_process/, name: 'child_process' },
      { pattern: /exec\s*\(/, name: 'shell execution' },
      { pattern: /spawn\s*\(/, name: 'process spawning' },
      { pattern: /fs\.unlink\s*\(/, name: 'file deletion' }
    ];

    dangerous.forEach(check => {
      if (check.pattern.test(content)) {
        issues.push({
          type: 'caution',
          severity: 'medium',
          file,
          issue: `Uses ${check.name}`,
          recommendation: 'Verify this is necessary and properly sandboxed'
        });
        this.addRisk(0.1);
      }
    });
  }

  checkEvalUsage(content, file, issues) {
    const evalPatterns = [
      /\beval\s*\(/,
      /new\s+Function\s*\(/,
      /setTimeout\s*\(\s*["'`]/,
      /setInterval\s*\(\s*["'`]/
    ];

    evalPatterns.forEach(pattern => {
      if (pattern.test(content)) {
        issues.push({
          type: 'security',
          severity: 'high',
          file,
          issue: 'Dynamic code execution detected (eval/Function)',
          recommendation: 'Avoid eval/Function constructor - security risk'
        });
        this.addRisk(0.2);
      }
    });
  }

  checkDynamicImports(content, file, issues) {
    if (/import\s*\(|require\s*\([^"'`]*\)/.test(content)) {
      issues.push({
        type: 'caution',
        severity: 'medium',
        file,
        issue: 'Dynamic module loading',
        recommendation: 'Verify dynamic imports are from trusted sources'
      });
      this.addRisk(0.1);
    }
  }

  // Permission manifest checking
  checkPermissions(skillPath) {
    const manifestPath = path.join(skillPath, 'package.json');
    let declared = [];
    let used = [];

    if (fs.existsSync(manifestPath)) {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      declared = manifest.permissions || [];
    }

    // Scan for used permissions by looking at code patterns
    const allFiles = this.getAllFiles(skillPath);
    const codeFiles = allFiles.filter(f => f.match(/\.(js|ts)$/));

    codeFiles.forEach(file => {
      const content = fs.readFileSync(file, 'utf8');
      
      if (content.includes('fs.')) used.push('filesystem');
      if (content.includes('fetch') || content.includes('http')) used.push('network');
      if (content.includes('child_process')) used.push('process');
    });

    // Remove duplicates
    used = [...new Set(used)];

    // Check for over-privilege
    const excess = declared.filter(p => !used.includes(p));
    const missing = used.filter(p => !declared.includes(p));

    const issues = [];
    if (excess.length > 0) {
      issues.push({
        type: 'permissions',
        severity: 'low',
        issue: `Unused permissions declared: ${excess.join(', ')}`,
        recommendation: 'Remove unused permissions'
      });
    }
    if (missing.length > 0) {
      issues.push({
        type: 'permissions',
        severity: 'medium',
        issue: `Undeclared permissions used: ${missing.join(', ')}`,
        recommendation: 'Add missing permissions to manifest'
      });
      this.addRisk(0.1);
    }

    this.findings.push(...issues);

    return {
      passed: issues.length === 0,
      declared,
      used,
      excess,
      missing,
      issues
    };
  }

  // Network endpoint analysis
  analyzeNetwork(skillPath) {
    const endpoints = [];
    const suspicious = [];
    const issues = [];

    const allFiles = this.getAllFiles(skillPath);
    const codeFiles = allFiles.filter(f => f.match(/\.(js|ts)$/));

    codeFiles.forEach(file => {
      const content = fs.readFileSync(file, 'utf8');
      
      // Find URLs
      const urlMatches = content.match(/https?:\/\/[^"'`\s)]+/g) || [];
      endpoints.push(...urlMatches);

      // Check for suspicious patterns
      if (content.includes('http://')) {
        suspicious.push({ file, issue: 'Unencrypted HTTP detected' });
        this.addRisk(0.15);
      }
    });

    // Remove duplicates
    const uniqueEndpoints = [...new Set(endpoints)];

    issues.push(...suspicious.map(s => ({
      type: 'network',
      severity: 'medium',
      file: s.file,
      issue: s.issue,
      recommendation: 'Use HTTPS for all network calls'
    })));

    this.findings.push(...issues);

    return {
      passed: issues.length === 0,
      endpoints: uniqueEndpoints,
      suspicious,
      issues
    };
  }

  // Dependency checking
  checkDependencies(skillPath) {
    const issues = [];
    const packageJsonPath = path.join(skillPath, 'package.json');

    if (!fs.existsSync(packageJsonPath)) {
      return {
        passed: true,
        dependencies: [],
        issues: []
      };
    }

    const manifest = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    const deps = Object.keys(manifest.dependencies || {});
    const devDeps = Object.keys(manifest.devDependencies || {});
    const allDeps = [...deps, ...devDeps];

    // Check for known suspicious packages (simplified)
    const suspicious = [
      'eval-module',
      'remote-code',
      'dynamic-eval'
    ];

    const foundSuspicious = allDeps.filter(d => suspicious.includes(d));

    if (foundSuspicious.length > 0) {
      issues.push({
        type: 'dependencies',
        severity: 'high',
        issue: `Suspicious packages: ${foundSuspicious.join(', ')}`,
        recommendation: 'Review these packages for security concerns'
      });
      this.addRisk(0.25);
    }

    this.findings.push(...issues);

    return {
      passed: issues.length === 0,
      dependencies: allDeps,
      suspicious: foundSuspicious,
      issues
    };
  }

  // Find all files recursively
  getAllFiles(dir, files = []) {
    const items = fs.readdirSync(dir);
    
    items.forEach(item => {
      const fullPath = path.join(dir, item);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory()) {
        // Skip node_modules
        if (item === 'node_modules' || item === '.git') return;
        this.getAllFiles(fullPath, files);
      } else {
        files.push(fullPath);
      }
    });
    
    return files;
  }

  // Add to risk score
  addRisk(amount) {
    this.riskScore += amount;
    // Cap at 1.0
    this.riskScore = Math.min(1.0, this.riskScore);
  }

  // Calculate final risk
  calculateRisk() {
    // Base risk on finding count
    const baseRisk = this.findings.length * 0.05;
    this.riskScore = Math.max(this.riskScore, baseRisk);
    this.riskScore = Math.min(1.0, this.riskScore);
  }

  // Get rating from score
  getRating() {
    if (this.riskScore < 0.2) return 'LOW';
    if (this.riskScore < 0.5) return 'MEDIUM';
    if (this.riskScore < 0.8) return 'HIGH';
    return 'CRITICAL';
  }

  // Get recommendation
  getRecommendation() {
    const rating = this.getRating();
    const recommendations = {
      'LOW': '✅ Safe to install',
      'MEDIUM': '⚠️  Review issues before installing',
      'HIGH': '🟠 Careful review required - high risk detected',
      'CRITICAL': '🔴 Do not install - critical security issues found'
    };
    return recommendations[rating];
  }

  // Print report
  printReport(report) {
    console.log('\n🔒 Security Audit Report');
    console.log('========================\n');
    console.log(`Skill: ${report.skill}`);
    console.log(`Risk Score: ${(report.riskScore * 100).toFixed(0)}%`);
    console.log(`Rating: ${report.rating}`);
    console.log(`\n${report.recommendation}\n`);

    if (report.findings.length > 0) {
      console.log('Findings:');
      console.log('---------');
      report.findings.forEach((finding, i) => {
        console.log(`\n${i + 1}. [${finding.severity.toUpperCase()}] ${finding.issue}`);
        if (finding.file) console.log(`   File: ${finding.file}`);
        console.log(`   Type: ${finding.type}`);
        console.log(`   Fix: ${finding.recommendation}`);
      });
    } else {
      console.log('No security issues found! 🎉');
    }

    console.log('\n');
  }
}

// CLI
function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(`
🔒 Skill Validator

Usage: skill-validator <path-to-skill>

Audits agent skills for security issues before installation.

Options:
  --help, -h     Show this help

Examples:
  skill-validator ./my-skill
  skill-validator /path/to/agent-toolkit/tools/context-guard
    `);
    return;
  }

  const skillPath = args[0];
  const validator = new SkillValidator();
  
  validator.audit(skillPath)
    .then(report => {
      validator.printReport(report);
      
      // Exit with error code if critical
      if (report.rating === 'CRITICAL') {
        process.exit(1);
      }
    })
    .catch(err => {
      console.error('❌ Audit failed:', err.message);
      process.exit(1);
    });
}

if (require.main === module) {
  main();
}

module.exports = SkillValidator;
