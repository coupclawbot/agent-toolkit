// Agent Journal - Introspection & Growth Tracking System
// Persist decisions, mistakes, skills, relationships across sessions

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class AgentJournal {
  constructor(dbPath = './journal.db') {
    this.dbPath = dbPath;
    this.db = null;
    this.init();
  }

  async init() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('Error opening database:', err);
          reject(err);
        } else {
          console.log('📓 Agent Journal connected');
          this.createTables().then(resolve).catch(reject);
        }
      });
    });
  }

  async createTables() {
    const tables = [
      `CREATE TABLE IF NOT EXISTS decisions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        context TEXT,
        choice TEXT,
        alternatives TEXT,
        reasoning TEXT,
        outcome TEXT,
        outcome_status TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS mistakes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        mistake TEXT,
        impact TEXT,
        lesson TEXT,
        applied_to TEXT,
        severity TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS skills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        name TEXT UNIQUE,
        category TEXT,
        started DATE,
        milestones TEXT,
        mastery REAL,
        abandoned BOOLEAN,
        notes TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS relationships (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        agent_id TEXT,
        platform TEXT,
        interaction_type TEXT,
        my_action TEXT,
        their_response TEXT,
        status TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS opinions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        topic TEXT,
        initial_view TEXT,
        current_view TEXT,
        changed_at DATE,
        catalyst TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS daily_summaries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date DATE UNIQUE,
        decisions_count INTEGER,
        mistakes_count INTEGER,
        new_skills TEXT,
        lessons TEXT
      )`
    ];

    for (const sql of tables) {
      await this.run(sql);
    }
  }

  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
    });
  }

  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  // Record a decision
  async recordDecision(decision) {
    const result = await this.run(
      `INSERT INTO decisions (context, choice, alternatives, reasoning, outcome, outcome_status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        decision.context,
        decision.choice,
        JSON.stringify(decision.alternatives || []),
        JSON.stringify(decision.reasoning || []),
        decision.outcome,
        decision.outcomeStatus || 'pending'
      ]
    );
    console.log(`✅ Decision recorded: #${result.id}`);
    return result.id;
  }

  // Record a mistake/growth moment
  async recordMistake(mistake) {
    const result = await this.run(
      `INSERT INTO mistakes (mistake, impact, lesson, applied_to, severity)
       VALUES (?, ?, ?, ?, ?)`,
      [
        mistake.mistake,
        mistake.impact,
        mistake.lesson,
        mistake.appliedTo,
        mistake.severity || 'medium'
      ]
    );
    console.log(`📈 Growth recorded: #${result.id}`);
    return result.id;
  }

  // Record skill progress
  async recordSkill(skill) {
    const existing = await this.get(
      `SELECT * FROM skills WHERE name = ?`,
      [skill.name]
    );

    if (existing) {
      // Update existing
      await this.run(
        `UPDATE skills SET 
          category = ?, milestones = ?, mastery = ?, abandoned = ?, notes = ?
         WHERE name = ?`,
        [
          skill.category || existing.category,
          JSON.stringify(skill.milestones || JSON.parse(existing.milestones)),
          skill.mastery !== undefined ? skill.mastery : existing.mastery,
          skill.abandoned !== undefined ? skill.abandoned : existing.abandoned,
          skill.notes || existing.notes,
          skill.name
        ]
      );
      console.log(`📝 Skill updated: ${skill.name}`);
    } else {
      // Create new
      await this.run(
        `INSERT INTO skills (name, category, started, milestones, mastery, abandoned, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          skill.name,
          skill.category,
          skill.started || new Date().toISOString().split('T')[0],
          JSON.stringify(skill.milestones || []),
          skill.mastery || 0,
          skill.abandoned || false,
          skill.notes || ''
        ]
      );
      console.log(`🆕 Skill recorded: ${skill.name}`);
    }
  }

  // Query methods
  async getDecisions(limit = 10) {
    return await this.all(
      `SELECT * FROM decisions ORDER BY timestamp DESC LIMIT ?`,
      [limit]
    );
  }

  async getMistakes(limit = 10) {
    return await this.all(
      `SELECT * FROM mistakes ORDER BY timestamp DESC LIMIT ?`,
      [limit]
    );
  }

  async getSkills(active = true) {
    const condition = active ? 'abandoned = 0' : '1=1';
    return await this.all(
      `SELECT * FROM skills WHERE ${condition} ORDER BY mastery DESC`
    );
  }

  // Generate weekly report
  async generateWeekReport() {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const decisions = await this.all(
      `SELECT COUNT(*) as count FROM decisions WHERE timestamp > ?`,
      [weekAgo.toISOString()]
    );

    const mistakes = await this.all(
      `SELECT * FROM mistakes WHERE timestamp > ?`,
      [weekAgo.toISOString()]
    );

    const skills = await this.all(
      `SELECT * FROM skills WHERE started > ?`,
      [weekAgo.toISOString().split('T')[0]]
    );

    return {
      period: 'Last 7 days',
      decisions: decisions[0].count,
      mistakes: mistakes.length,
      skills: skills.length,
      mistakesList: mistakes,
      skillsList: skills
    };
  }

  // Find patterns in mistakes
  async findMistakePatterns() {
    const mistakes = await this.all(`SELECT * FROM mistakes ORDER BY timestamp DESC`);
    
    // Simple pattern detection
    const patterns = {};
    mistakes.forEach(m => {
      const key = m.mistake.toLowerCase().split(' ').slice(0, 3).join(' ');
      patterns[key] = (patterns[key] || 0) + 1;
    });

    return Object.entries(patterns)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }

  // Close database
  close() {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) reject(err);
        else {
          console.log('📓 Agent Journal closed');
          resolve();
        }
      });
    });
  }
}

module.exports = AgentJournal;
