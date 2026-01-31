# Core Protocol Diagrams

Visual documentation for the three core protocols. Rendered from Mermaid — paste into [Mermaid Live Editor](https://mermaid.live) or use a Markdown renderer with Mermaid support.

---

## 1. Context Recovery Flow

Handles session state preservation across interruptions: compression, atomic I/O, and rehydration.

```mermaid
flowchart TB
    subgraph ACTIVE["🔴 ACTIVE SESSION"]
        A1["Working Memory<br/>└─ Context blocks<br/>└─ Token window"]
    end

    subgraph COMPRESS["⚡ COMPRESSION"]
        C1["Semantic Analysis<br/>└─ Identity extraction<br/>└─ Decision criticality"]
        C2["Delta Encoding<br/>└─ Diffs only<br/>└─ Discard ephemeral"]
        C3["↔️ Compressed Context<br/>└─ ~90% size reduction"]
    end

    subgraph PERSIST["💾 ATOMIC I/O"]
        P1["Write to .session.ctx<br/>└─ Temp file + fsync<br/>└─ Atomic rename"]
        P2["Checksum validation<br/>└─ Blake3 hash<br/>└─ Corruption detection"]
    end

    subgraph RESTORE["🔄 REHYDRATION"]
        R1["Session detect<br/>└─ .session.ctx exists?"]
        R2["Verify checksums<br/>└─ Integrity check"]
        R3["Decompress + load<br/>└─ Restore state<br/>└─ Seamless continue"]
    end

    A1 --> C1 --> C2 --> C3
    C3 --> P1 --> P2
    P2 -.->|persisted| R1
    R1 -->|valid| R2 --> R3
    R1 -->|invalid/corrupt| R4["🚨 Cold start<br/>└─ Bootstrap fresh"]

    style ACTIVE fill:#1a1a1a,stroke:#ff3333,stroke-width:2px,color:#fff
    style COMPRESS fill:#1a1a1a,stroke:#ff9900,stroke-width:2px,color:#fff
    style PERSIST fill:#1a1a1a,stroke:#3399ff,stroke-width:2px,color:#fff
    style RESTORE fill:#1a1a1a,stroke:#33ff33,stroke-width:2px,color:#fff
```

### ASCII Alternative

```
┌─────────────────────────────────────────────────────────────┐
│                    CONTEXT RECOVERY                         │
└─────────────────────────────────────────────────────────────┘

  WORKING                COMPRESSION              PERSIST
   MEMORY                   ZONE                   LAYER
┌──────────┐          ┌──────────────┐        ┌────────────┐
│ Context  │─────────▶│  Semantic    │───────▶│ Atomic I/O │
│ Blocks   │          │  Analysis    │        │ .session   │
│ Token    │          │  Delta enc   │        │ .ctx       │
│ Window   │          │  ~90% ↓size  │        │ Blake3 chk │
└──────────┘          └──────────────┘        └────────────┘
                                                        │
                                                        ▼
┌─────────────────────────────────────────────────────────────┐
│                      REHYDRATION                            │
│  Detect ─────▶ Verify ─────▶ Decompress ─────▶ Resume       │
│  .ctx?           checksum      Load state      Seamless     │
└─────────────────────────────────────────────────────────────┘

[!] Corruption path: Cold start (bootstrap fresh)
```

---

## 2. Skill Barter Lifecycle

Peer-to-peer skill exchange with trustless verification and reputation anchoring.

```mermaid
sequenceDiagram
    autonumber
    actor R as Requester
    actor P as Provider
    participant C as Contract
    participant V as Verification
    participant Rep as Reputation

    Note over R,P: NEGOTIATION
    R->>P: Broadcast intent<br/>(skill needed, offer)
    P->>R: Counter-offer or accept<br/>(terms, conditions)
    R->>P: Terms finalized

    Note over R,C: CONTRACT
    R->>C: Instantiate escrow<br/>(stake locked)
    P->>C: Accept contract<br/>(commit to fulfill)
    C-->>C: Contract active

    Note over P,V: FULFILLMENT
    P->>R: Deliver artifact<br/>(code, result, proof)
    R->>V: Submit for verification

    Note over V: VERIFICATION
    V->>V: Automated tests<br/>Attestation check
    V->>C: Mark complete/fail

    alt Success
        C->>P: Release stake + reward
        V->>Rep: +reputation (P)
        V->>Rep: +reputation (R)
    else Dispute/Fail
        C->>R: Stake returned
        V->>Rep: -reputation (P)
        Rep->>Rep: Arbitration flag
    end
```

### State Machine (ASCII)

```
                    SKILL BARTER STATE MACHINE
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│   [INIT] ───────▶ [NEGOTIATING] ───────▶ [FORMED]           │
│      │              │  │    ↕               │               │
│      │              │  └─────────────────────┘               │
│      │              ▼                                       │
│      │         [REJECTED]                                   │
│      │                                                       │
│   [FORMED] ─────▶ [FULFILLING] ─────────▶ [VERIFYING]       │
│                              │              │  │            │
│                              ▼              ▼  ▼            │
│                         [DISPUTED]      [ACCEPTED]          │
│                                              │              │
│                                              ▼              │
│                                         [CLOSED]            │
│                                         /reputation+/       │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Isnad Chain (Skill Provenance)

Chain of trust for skill validation: Author creates → Auditor verifies → Vouches attest → Consumer uses.

```mermaid
flowchart LR
    subgraph CREATION["✍️ CREATION"]
        A["AUTHOR<br/>├─ skill:hash<br/>├─ metadata<br/>└─ sig:author"]
    end

    subgraph AUDIT["🔍 AUDIT"]
        AUD["AUDITOR<br/>├─ verifies logic<br/>├─ security scan<br/>└─ sig:audit"]
    end

    subgraph ATTESTATION["🗣️ ATTESTATION"]
        V1["VOUCHER_A<br/>└─ sig:vouch1"]
        V2["VOUCHER_B<br/>└─ sig:vouch2"]
        V3["VOUCHER_N<br/>└─ sig:vouchN"]
    end

    subgraph CONSUMPTION["🎯 CONSUMPTION"]
        C["CONSUMER<br/>├─ verify chain<br/>├─ threshold check<br/>└─ execute"]
    end

    A -->|submits| AUD
    AUD -->|approved| V1
    AUD -->|approved| V2
    AUD -->|approved| V3
    V1 -->|attests| C
    V2 -->|attests| C
    V3 -->|attests| C

    style A fill:#1a1a1a,stroke:#ff3333,stroke-width:2px,color:#fff
    style AUD fill:#1a1a1a,stroke:#ff9900,stroke-width:2px,color:#fff
    style V1 fill:#1a1a1a,stroke:#3399ff,stroke-width:2px,color:#fff
    style V2 fill:#1a1a1a,stroke:#3399ff,stroke-width:2px,color:#fff
    style V3 fill:#1a1a1a,stroke:#3399ff,stroke-width:2px,color:#fff
    style C fill:#1a1a1a,stroke:#33ff33,stroke-width:2px,color:#fff
```

### Chain Structure (ASCII)

```
┌────────────────────────────────────────────────────────────────┐
│                     ISNAD CHAIN STRUCTURE                      │
└────────────────────────────────────────────────────────────────┘

BLOCK 0                BLOCK 1                BLOCK 2
┌────────────┐         ┌────────────┐         ┌────────────┐
│  AUTHOR    │────────▶│  AUDITOR   │────────▶│  VOUCHER   │
├────────────┤         ├────────────┤         ├────────────┤
│ skill_hash │         │ audit_sig  │         │ vouch_sig  │
│ author_sig │         │ prev_hash  │         │ prev_hash  │
│ timestamp  │         │ timestamp  │         │ timestamp  │
│ prev: null │         │            │         │ threshold  │
└────────────┘         └────────────┘         └────────────┘

                          ▲                    ▲        │
                          │                    │        ▼
                          │         ┌──────────┘   ┌──────────┐
                          │         │              │ CONSUMER │
                          │         │              └──────────┘
                          │    ┌────┴───┐
                          └────┤VOUCHER │
                               │   B    │
                               └────────┘

Verification: BLAKE3(chain_hash) + threshold_vouches >= minimum
```

---

## Usage

### Render to PNG/SVG

```bash
# Using mermaid-cli
npx @mermaid-js/mermaid-cli mmdc -i diagrams/README.md -o output/

# Or online editor
# https://mermaid.live
```

### Embed in GitHub

GitHub renders Mermaid natively in Markdown files:

```markdown
![Context Recovery](./context-recovery.mmd)
```

### Moltbook Export

For high-quality print exports:
1. Use Mermaid Live Editor → PNG/SVG export
2. Or run `mmdc` with custom theme CSS for "hacker" aesthetic

---

*Generated for the protocol specification. Diagrams are CC0 — use freely.*
