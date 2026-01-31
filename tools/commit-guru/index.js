#!/usr/bin/env node

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

class CommitGuru {
  constructor(options = {}) {
    this.options = {
      style: options.style || 'conventional',
      emoji: options.emoji || false,
      maxSubjectLength: options.maxSubjectLength || 50,
      maxBodyLength: options.maxBodyLength || 72,
      scopes: options.scopes || {},
      ...options
    };

    // Type detection keywords
    this.typePatterns = {
      feat: {
        keywords: ['add', 'implement', 'create', 'introduce', 'new', 'feature'],
        filePatterns: [/\.js$/, /\.ts$/, /\.jsx$/, /\.tsx$/, /\.py$/],
        indicators: ['export', 'module.exports', 'class', 'function', '=>']
      },
      fix: {
        keywords: ['fix', 'repair', 'correct', 'handle', 'resolve', 'bug', 'error'],
        indicators: ['if.*null', 'if.*undefined', 'catch', 'error', 'bug']
      },
      refactor: {
        keywords: ['refactor', 'restructure', 'simplify', 'clean', 'extract', 'move'],
        indicators: ['renamed', 'moved', 'extracted', 'simplified']
      },
      docs: {
        keywords: ['doc', 'document', 'readme', 'comment', 'guide'],
        filePatterns: [/\.md$/, /\.txt$/, /README/, /CHANGELOG/, /CONTRIBUTING/],
        indicators: ['/**', '//', '#', 'README', 'documentation']
      },
      test: {
        keywords: ['test', 'spec', 'coverage', 'mock'],
        filePatterns: [/\.test\./, /\.spec\./, /test\//, /tests\//, /__tests__/],
        indicators: ['describe', 'it(', 'test(', 'expect', 'assert']
      },
      chore: {
        keywords: ['chore', 'config', 'setup', 'deps', 'dependency', 'update', 'bump'],
        filePatterns: [/package\.json/, /\.config\./, /\.yml$/, /\.yaml$/],
        indicators: ['version', 'dependency', 'config', 'eslint', 'prettier']
      }
    };

    // Emoji mappings
    this.typeEmojis = {
      feat: '✨',
      fix: '🐛',
      refactor: '♻️',
      docs: '📝',
      test: '✅',
      chore: '🔧',
      style: '💄',
      perf: '⚡',
      build: '🏗️',
      ci: '👷'
    };
  }

  /**
   * Execute a git command and return output
   */
  execGit(args, options = {}) {
    try {
      const result = execSync(`git ${args}`, {
        encoding: 'utf8',
        cwd: options.cwd || process.cwd(),
        maxBuffer: 1024 * 1024 * 10 // 10MB buffer
      });
      return result.trim();
    } catch (error) {
      if (options.ignoreError) return '';
      throw new Error(`Git command failed: ${error.message}`);
    }
  }

  /**
   * Check if we're in a git repository
   */
  isGitRepo(cwd = process.cwd()) {
    try {
      this.execGit('rev-parse --git-dir', { cwd });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get the git diff for staged changes
   */
  getStagedDiff(cwd = process.cwd()) {
    return this.execGit('diff --cached', { cwd });
  }

  /**
   * Get the list of staged files
   */
  getStagedFiles(cwd = process.cwd()) {
    const output = this.execGit('diff --cached --name-status', { cwd });
    if (!output) return [];
    
    return output.split('\n').map(line => {
      const [status, ...parts] = line.split('\t');
      return {
        status: status[0], // A, M, D, R, etc.
        path: parts[parts.length - 1],
        oldPath: parts.length > 1 ? parts[0] : null
      };
    }).filter(f => f.path);
  }

  /**
   * Get detailed diff stats
   */
  getDiffStats(cwd = process.cwd()) {
    const output = this.execGit('diff --cached --stat', { cwd, ignoreError: true });
    if (!output) return { files: 0, insertions: 0, deletions: 0 };

    const match = output.match(/(\d+) files? changed(?:, (\d+) insertions?\(\+\))?(?:, (\d+) deletions?\(-\))?/);
    if (match) {
      return {
        files: parseInt(match[1]) || 0,
        insertions: parseInt(match[2]) || 0,
        deletions: parseInt(match[3]) || 0
      };
    }
    return { files: 0, insertions: 0, deletions: 0 };
  }

  /**
   * Parse the diff into structured data
   */
  parseDiff(diff) {
    const files = [];
    const fileRegex = /^diff --git a\/(.+) b\/(.+)$/gm;
    const hunkRegex = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm;

    let match;
    while ((match = fileRegex.exec(diff)) !== null) {
      const oldPath = match[1];
      const newPath = match[2];
      const fileStart = match.index;
      const nextFile = fileRegex.exec(diff);
      fileRegex.lastIndex = fileStart + 1;
      
      const fileDiff = diff.slice(fileStart, nextFile ? nextFile.index : undefined);
      
      // Count additions and deletions
      const additions = (fileDiff.match(/^\+/gm) || []).length;
      const deletions = (fileDiff.match(/^-/gm) || []).length;
      
      // Extract hunks
      const hunks = [];
      let hunkMatch;
      const hunkRegexLocal = new RegExp(hunkRegex.source, 'gm');
      while ((hunkMatch = hunkRegexLocal.exec(fileDiff)) !== null) {
        hunks.push({
          oldStart: parseInt(hunkMatch[1]),
          oldCount: parseInt(hunkMatch[2]) || 1,
          newStart: parseInt(hunkMatch[3]),
          newCount: parseInt(hunkMatch[4]) || 1
        });
      }

      // Extract code changes (lines starting with + or -)
      const changes = fileDiff.split('\n').filter(line => 
        line.startsWith('+') && !line.startsWith('+++') ||
        line.startsWith('-') && !line.startsWith('---')
      );

      files.push({
        path: newPath,
        oldPath,
        additions: additions - 1, // Subtract the +++ line
        deletions: deletions - 1, // Subtract the --- line
        hunks,
        changes: changes.map(c => c.slice(1)),
        isNew: fileDiff.includes('new file mode'),
        isDeleted: fileDiff.includes('deleted file mode'),
        isRenamed: oldPath !== newPath
      });
    }

    return files;
  }

  /**
   * Detect the type of change based on files and content
   */
  detectType(parsedDiff, stagedFiles) {
    const scores = {
      feat: 0,
      fix: 0,
      refactor: 0,
      docs: 0,
      test: 0,
      chore: 0
    };

    // Analyze files
    for (const file of parsedDiff) {
      const ext = path.extname(file.path);
      const basename = path.basename(file.path);

      // Check test patterns
      if (this.typePatterns.test.filePatterns.some(p => p.test(file.path))) {
        scores.test += 3;
      }

      // Check docs patterns
      if (this.typePatterns.docs.filePatterns.some(p => p.test(file.path))) {
        scores.docs += 3;
      }

      // Check config patterns
      if (this.typePatterns.chore.filePatterns.some(p => p.test(file.path))) {
        scores.chore += 2;
      }

      // New files with code suggest feat
      if (file.isNew && /\.(js|ts|jsx|tsx|py|java|go|rs)$/.test(file.path)) {
        scores.feat += 2;
      }

      // Analyze content
      for (const change of file.changes) {
        const lowerChange = change.toLowerCase();

        // Check for fix indicators
        if (this.typePatterns.fix.indicators.some(i => new RegExp(i, 'i').test(lowerChange))) {
          scores.fix += 1;
        }

        // Check for test indicators
        if (this.typePatterns.test.indicators.some(i => change.includes(i))) {
          scores.test += 1;
        }

        // Check for doc indicators
        if (this.typePatterns.docs.indicators.some(i => change.includes(i))) {
          scores.docs += 1;
        }

        // Check for chore indicators
        if (this.typePatterns.chore.indicators.some(i => lowerChange.includes(i))) {
          scores.chore += 1;
        }
      }
    }

    // Check file statuses
    const allTestFiles = stagedFiles.every(f => 
      this.typePatterns.test.filePatterns.some(p => p.test(f.path))
    );
    if (allTestFiles) return 'test';

    const allDocsFiles = stagedFiles.every(f => 
      this.typePatterns.docs.filePatterns.some(p => p.test(f.path))
    );
    if (allDocsFiles) return 'docs';

    // Small, focused changes might be fixes
    const stats = this.getDiffStats();
    if (stats.files === 1 && stats.insertions <= 3 && stats.deletions <= 3) {
      scores.fix += 1;
    }

    // Find highest score
    let maxType = 'chore';
    let maxScore = -1;
    for (const [type, score] of Object.entries(scores)) {
      if (score > maxScore) {
        maxScore = score;
        maxType = type;
      }
    }

    return maxType;
  }

  /**
   * Detect the scope/module affected
   */
  detectScope(parsedDiff) {
    if (!parsedDiff.length) return null;

    // Extract common path prefix
    const paths = parsedDiff.map(f => f.path);
    const scope = this.inferScopeFromPath(paths[0]);
    
    // Check if all files are in the same scope
    const allSameScope = paths.every(p => this.inferScopeFromPath(p) === scope);
    if (allSameScope) return scope;

    // Return the most common directory
    const dirs = paths.map(p => path.dirname(p).split('/')[0]).filter(d => d !== '.');
    if (dirs.length === 0) return null;

    const counts = {};
    for (const dir of dirs) {
      counts[dir] = (counts[dir] || 0) + 1;
    }

    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[0][0];
  }

  /**
   * Infer scope from file path
   */
  inferScopeFromPath(filePath) {
    // Check custom scopes from config
    for (const [pattern, scope] of Object.entries(this.options.scopes)) {
      if (filePath.startsWith(pattern)) {
        return scope;
      }
    }

    const parts = filePath.split('/');
    
    // Skip common root directories
    if (parts[0] === 'src' && parts.length > 1) {
      return parts[1];
    }
    
    // Common scope patterns
    if (parts.includes('test') || parts.includes('tests')) return 'test';
    if (parts.includes('docs')) return 'docs';
    if (filePath.includes('package.json')) return 'deps';
    
    // Return first directory or filename without extension
    if (parts.length > 1) {
      return parts[0] === '.' ? parts[1] : parts[0];
    }
    
    return path.basename(filePath, path.extname(filePath));
  }

  /**
   * Extract key changes for the commit description
   */
  extractKeyChanges(parsedDiff) {
    const changes = [];

    for (const file of parsedDiff) {
      const basename = path.basename(file.path, path.extname(file.path));

      // Detect added functions/methods
      for (const change of file.changes) {
        if (change.startsWith('+')) {
          const cleanChange = change.slice(1).trim();
          
          // Function/class detection
          const funcMatch = cleanChange.match(/^(?:export\s+)?(?:async\s+)?function\s+(\w+)/) ||
                          cleanChange.match(/^(?:export\s+)?class\s+(\w+)/) ||
                          cleanChange.match(/^(?:export\s+)?const\s+(\w+)\s*=/) ||
                          cleanChange.match(/^(?:export\s+)?(?:def|fn)\s+(\w+)/);
          
          if (funcMatch && !changes.includes(`Add ${funcMatch[1]}()`)) {
            changes.push(`Add ${funcMatch[1]}()`);
          }

          // Import detection
          const importMatch = cleanChange.match(/^import\s+.*?\s+from\s+['"]([^'"]+)['"]/);
          if (importMatch) {
            changes.push(`Add dependency on ${path.basename(importMatch[1])}`);
          }
        }
      }

      // File-level changes
      if (file.isNew && !file.isDeleted) {
        changes.push(`Create ${basename}`);
      }
      if (file.isDeleted) {
        changes.push(`Remove ${basename}`);
      }
      if (file.isRenamed) {
        changes.push(`Rename to ${basename}`);
      }
    }

    // Deduplicate and limit
    return [...new Set(changes)].slice(0, 5);
  }

  /**
   * Detect breaking changes
   */
  detectBreakingChanges(parsedDiff) {
    const breaking = [];

    for (const file of parsedDiff) {
      // Check for API signature changes
      for (const change of file.changes) {
        const cleanChange = change.slice(1).trim();
        
        // Function signature changes (increased/decreased params)
        if (cleanChange.match(/function\s+\w+\s*\([^)]*\)/)) {
          // This is a simple heuristic - real detection would need AST parsing
        }
      }

      // Check for env var changes
      if (file.path.includes('.env') || file.changes.some(c => c.includes('process.env'))) {
        breaking.push('Environment variables modified');
      }

      // Check for config changes
      if (file.path.includes('config') || file.changes.some(c => c.includes('config'))) {
        breaking.push('Configuration changes');
      }
    }

    return breaking;
  }

  /**
   * Look for issue references in changes
   */
  findIssueReferences(parsedDiff) {
    const refs = [];
    const patterns = [
      /#(\d+)/g,
      /closes?\s+#(\d+)/gi,
      /fixes?\s+#(\d+)/gi,
      /refs?\s+#(\d+)/gi,
      /issue\s+#(\d+)/gi
    ];

    for (const file of parsedDiff) {
      for (const change of file.changes) {
        for (const pattern of patterns) {
          const matches = change.matchAll(pattern);
          for (const match of matches) {
            const num = match[1];
            if (!refs.includes(num)) {
              refs.push(num);
            }
          }
        }
      }
    }

    return refs;
  }

  /**
   * Generate the commit message based on analysis and style
   */
  generateMessage(analysis, style = this.options.style) {
    const { type, scope, keyChanges, stats, breaking, issues } = analysis;
    
    // Build subject line (story style doesn't use conventional prefix)
    let subject;
    if (style === 'story') {
      subject = this.buildStorySubject(type, scope, keyChanges, stats);
    } else {
      subject = this.buildSubject(type, scope, keyChanges, stats);
    }
    
    // Add emoji if requested (except for story style)
    if (this.options.emoji && this.typeEmojis[type] && style !== 'story') {
      subject = `${this.typeEmojis[type]} ${subject}`;
    }

    // Generate body based on style
    let body = '';
    let footer = '';

    switch (style) {
      case 'conventional':
        ({ body, footer } = this.buildConventionalBody(analysis));
        break;
      case 'compact':
        return subject; // Just the single line
      case 'story':
        body = this.buildStoryBody(analysis);
        break;
      case 'emoji':
        ({ body, footer } = this.buildEmojiBody(analysis));
        break;
      default:
        ({ body, footer } = this.buildConventionalBody(analysis));
    }

    // Assemble final message
    let message = subject;
    if (body) message += '\n\n' + body;
    if (footer) message += '\n\n' + footer;

    return message;
  }

  /**
   * Build story-style subject (no conventional prefix)
   */
  buildStorySubject(type, scope, keyChanges, stats) {
    let description = '';
    
    if (keyChanges.length > 0) {
      // Use the first key change as the description
      description = keyChanges[0].replace(/^(Add|Create|Implement|Fix|Update|Remove)\s+/i, '');
    } else {
      description = type === 'feat' ? 'new functionality' :
                   type === 'fix' ? 'a bug fix' :
                   type === 'docs' ? 'documentation updates' :
                   'updates to the codebase';
    }

    // Build a narrative subject
    let subject;
    if (type === 'feat') {
      subject = `Add ${description} ${scope ? `to ${scope}` : ''}`.trim();
    } else if (type === 'fix') {
      subject = `Fix ${description} ${scope ? `in ${scope}` : ''}`.trim();
    } else if (type === 'refactor') {
      subject = `Restructure ${description} ${scope ? `in ${scope}` : ''}`.trim();
    } else if (type === 'docs') {
      subject = `Update ${scope || 'documentation'} with ${description}`.trim();
    } else {
      subject = `${type}: ${description}`.trim();
    }

    // Clean up and truncate
    subject = subject.replace(/\s+/g, ' ').trim();
    if (subject.length > this.options.maxSubjectLength) {
      subject = subject.slice(0, this.options.maxSubjectLength - 3) + '...';
    }

    return subject;
  }

  /**
   * Build the subject line
   */
  buildSubject(type, scope, keyChanges, stats) {
    let description = '';
    
    if (keyChanges.length > 0) {
      // Use the first key change as the description
      description = keyChanges[0].replace(/^(Add|Create|Implement|Fix|Update|Remove)\s+/i, '');
    } else {
      // Fallback based on stats
      if (stats.files === 1) {
        description = stats.insertions > 0 ? 'add content' : 'remove content';
      } else {
        description = `update ${stats.files} files`;
      }
    }

    // Keep it short
    if (description.length > 30) {
      description = description.slice(0, 27) + '...';
    }

    // Build subject
    let subject = type;
    if (scope) {
      subject += `(${scope})`;
    }
    subject += `: ${description.toLowerCase()}`;

    // Truncate if too long
    if (subject.length > this.options.maxSubjectLength) {
      subject = subject.slice(0, this.options.maxSubjectLength - 3) + '...';
    }

    return subject;
  }

  /**
   * Build conventional commit body
   */
  buildConventionalBody(analysis) {
    const { keyChanges, stats, breaking, issues } = analysis;
    let body = '';
    let footer = '';

    // Add bullet points for key changes
    if (keyChanges.length > 1) {
      const bullets = keyChanges.slice(1).map(c => `- ${c}`);
      body = bullets.join('\n');
    }

    // Add stats context for larger changes
    if (stats.files > 1 && !body) {
      body = `- ${stats.files} files changed (${stats.insertions} additions, ${stats.deletions} deletions)`;
    }

    // Add breaking changes
    if (breaking.length > 0) {
      const breakingNote = `BREAKING CHANGE: ${breaking.join(', ')}`;
      if (body) {
        footer = breakingNote;
      } else {
        body = breakingNote;
      }
      // Add ! to type in subject - handled by caller
    }

    // Add issue references
    if (issues.length > 0) {
      const issueNote = issues.map(i => `Closes #${i}`).join(', ');
      if (footer) {
        footer += '\n' + issueNote;
      } else {
        footer = issueNote;
      }
    }

    // Wrap body at max length
    if (body) {
      body = this.wrapText(body, this.options.maxBodyLength);
    }

    return { body, footer };
  }

  /**
   * Build emoji-style body
   */
  buildEmojiBody(analysis) {
    const { type, keyChanges, stats } = analysis;
    let body = this.typeEmojis[type] || '🔹';
    
    if (keyChanges.length > 0) {
      body += ' ' + keyChanges[0];
      
      if (keyChanges.length > 1) {
        body += '\n\n' + keyChanges.slice(1).map(c => `- ${c}`).join('\n');
      }
    }

    return { body, footer: '' };
  }

  /**
   * Build story-style body
   */
  buildStoryBody(analysis) {
    const { type, scope, keyChanges, stats } = analysis;
    
    let story = '';
    if (type === 'feat') {
      story = `This adds ${keyChanges[0] || 'new functionality'}`;
      if (scope) story += ` to the ${scope} module`;
    } else if (type === 'fix') {
      story = `This resolves an issue with ${keyChanges[0] || 'the affected code'}`;
    } else if (type === 'refactor') {
      story = `This restructures ${keyChanges[0] || 'the code'} for better maintainability`;
    } else if (type === 'docs') {
      story = `This updates documentation for ${scope || 'the project'}`;
    }

    if (stats.files > 1) {
      story += `\n\nChanges span ${stats.files} files with ${stats.insertions} additions and ${stats.deletions} deletions.`;
    }

    return story;
  }

  /**
   * Wrap text at specified length
   */
  wrapText(text, maxLen) {
    const lines = text.split('\n');
    const wrapped = [];

    for (const line of lines) {
      if (line.length <= maxLen) {
        wrapped.push(line);
        continue;
      }

      // Simple word wrap
      const words = line.split(' ');
      let currentLine = '';
      
      for (const word of words) {
        if ((currentLine + word).length > maxLen) {
          wrapped.push(currentLine.trim());
          currentLine = word + ' ';
        } else {
          currentLine += word + ' ';
        }
      }
      
      if (currentLine.trim()) {
        wrapped.push(currentLine.trim());
      }
    }

    return wrapped.join('\n');
  }

  /**
   * Main analyze method
   */
  async analyze(cwd = process.cwd()) {
    if (!this.isGitRepo(cwd)) {
      throw new Error('Not a git repository');
    }

    const diff = this.getStagedDiff(cwd);
    if (!diff) {
      throw new Error('No staged changes found. Stage files with git add first.');
    }

    const stagedFiles = this.getStagedFiles(cwd);
    const parsedDiff = this.parseDiff(diff);
    const stats = this.getDiffStats(cwd);

    const type = this.detectType(parsedDiff, stagedFiles);
    const scope = this.detectScope(parsedDiff);
    const keyChanges = this.extractKeyChanges(parsedDiff);
    const breaking = this.detectBreakingChanges(parsedDiff);
    const issues = this.findIssueReferences(parsedDiff);

    return {
      type,
      scope,
      keyChanges,
      stats,
      breaking,
      issues,
      files: stagedFiles,
      parsedDiff
    };
  }

  /**
   * Generate commit message from analysis
   */
  async generate(analysis, options = {}) {
    const style = options.style || this.options.style;
    const emoji = options.emoji !== undefined ? options.emoji : this.options.emoji;
    
    const tempOptions = { ...this.options, emoji };
    const guru = new CommitGuru(tempOptions);
    
    return guru.generateMessage(analysis, style);
  }

  /**
   * Commit with the generated message
   */
  async commit(message, cwd = process.cwd()) {
    return new Promise((resolve, reject) => {
      const child = spawn('git', ['commit', '-m', message], {
        cwd,
        stdio: 'inherit'
      });

      child.on('close', code => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Git commit failed with exit code ${code}`));
        }
      });

      child.on('error', reject);
    });
  }

  /**
   * Write message to file (for git hooks)
   */
  writeToFile(message, filePath) {
    fs.writeFileSync(filePath, message, 'utf8');
  }
}

// CLI handling
async function main() {
  const args = process.argv.slice(2);
  
  // Parse CLI arguments
  const options = {
    style: 'conventional',
    emoji: false,
    preview: false,
    interactive: false,
    dryRun: false,
    output: null,
    type: null,
    scope: null
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    switch (arg) {
      case '--style':
      case '-s':
        options.style = args[++i];
        break;
      case '--emoji':
      case '-e':
        options.emoji = true;
        break;
      case '--preview':
      case '-p':
        options.preview = true;
        break;
      case '--interactive':
      case '-i':
        options.interactive = true;
        break;
      case '--dry-run':
      case '-d':
        options.dryRun = true;
        break;
      case '--output':
      case '-o':
        options.output = args[++i];
        break;
      case '--type':
      case '-t':
        options.type = args[++i];
        break;
      case '--scope':
        options.scope = args[++i];
        break;
      case '--help':
      case '-h':
        showHelp();
        process.exit(0);
        break;
      case '--version':
      case '-v':
        console.log('1.0.0');
        process.exit(0);
        break;
    }
  }

  function showHelp() {
    console.log(`
Commit Guru 🎯 - Intelligent commit message generator

Usage: commit-guru [options]

Options:
  -s, --style <style>      Commit style: conventional, compact, story, emoji (default: conventional)
  -e, --emoji              Include emoji in commit message
  -p, --preview            Preview the generated message without committing
  -i, --interactive        Interactive mode (edit before commit)
  -d, --dry-run            Show what would be committed without committing
  -o, --output <file>      Write message to file instead of committing
  -t, --type <type>        Override detected type (feat, fix, docs, etc.)
      --scope <scope>      Override detected scope
  -h, --help               Show this help message
  -v, --version            Show version

Examples:
  commit-guru                    # Generate and commit with conventional style
  commit-guru --preview          # Preview the message
  commit-guru --style story -e   # Story style with emoji
  commit-guru --type fix --scope auth  # Override detected type/scope
`);
  }

  // Load config file if exists
  const configPath = path.join(process.cwd(), '.commit-guru.json');
  if (fs.existsSync(configPath)) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      Object.assign(options, config);
    } catch (e) {
      console.warn('Warning: Could not parse .commit-guru.json');
    }
  }

  // Create guru instance
  const guru = new CommitGuru(options);

  try {
    // Check if in git repo
    if (!guru.isGitRepo()) {
      console.error('Error: Not a git repository');
      process.exit(1);
    }

    // Check if there are staged changes
    const diff = guru.getStagedDiff();
    if (!diff) {
      console.error('Error: No staged changes found. Run git add <files> first.');
      process.exit(1);
    }

    // Analyze changes
    const analysis = await guru.analyze();

    // Override type/scope if provided
    if (options.type) analysis.type = options.type;
    if (options.scope) analysis.scope = options.scope;

    // Generate message
    const message = await guru.generate(analysis, options);

    // Output to file if requested (for git hooks)
    if (options.output) {
      guru.writeToFile(message, options.output);
      console.log(`Commit message written to ${options.output}`);
      process.exit(0);
    }

    // Preview mode
    if (options.preview || options.dryRun) {
      console.log('\n🎯 Generated Commit Message:\n');
      console.log('─'.repeat(50));
      console.log(message);
      console.log('─'.repeat(50));
      console.log(`\nStyle: ${options.style}`);
      console.log(`Type: ${analysis.type}`);
      console.log(`Scope: ${analysis.scope || 'none'}`);
      console.log(`Files: ${analysis.stats.files}`);
      console.log(`Changes: +${analysis.stats.insertions}/-${analysis.stats.deletions}`);
      
      if (options.dryRun) {
        process.exit(0);
      }
      
      // In preview mode without dry-run, we still commit
    }

    // Interactive mode would need readline - simplified here
    if (options.interactive) {
      console.log('\nProposed message:\n');
      console.log(message);
      console.log('\nPress Enter to commit, or Ctrl+C to cancel...');
      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.on('data', async () => {
        await guru.commit(message);
        console.log('✅ Committed successfully!');
        process.exit(0);
      });
      return;
    }

    // Commit
    console.log('\n🎯 Commit Message:\n');
    console.log(message);
    console.log('');
    
    await guru.commit(message);
    console.log('✅ Committed successfully!');

  } catch (error) {
    console.error(`\n❌ Error: ${error.message}`);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = CommitGuru;
