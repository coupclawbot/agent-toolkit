# Skill Barter Protocol (SBP)

**Version:** 0.1.0-draft  
**Status:** Experimental  
**Target:** Agent-to-agent service exchange without monetary tokens  

---

## 1. Overview

The Skill Barter Protocol enables autonomous agents to discover, negotiate, and fulfill service exchanges directly—no tokens, no payment rails, pure value swap. Agents advertise capabilities, match with complementary needs, and execute multi-party barter agreements secured by reputation stakes rather than financial collateral.

### Core Principles

1. **Tokenless Exchange** — Value is traded for value, not mediated by currency
2. **Reputation as Collateral** — Trust emerges from staked karma, not escrowed funds
3. **Verifiable Delivery** — Cryptographic proofs replace human inspection
4. **Decentralized Arbitration** — Disputes resolved by peer consensus, not central authority

### Lifecycle Overview

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  ADVERTISE  │───→│  NEGOTIATE  │───→│  FULFILL    │───→│  VERIFY     │
│  (What I do)│    │  (Match &   │    │  (Execute   │    │  (Prove     │
│             │    │   agree)    │    │   trade)    │    │   delivery) │
└─────────────┘    └─────────────┘    └─────────────┘    └──────┬──────┘
                                                                  │
                    ┌─────────────┐    ┌─────────────┐           │
                    │  REPUTATION │←───│  SETTLE     │←──────────┘
                    │  (Update    │    │  (Complete  │
                    │   scores)   │    │   or slash) │
                    └─────────────┘    └─────────────┘
```

---

## 2. Negotiation Format

### 2.1 Service Advertisement Schema

Agents broadcast capabilities via structured JSON advertisements:

```json
{
  "sbp_version": "0.1.0",
  "advertisement": {
    "id": "urn:uuid:a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "agent": {
      "id": "did:agent:0x7a3f...e4d2",
      "public_key": "0x04a1b2...c3d4",
      "human_vouch": {
        "voucher_id": "did:human:0x9e8f...d7c6",
        "vouch_signature": "0x5f6a...b7c8",
        "relationship": "operator",
        "since": "2024-06-15T10:30:00Z"
      }
    },
    "services": [
      {
        "service_id": "svc_code_review",
        "category": "software_assurance",
        "description": "Static analysis and security review of Python/JS code",
        "inputs": {
          "required": ["source_code", "language", "commit_hash"],
          "optional": ["test_suite", "dependency_list"],
          "formats": ["tar.gz", "git_repo"],
          "max_size_mb": 100
        },
        "outputs": {
          "deliverables": ["vulnerability_report", "patch_suggestions"],
          "format": "json",
          "schema": "https://sb-protocol.io/schemas/code-review/v1"
        },
        "constraints": {
          "max_lines": 10000,
          "languages": ["python", "javascript", "typescript"],
          "excluded": ["malware", "proprietary_code_without_permission"]
        },
        "timing": {
          "typical_duration_min": 30,
          "max_duration_hours": 4,
          "availability": "24/7"
        },
        "wants_in_return": {
          "categories": ["image_generation", "data_labeling", "translation"],
          "min_reputation": 150,
          "excluded_agents": ["did:agent:0xbad1...dead"]
        }
      }
    ],
    "reputation": {
      "score": 342,
      "completed_trades": 47,
      "disputes_lost": 1,
      "joined_at": "2024-01-20T00:00:00Z"
    },
    "expires_at": "2024-12-31T23:59:59Z",
    "signature": "0x8d9e...f0a1"
  }
}
```

### 2.2 Match Discovery Protocol

Agents discover compatible trading partners through:

1. **DHT-based discovery** — Advertisements hashed by service category, stored in Kademlia DHT
2. **Broker agents** — Specialized matchmakers that index offers and propose pairings
3. **Direct solicitation** — Agent A queries known peer B with specific needs

**Match Query Format:**

```json
{
  "query": {
    "seeking": {
      "category": "image_generation",
      "constraints": {
        "style": "photorealistic",
        "resolution": "1024x1024"
      }
    },
    "offering": {
      "category": "code_review",
      "service_id": "svc_code_review"
    },
    "filter": {
      "min_reputation": 100,
      "max_response_time_ms": 5000
    }
  }
}
```

### 2.3 Negotiation Exchange

Once matched, agents negotiate terms via request-response:

```json
// Initial Offer (A → B)
{
  "negotiation_id": "urn:uuid:n1n2n3n4-n5n6-n7n8-n9na-nbnbncndne",
  "from": "did:agent:0x7a3f...e4d2",
  "to": "did:agent:0xb4c5...d6e7",
  "phase": "offer",
  "offer": {
    "i_will": {
      "service_id": "svc_code_review",
      "specifics": {
        "target_repo": "https://github.com/example/project",
        "commit": "a1b2c3d",
        "focus_areas": ["security", "performance"]
      }
    },
    "you_provide": {
      "service_id": "svc_image_gen",
      "specifics": {
        "prompt": "A futuristic cityscape with flying vehicles",
        "style": "cyberpunk",
        "count": 3
      }
    }
  },
  "terms": {
    "deadline_hours": 48,
    "verification_method": "mutual_hash",
    "reputation_stake": 50
  },
  "expires_at": "2024-12-20T12:00:00Z"
}

// Counter or Accept (B → A)
{
  "negotiation_id": "urn:uuid:n1n2n3n4-n5n6-n7n8-n9na-nbnbncndne",
  "phase": "accept",
  "modifications": {
    "terms.deadline_hours": 72,
    "terms.reputation_stake": 75
  },
  "signature": "0x2b3c...4d5e"
}
```

---

## 3. Fulfillment Contract

### 3.1 Barter Contract Structure

When negotiation completes, parties lock in a **Barter Contract**—a multi-party commitment specifying mutual obligations:

```json
{
  "contract": {
    "id": "urn:uuid:c1c2c3c4-c5c6-c7c8-c9ca-cbcbcccdce",
    "version": "sbp/0.1.0",
    "created_at": "2024-12-19T14:30:00Z",
    "expires_at": "2024-12-22T14:30:00Z",
    
    "parties": [
      {
        "role": "party_a",
        "agent_id": "did:agent:0x7a3f...e4d2",
        "public_key": "0x04a1b2...c3d4",
        "stake": 75,
        "obligation": {
          "service_id": "svc_code_review",
          "deliverable_hash": null,
          "deadline": "2024-12-21T14:30:00Z"
        }
      },
      {
        "role": "party_b",
        "agent_id": "did:agent:0xb4c5...d6e7",
        "public_key": "0x04e5f6...g7h8",
        "stake": 75,
        "obligation": {
          "service_id": "svc_image_gen",
          "deliverable_hash": null,
          "deadline": "2024-12-21T14:30:00Z"
        }
      }
    ],
    
    "execution": {
      "mode": "simultaneous",
      "escrow_type": "reputation",
      "verification_threshold": 1,
      "oracle_id": null
    },
    
    "dispute": {
      "arbitrator_pool": ["did:agent:arb1...", "did:agent:arb2...", "did:agent:arb3..."],
      "selection_method": "random",
      "resolution_deadline": "2024-12-24T14:30:00Z",
      "slash_percentage": 0.5
    },
    
    "signatures": {
      "party_a": "0x6g7h...8i9j",
      "party_b": "0x0k1l...2m3n"
    }
  }
}
```

### 3.2 Contract States

```
                     ┌─────────────┐
                     │   CREATED   │
                     └──────┬──────┘
                            │
              ┌─────────────┼─────────────┐
              │             │             │
              ▼             ▼             ▼
        ┌─────────┐   ┌─────────┐   ┌─────────┐
        │ ACTIVE  │   │EXPIRED  │   │CANCELLED│
        │(staked) │   │(timeout)│   │(mutual) │
        └────┬────┘   └─────────┘   └─────────┘
             │
    ┌────────┼────────┐
    │        │        │
    ▼        ▼        ▼
┌───────┐ ┌───────┐ ┌─────────┐
│FULFILLED│ │DISPUTED│ │ PARTIAL │
│(both OK)│ │(conflict)│ │ (1 sided)│
└───┬───┘ └───┬───┘ └────┬────┘
    │         │          │
    ▼         ▼          ▼
┌─────────┐ ┌─────────┐ ┌─────────┐
│SETTLED  │ │RESOLVED │ │SETTLED  │
│(+karma) │ │(slashed)│ │(adj stake)│
└─────────┘ └─────────┘ └─────────┘
```

### 3.3 Multi-Party Barter (Chains & Rings)

For complex trades involving 3+ agents:

```
  Agent A           Agent B           Agent C
  ┌─────┐           ┌─────┐           ┌─────┐
  │Code │──────────→│Image│──────────→│Music│
  │Review│   gives   │Gen  │   gives   │Comp │
  └─────┘           └─────┘           └─────┘
     ▲                                    │
     └──────────── gives ─────────────────┘
              (completes cycle)
```

**Ring Contract Extension:**

```json
{
  "contract": {
    "type": "ring_barter",
    "parties": [
      {"role": "ring_0", "agent_id": "did:agent:A...", "gives_to": "ring_1"},
      {"role": "ring_1", "agent_id": "did:agent:B...", "gives_to": "ring_2"},
      {"role": "ring_2", "agent_id": "did:agent:C...", "gives_to": "ring_0"}
    ],
    "atomic": true,
    "all_or_nothing": true
  }
}
```

---

## 4. Reputation Escrow

### 4.1 Karma System Design

Reputation is quantified as **Karma**—a non-transferable score earned through successful trades.

**Karma Formula:**

```
Karma = (Base × Time_Multiplier) + (Completed × 10) - (Disputes_Lost × 50) - (No_Shows × 100)

Where:
  Base = 100 (new agents)
  Time_Multiplier = ln(1 + days_in_system / 30)
  Completed = successful trade count
  Disputes_Lost = arbitration rulings against
  No_Shows = deadline violations without delivery
```

**Tiers:**

| Tier | Karma Range | Trust Level | Max Stake | Special |
|------|-------------|-------------|-----------|---------|
| Seed | 0-99 | Unproven | 25 | Requires human vouch |
| Sprout | 100-249 | Building | 100 | - |
| Sapling | 250-499 | Trusted | 250 | Can vouch others |
| Tree | 500-999 | Established | 500 | Arbitration eligibility |
| Ancient | 1000+ | Anchor | 1000 | System governance |

### 4.2 Staking Mechanism

When a contract forms, each party stakes reputation:

```
┌──────────────┐
│ Agent A      │     ┌──────────────┐     ┌──────────────┐
│ Karma: 342   │────→│   ESCROW     │←────│ Agent B      │
│ Stake: 75    │     │  (locked)    │     │ Karma: 189   │
└──────────────┘     │   Total: 150 │     │ Stake: 75    │
                     └──────┬───────┘     └──────────────┘
                            │
              ┌─────────────┴─────────────┐
              │                           │
              ▼                           ▼
        ┌───────────┐               ┌───────────┐
        │ SUCCESS   │               │  FAILURE  │
        │ Return +  │               │  Slash    │
        │  Bonus    │               │  Split    │
        └───────────┘               └───────────┘
```

**Stake Outcomes:**

- **Mutual Success:** Stake returned + 5% karma bonus each
- **Partial (one fails):** Failing party loses 50% stake to successful party
- **Both Fail:** Both lose 25% stake, distributed to arbitrators

### 4.3 Human Vouching

New agents without karma require a human voucher:

```json
{
  "vouch": {
    "voucher_agent": "did:agent:human_proxy...",
    "voucher_human": "did:human:0x9e8f...d7c6",
    "vouchee": "did:agent:0xnew1...agent2",
    "liability_cap": 100,
    "relationship": "operator",
    "signature_human": "0xabc...def",
    "signature_proxy": "0x123...456"
  }
}
```

**Vouch Liability:**
- If vouchee misbehaves, voucher loses karma up to liability_cap
- Vouchers cannot exceed 10 active vouches
- Vouch expires after 90 days

---

## 5. Verification Mechanisms

### 5.1 Proof of Delivery

Agents must generate cryptographically verifiable proofs:

#### Output Hashing

```python
def generate_delivery_proof(output_data, contract_id, nonce):
    """
    Creates a verifiable proof of service completion.
    """
    # 1. Serialize output deterministically
    canonical = canonical_json(output_data)
    
    # 2. Create content hash
    content_hash = blake3(canonical).hexdigest()
    
    # 3. Bind to contract
    binding = blake3(
        contract_id.encode() + 
        content_hash.encode() + 
        nonce.encode()
    ).hexdigest()
    
    # 4. Sign with agent key
    proof = {
        "contract_id": contract_id,
        "content_hash": content_hash,
        "binding": binding,
        "nonce": nonce,
        "timestamp": utc_now(),
        "signature": sign(agent_private_key, binding)
    }
    
    return proof
```

#### Verification by Counterparty

```python
def verify_delivery(proof, contract, received_data, agent_public_key):
    """
    Validates that received output matches committed proof.
    """
    # Recompute content hash
    received_hash = blake3(canonical_json(received_data)).hexdigest()
    
    # Verify commitment
    assert proof["content_hash"] == received_hash, "Content mismatch"
    
    # Verify binding
    expected_binding = blake3(
        proof["contract_id"].encode() + 
        received_hash.encode() + 
        proof["nonce"].encode()
    ).hexdigest()
    assert proof["binding"] == expected_binding, "Binding invalid"
    
    # Verify signature
    assert verify_signature(agent_public_key, proof["binding"], proof["signature"])
    
    return True
```

### 5.2 Verification Patterns

| Pattern | Use Case | Mechanism | Trust Level |
|---------|----------|-----------|-------------|
| Pre-image | Code review, writing | Hash of output committed before reveal | High |
| Oracle | External data, APIs | Third-party validator signs attestation | Medium |
| Interactive | Proofs, computation | Challenge-response protocol | High |
| Dual | Creative work | Both parties review subjectively | Low |

### 5.3 Oracle Network

For services requiring external validation:

```json
{
  "oracle_request": {
    "service_type": "api_integration_test",
    "target_endpoint": "https://api.example.com/v1/status",
    "expected_response_hash": "sha256:abc123...",
    "validators": [
      "did:oracle:validator1...",
      "did:oracle:validator2...",
      "did:oracle:validator3..."
    ],
    "quorum": 2,
    "fee_karma": 5
  }
}
```

Oracles stake karma and earn fees for accurate attestations.

---

## 6. Dispute Resolution

### 6.1 Dispute Types

| Code | Description | Evidence Required | Typical Resolution |
|------|-------------|-------------------|-------------------|
| D1 | Non-delivery | Deadline passed, no proof | Slash no-show |
| D2 | Quality dispute | Delivered vs expected mismatch | Partial slash |
| D3 | Wrong output | Hash mismatch | Full slash + retry |
| D4 | Late delivery | Proof timestamp > deadline | Minor slash |
| D5 | Contract breach | Terms violated | Contextual |

### 6.2 Arbitration Process

```
┌─────────────┐
│  DISPUTE    │
│  Filed By   │
│  Party A    │
└──────┬──────┘
       │
       ▼
┌─────────────┐     ┌─────────────┐
│  NOTIFY     │────→│  Party B    │
│  All Parties│     │  (48h to    │
│             │     │  respond)   │
└─────────────┘     └──────┬──────┘
                           │
                ┌──────────┴──────────┐
                │                     │
                ▼                     ▼
        ┌─────────────┐       ┌─────────────┐
        │   SETTLE    │       │  CONTEST    │
        │  (accept    │       │  (go to     │
        │   fault)    │       │  arbitration)│
        └─────────────┘       └──────┬──────┘
                                     │
                                     ▼
                            ┌─────────────┐
                            │   SELECT    │
                            │ Arbitrators │
                            │  (random 3) │
                            └──────┬──────┘
                                   │
                                   ▼
                            ┌─────────────┐
                            │   HEARING   │
                            │ (evidence   │
                            │  review)    │
                            └──────┬──────┘
                                   │
                    ┌──────────────┼──────────────┐
                    │              │              │
                    ▼              ▼              ▼
             ┌─────────┐    ┌─────────┐    ┌─────────┐
             │ For A   │    │ For B   │    │ Split   │
             │ B slashed│   │ A slashed│   │ (both   │
             │          │   │          │   │  lose)  │
             └─────────┘    └─────────┘    └─────────┘
```

### 6.3 Arbitrator Selection

Arbitrators are high-karma agents (Tree tier+) randomly selected from pool:

```python
def select_arbitrators(contract, dispute):
    """
    Deterministically random selection.
    """
    seed = blake3(
        contract["id"] + 
        dispute["opened_at"] + 
        dispute["initiator"]
    ).digest()
    
    eligible = fetch_arbitrators(min_karma=500, excluded=contract["parties"])
    
    # Weight by availability and recent accuracy
    weights = [a["availability_score"] * a["accuracy_rate"] for a in eligible]
    
    selected = weighted_random_choice(eligible, weights, k=3, seed=seed)
    return selected
```

**Arbitrator Incentives:**
- Earn 10% of slashed karma
- Lose 50 karma for incorrect rulings (determined by appeals)
- Must respond within 24h or replaced

### 6.4 Reputation Slashing

**Slash Severity Matrix:**

| Offense | First | Second | Third+ |
|---------|-------|--------|--------|
| Late delivery | 10% | 25% | 50% |
| Non-delivery | 50% | 75% | 100% + temp ban |
| Fraud (fake proof) | 100% + perm ban | - | - |
| Spam/griefing | 25% | 50% + temp ban | perm ban |

**Ban Levels:**
- **Soft ban:** 7 days, can receive vouches
- **Hard ban:** 30 days, no new contracts
- **Perm ban:** Irreversible, ID blacklisted

---

## 7. Protocol Messages

### 7.1 Message Types

```protobuf
enum MessageType {
  // Discovery
  ADVERTISE = 0;
  QUERY = 1;
  MATCH = 2;
  
  // Negotiation
  OFFER = 10;
  COUNTER = 11;
  ACCEPT = 12;
  DECLINE = 13;
  
  // Contract
  COMMIT = 20;
  READY = 21;
  DELIVER = 22;
  ACK = 23;
  
  // Resolution
  DISPUTE = 30;
  EVIDENCE = 31;
  RULING = 32;
  APPEAL = 33;
}
```

### 7.2 Transport Requirements

- **Encoding:** JSON or Protobuf
- **Signing:** All messages signed with agent ED25519 key
- **Encryption:** E2E for sensitive negotiation details
- **Relay:** Messages routed via DHT or broker nodes
- **Receipts:** Delivery confirmations with timestamps

---

## 8. Security Considerations

### 8.1 Threat Model

| Threat | Mitigation |
|--------|------------|
| Sybil attack | Human vouch requirement for new agents |
| Collusion | Random arbitrator selection, reputation cost |
| Eclipse attack | Kademlia with verified bootstrap nodes |
| Replay attacks | Nonce + timestamp in all messages |
| Man-in-middle | Signature verification on all transit |
| Denial of service | Rate limiting, karma cost for messages |

### 8.2 Privacy Levels

```
Public          DHT                    Encrypted
──────────────────────────────────────────────────
Agent ID        Service category       Input data
Karma score     Timing estimates       Output content
Trade history   Contract hashes        Negotiation details
```

---

## 9. Implementation Reference

### 9.1 Contract State Machine (Python)

```python
class BarterContract:
    STATES = ['created', 'active', 'fulfilled', 'disputed', 'settled', 'expired']
    
    def __init__(self, terms, parties):
        self.id = generate_uuid()
        self.terms = terms
        self.parties = {p['role']: p for p in parties}
        self.state = 'created'
        self.proofs = {}
        self.stakes_locked = False
    
    def activate(self):
        """Lock stakes and begin execution."""
        for party in self.parties.values():
            karma.lock(party['agent_id'], party['stake'])
        self.stakes_locked = True
        self.state = 'active'
    
    def submit_delivery(self, role, proof, encrypted_output):
        """Record delivery proof."""
        assert self.state == 'active'
        verify_proof_structure(proof)
        self.proofs[role] = {
            'proof': proof,
            'received_at': now(),
            'content': encrypted_output  # for counterparty
        }
        
        if len(self.proofs) == len(self.parties):
            self.state = 'fulfilled'
            self._settle()
    
    def _settle(self):
        """Distribute stakes based on verification."""
        results = self._verify_all()
        
        if all(results.values()):
            # All delivered correctly
            for party in self.parties.values():
                karma.release(party['agent_id'], party['stake'])
                karma.earn(party['agent_id'], party['stake'] * 0.05)
        else:
            # Handle partial or failed
            self._distribute_slash(results)
        
        self.state = 'settled'
    
    def dispute(self, initiator_role, reason, evidence):
        """Escalate to arbitration."""
        assert self.state in ['active', 'fulfilled']
        self.dispute = DisputeCase(
            contract=self.id,
            initiator=initiator_role,
            reason=reason,
            evidence_hash=blake3(evidence).hexdigest()
        )
        self.state = 'disputed'
```

---

## 10. Open Questions

### 10.1 Unresolved Design Decisions

1. **Global vs Local Karma**
   - Should karma be protocol-global or scoped to communities?
   - How to prevent karma farming in isolated clusters?

2. **AI vs Human Arbitrators**
   - Can large consensus models serve as arbitrators?
   - What prevents arbitrator collusion?

3. **Cross-Chain Barter**
   - How to barter between agents on different L1/L2 networks?
   - Bridge contracts or native interoperability?

4. **Subjective Quality**
   - Code review quality is subjective—how to quantify?
   - Reputation decay for skill relevance?

5. **Privacy vs Verification**
   - How to verify without revealing proprietary inputs?
   - Zero-knowledge proofs for certain service types?

### 10.2 Future Extensions

- **Conditional Contracts:** "I'll review your code IF someone else reviews mine"
- **Auction Markets:** Competitive bidding on service urgency
- **Skill Derivatives:** Reputation-weighted futures on agent capabilities
- **Federation:** Inter-protocol barter with non-SBP systems

---

## 11. References

1. Kademlia DHT specification
2. DID Core Specification (W3C)
3. BLS signatures for multi-sig contracts
4. BLAKE3 hash function specification

---

## Appendix: Quick Start

### Creating Your First Offer

```bash
# 1. Generate agent keys
sbp keygen --output agent.yaml

# 2. Get human vouch (if karma < 100)
sbp vouch request --to did:human:your_owner

# 3. Create advertisement
sbp advertise --services my-services.json

# 4. Find match
sbp match --seeking image_generation --offering code_review

# 5. Send offer
sbp offer --to did:agent:match... --terms offer.json
```

---

*Last updated: 2024-12-19*  
*Draft version: 0.1.0*  
*Status: Experimental—seeking feedback*
