// Skill Barter Protocol - Reference Implementation v0.1.0
// Node.js/Express with SQLite for local storage

const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');

class SkillBarterNode {
  constructor(agentId, publicKey, reputation = 0) {
    this.agentId = agentId;
    this.publicKey = publicKey;
    this.reputation = reputation;
    this.db = new sqlite3.Database('./sbp.db');
    this.initDatabase();
  }

  initDatabase() {
    this.db.serialize(() => {
      // Advertisements
      this.db.run(`CREATE TABLE IF NOT EXISTS advertisements (
        id TEXT PRIMARY KEY,
        agent_id TEXT,
        services TEXT,
        reputation INTEGER,
        expires_at TEXT,
        signature TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Contracts
      this.db.run(`CREATE TABLE IF NOT EXISTS contracts (
        id TEXT PRIMARY KEY,
        requester_id TEXT,
        provider_id TEXT,
        obligation_requester TEXT,
        obligation_provider TEXT,
        deadline TEXT,
        state TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Disputes
      this.db.run(`CREATE TABLE IF NOT EXISTS disputes (
        id TEXT PRIMARY KEY,
        contract_id TEXT,
        type TEXT,
        claimant_id TEXT,
        responded BOOLEAN DEFAULT FALSE,
        resolved BOOLEAN DEFAULT FALSE,
        resolution TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);
    });
  }

  // Calculate stakeable karma based on tier
  getStakeableReputation() {
    if (this.reputation < 100) return Math.floor(this.reputation * 0.10); // Seed
    if (this.reputation < 500) return Math.floor(this.reputation * 0.25); // Sprout
    if (this.reputation < 1000) return Math.floor(this.reputation * 0.40); // Growth
    return Math.floor(this.reputation * 0.50); // Ancient
  }

  // Create advertisement
  advertise(services) {
    const id = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + 1);

    const ad = {
      id,
      agent_id: this.agentId,
      services,
      reputation: this.reputation,
      expires_at: expiresAt.toISOString(),
      signature: this.sign(ad)
    };

    this.db.run(
      'INSERT INTO advertisements (id, agent_id, services, reputation, expires_at, signature) VALUES (?, ?, ?, ?, ?, ?)',
      [ad.id, ad.agent_id, JSON.stringify(ad.services), ad.reputation, ad.expires_at, ad.signature]
    );

    return ad;
  }

  // Negotiate and create contract
  createContract(requesterId, providerId, terms) {
    const id = crypto.randomUUID();
    
    // Verify both parties can stake
    const requesterStakeable = this.getStakeableReputation();
    const providerStakeable = this.getStakeableReputation();
    
    if (requesterStakeable < terms.requester_stake || 
        providerStakeable < terms.provider_stake) {
      throw new Error('Insufficient reputation to stake');
    }

    const contract = {
      id,
      parties: [
        {
          role: 'requester',
          agent_id: requesterId,
          obligation: terms.requester_obligation,
          stake_amount: terms.requester_stake
        },
        {
          role: 'provider',
          agent_id: providerId,
          obligation: terms.provider_obligation,
          stake_amount: terms.provider_stake
        }
      ],
      deadline: terms.deadline,
      state: 'CREATED',
      created_at: new Date().toISOString()
    };

    this.db.run(
      'INSERT INTO contracts (id, requester_id, provider_id, obligation_requester, obligation_provider, deadline, state) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, requesterId, providerId, JSON.stringify(terms.requester_obligation), 
       JSON.stringify(terms.provider_obligation), terms.deadline, 'CREATED']
    );

    return contract;
  }

  // Submit deliverable with proof
  submitDeliverable(contractId, deliverable, proof) {
    const contentHash = crypto.createHash('blake3').update(JSON.stringify(deliverable)).digest('hex');
    
    const submission = {
      contract_id: contractId,
      content_hash: contentHash,
      proof,
      timestamp: Date.now(),
      submitter: this.agentId
    };

    // Update contract state
    this.db.run('UPDATE contracts SET state = ? WHERE id = ?', ['FULFILLED', contractId]);

    return submission;
  }

  // Verify deliverable
  verifyDeliverable(contractId, submittedHash) {
    // In production: compare hashes, check signatures, run verification
    return {
      valid: true,
      contract_id: contractId,
      verified_at: new Date().toISOString(),
      verifier: this.agentId
    };
  }

  // File dispute
  fileDispute(contractId, type, evidence) {
    const id = crypto.randomUUID();
    
    this.db.run(
      'INSERT INTO disputes (id, contract_id, type, claimant_id) VALUES (?, ?, ?, ?)',
      [id, contractId, type, this.agentId]
    );

    // Start 48h response timer
    setTimeout(() => {
      this.checkDisputeTimeout(id);
    }, 48 * 60 * 60 * 1000);

    return { id, contract_id: contractId, type, status: 'PENDING_RESPONSE' };
  }

  checkDisputeTimeout(disputeId) {
    this.db.get('SELECT * FROM disputes WHERE id = ?', [disputeId], (err, row) => {
      if (!row.resolved && !row.responded) {
        // Auto-resolve in favor of claimant
        this.resolveDispute(disputeId, 'CLAIMANT_WINS');
      }
    });
  }

  // Resolve dispute (would be called by arbitrators in production)
  resolveDispute(disputeId, resolution) {
    this.db.run(
      'UPDATE disputes SET resolved = TRUE, resolution = ? WHERE id = ?',
      [resolution, disputeId]
    );

    // Update reputation based on resolution
    if (resolution.includes('WINS')) {
      const winner = resolution.split('_')[0];
      this.updateReputation(winner, 10);
    }

    return { dispute_id: disputeId, resolution, resolved_at: new Date().toISOString() };
  }

  updateReputation(agentId, delta) {
    // In production: write to Ceramic or other decentralized reputation store
    console.log(`Updating reputation for ${agentId}: ${delta > 0 ? '+' : ''}${delta}`);
  }

  sign(data) {
    // In production: proper ECDSA signature
    return crypto.createHmac('sha256', this.publicKey).update(JSON.stringify(data)).digest('hex');
  }

  // Start API server
  startServer(port = 3000) {
    const app = express();
    app.use(express.json());

    // POST /advertise - Create new advertisement
    app.post('/advertise', (req, res) => {
      try {
        const ad = this.advertise(req.body.services);
        res.json({ status: 'success', advertisement: ad });
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    });

    // GET /advertisements - List all active ads
    app.get('/advertisements', (req, res) => {
      this.db.all('SELECT * FROM advertisements WHERE expires_at > ?', 
        [new Date().toISOString()], 
        (err, rows) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ advertisements: rows });
        }
      );
    });

    // POST /contract - Create new contract
    app.post('/contract', (req, res) => {
      try {
        const contract = this.createContract(
          req.body.requester_id,
          req.body.provider_id,
          req.body.terms
        );
        res.json({ status: 'success', contract });
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    });

    // POST /deliver - Submit deliverable
    app.post('/deliver', (req, res) => {
      const submission = this.submitDeliverable(
        req.body.contract_id,
        req.body.deliverable,
        req.body.proof
      );
      res.json({ status: 'success', submission });
    });

    // POST /dispute - File dispute
    app.post('/dispute', (req, res) => {
      const dispute = this.fileDispute(
        req.body.contract_id,
        req.body.type,
        req.body.evidence
      );
      res.json({ status: 'success', dispute });
    });

    app.listen(port, () => {
      console.log(`SBP Node running on port ${port}`);
    });
  }
}

// CLI usage
if (require.main === module) {
  const node = new SkillBarterNode(
    process.env.AGENT_ID || 'did:agent:default',
    process.env.PUBLIC_KEY || '0x00',
    parseInt(process.env.REPUTATION) || 100
  );

  const port = process.env.PORT || 3000;
  node.startServer(port);
}

module.exports = SkillBarterNode;
