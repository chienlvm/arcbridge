# MASTER SPEC — Cross-Chain Bridge & Messenger
**Version:** 3.0  
**Date:** 2026-04-30  
**Status:** Draft — Pending Review  
**Nền tảng:** Arc Network (Circle) + Arc App Kit SDK  
**Tham khảo UI/UX:** Theo chuẩn giao diện native của Arc Network / Circle
**Docs tham chiếu:** https://docs.arc.network · MCP: `claude mcp add --transport http arc-docs https://docs.arc.network/mcp`

---

## PHẦN A — MCP SERVER & TOOLING CHO DEVELOPMENT

### A.1 Arc MCP Server (Dùng khi code)
Arc cung cấp MCP server cho AI coding tools truy cập trực tiếp vào documentation:

```bash
# Claude Code
claude mcp add --transport http arc-docs https://docs.arc.network/mcp

# Cursor — thêm vào mcp.json
{ "mcpServers": { "arc-docs": { "url": "https://docs.arc.network/mcp" } } }

# VS Code — thêm vào .vscode/mcp.json
{ "servers": { "arc-docs": { "type": "http", "url": "https://docs.arc.network/mcp" } } }
```

MCP server expose 2 tools: **Search** (tìm docs theo query) và **Get page** (lấy full page).  
→ **Bắt buộc setup khi bắt đầu dev** để AI tools tra cứu Arc docs chính xác, không hallucinate.

### A.2 Circle Skills (Claude Code)
```bash
/plugin marketplace add circlefin/skills
/plugin install circle-skills@circle
```
Cung cấp skills: `use-arc`, `use-usdc`, `use-circle-wallets`, `use-gateway`, v.v.

---

## 1. TỔNG QUAN DỰ ÁN

### 1.1 Mô tả
Xây dựng ứng dụng cross-chain bridge & messaging với giao diện hiện đại chuẩn Web3, toàn bộ hạ tầng xây trên **Arc Network** (Circle). Không dùng bất kỳ component nào của Polyhedra/zkSNARK stack.

### 1.2 Ba sản phẩm chính

| Sản phẩm | Route | Core tech |
|---|---|---|
| **Landing Page** | `/` | Static + live stats API |
| **Token Bridge** | `/token` | Arc App Kit `kit.bridge()` & `kit.swap()` |
| **Messenger** | `/zkmessenger` | Custom `MessengerContract.sol` deploy trên Arc |

### 1.3 Arc Network — Chi tiết kỹ thuật chính xác

| Thuộc tính | Giá trị | Ghi chú |
|---|---|---|
| Chain ID (Testnet) | **5042002** | |
| RPC Endpoint | `https://rpc.testnet.arc.network` | Alt: Blockdaemon, dRPC, QuickNode |
| WebSocket | `wss://rpc.testnet.arc.network` | |
| Block Explorer | `https://testnet.arcscan.app` | |
| Faucet | `https://faucet.circle.com` | USDC + EURC testnet |
| Consensus | Malachite BFT (Tendermint-based) | Permissioned validators |
| Execution | Reth (Rust EVM) — Prague hard fork | |
| Gas token | **USDC** (18 decimals native, 6 decimals ERC-20) | ~$0.01/tx |
| Finality | **Deterministic < 1 giây** | Không cần chờ nhiều confirmations |
| EVM Hard Fork | Prague (với một số khác biệt) | |

### 1.4 Những điểm khác biệt Arc vs Ethereum chuẩn (quan trọng cho dev)

| Hành vi | Ethereum | Arc |
|---|---|---|
| Native token | ETH (volatile) | USDC (stable, 18 decimals) |
| Fee market | EIP-1559 | Moving average smoothing |
| Finality | ~12–15 phút | < 1 giây, deterministic |
| `PREV_RANDAO` | Randomness | **Luôn = 0** — không dùng làm randomness |
| `SELFDESTRUCT` | Cho phép | **Không cho phép khi deploy** nếu gửi value về self |
| EIP-4844 blobs | Có | **Chưa hỗ trợ** |
| Timestamps | Tăng dần nghiêm ngặt | Nhiều block có thể **cùng timestamp** |
| USDC blocklist | Runtime revert | Pre-mempool check + runtime revert |

> ⚠️ **Smart contract cần lưu ý:** Không dùng `block.prevrandao` làm randomness. Không dùng timestamp để so sánh thứ tự nghiêm ngặt. Không dùng USDC `transferFrom` với lượng < 10⁻⁶ USDC.

### 1.5 Contract Addresses (Arc Testnet)

| Contract | Address |
|---|---|
| **USDC (ERC-20, 6 dec)** | `0x3600000000000000000000000000000000000000` |
| **EURC** | `0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a` |
| **USYC** (yield-bearing) | `0xe9185F0c5F296Ed1797AaE4238D26CCaBEadb86C` |
| **CCTP TokenMessengerV2** | `0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA` |
| **CCTP MessageTransmitterV2** | `0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275` |
| **CCTP Domain** | **26** |
| **Gateway GatewayWallet** | `0x0077777d7EBA4688BDeF3E311b846F25870A19B9` |
| **Gateway GatewayMinter** | `0x0022222ABE238Cc2C7Bb1f21003F0a260052475B` |
| **Memo** | `0x9702466268ccF55eAB64cdf484d272Ac08d3b75b` |
| **Multicall3From** | `0xEb7cc06E3D3b5F9F9a5fA2B31B477ff72bB9c8b6` |
| **Permit2** | `0x000000000022D473030F116dDEE9F6B43aC78BA3` |
| **StableFX FxEscrow** | `0x867650F5eAe8df91445971f14d89fd84F0C9a9f8` |
| **CREATE2 Factory** | `0x4e59b44847b379578588920cA78FbF26c0B4956C` |
| **Multicall3** | `0xcA11bde05977b3631167028862bE2a173976CA11` |

### 1.6 Arc App Kit SDK — Capabilities

| Capability | Mô tả | Token hỗ trợ |
|---|---|---|
| **Bridge** | Cross-chain USDC transfer qua CCTP | USDC only |
| **Swap** | Đổi token trong cùng chain | USDC · EURC · USDT · USDe · DAI · PYUSD · NATIVE + bất kỳ token có liquidity |
| **Send** | Wallet-to-wallet cùng chain | Bất kỳ token |
| **Unified Balance** | Gộp USDC nhiều chain, spend tức thời | USDC only |

### 1.7 Supported Chains — Mainnet (Bridge + Send)

Arbitrum · Avalanche · Base · Codex · EDGE · Ethereum · HyperEVM · Ink · Linea · Monad · Morph · OP Mainnet · Plume · Polygon PoS · Sei · **Solana** · Sonic · Unichain · World Chain · XDC · **Arc Mainnet** (20+ chains)

---

## 2. LANDING PAGE (`/`)

### 2.1 Navbar (sticky)
- Logo + tên app (trái)
- Menu: Bridge · Messenger · Docs
- **Connect Wallet** button (phải) — RainbowKit
- Khi đã connect: avatar + địa chỉ truncated + chain badge

### 2.2 Sections

**Hero**
- Headline: "Bridge USDC Across 20+ Chains — Powered by Arc"
- Sub-headline: Sub-second finality · $0.01 gas · Secured by Circle CCTP
- CTA: "Launch Bridge" / "Open Messenger"
- Background: animated chain network

**Live Stats** (REST API)
- Total Bridge Volume (USDC)
- Total Transactions
- Chains Supported: 20+
- Avg Finality: < 1s

**Products** — 3 cards: Token Bridge · Messenger · Unified Balance

**Supported Chains** — Logo grid (20+ icons, animated, tooltip)

**How It Works** — 4 bước visual (Bridge flow)

**Why Arc?** — 4 feature cards:
- Sub-second finality vs ~15 min bridges
- Gas = $0.01 USDC (không cần hold ETH)  
- CCTP Security — Circle-audited protocol
- EVM Compatible — deploy Solidity bình thường

**Footer** — Links · Social (X, Discord) · Docs · Terms · Privacy

---

## 3. TOKEN BRIDGE (`/token`)

### 3.1 Cơ chế — Circle CCTP qua App Kit

```
kit.bridge({
  from: { adapter: viemAdapter, chain: "Ethereum_Mainnet" },
  to:   { adapter: viemAdapter, chain: "Arc_Mainnet" },
  amount: "100.00",               // USDC, human-readable string
  config: {
    speed: "FAST",                // FAST (có CCTP fee) | SLOW (free, chậm hơn)
    feeRecipient: "0x...",        // optional: thu custom fee
    customFee: "1.00",            // optional: 1 USDC custom fee (90% về app, 10% về Arc)
  }
})
```

**Flow nội bộ CCTP:**
1. `approve` — user approve USDC spend
2. `burn` — CCTP burn USDC trên source chain
3. `attest` — Circle attestation service (chỉ FAST transfer: ~20s; SLOW: ~13 phút)
4. `mint` — CCTP mint USDC trên destination chain

### 3.2 Fee Structure (đầy đủ)

| Fee | Ai thu | Khi nào |
|---|---|---|
| **Custom fee** (optional) | App (90%) + Arc (10%) | Nếu app config `customFee` |
| **CCTP protocol fee** | Circle CCTP | Chỉ FAST transfer |
| **Forwarding Service fee** | Circle | Nếu dùng Forwarding Service |
| **Gas fee source chain** | Network miners | Luôn có |
| **Gas fee Arc** | Arc validators | ~$0.01 USDC |

> ⚠️ Custom fee được **cộng thêm** vào bridge amount, không trừ vào. User ký transaction = `amount + customFee`. Fee recipient phải là địa chỉ trên **source chain**.

### 3.3 Transfer Speed
- **FAST** — Sử dụng CCTP Fast Transfer, ~20–30 giây, có CCTP fee
- **SLOW** — Standard CCTP, ~13 phút, không có CCTP fee
- → Mặc định dùng FAST, cho phép user chọn để tiết kiệm phí

### 3.4 User Flow

```
[Connect Wallet]
    ↓
[Chọn From Chain] ← 20+ chains
[Chọn To Chain]
    ↓
[Token: USDC] ← chỉ có USDC cho bridge
[Nhập amount] → kiểm tra: balance đủ = amount + custom fee + gas
[Recipient address] → default = ví hiện tại
    ↓
[Fee Preview breakdown:]
  - Bridge amount:         100.00 USDC
  - App fee (1%):          +  1.00 USDC  ← nếu có
  - CCTP protocol fee:     -  0.10 USDC  ← nếu FAST
  - Forwarding fee:        -  0.20 USDC  ← nếu dùng Forwarding
  - Gas (source):          ~  0.002 ETH
  - Gas (Arc dest):        ~  $0.01 USDC
  - You receive:           99.70 USDC
  - Estimated time:        ~30 seconds (FAST)
    ↓
[Click "Bridge Now"]
    ↓
Step 1/4 — Wallet: "Approve USDC"       → Confirm
Step 2/4 — Wallet: "Burn USDC (CCTP)"   → Confirm
Step 3/4 — Attesting...                 (auto, Circle)
Step 4/4 — Minting on [destination]...  (auto, Forwarding)
    ↓
[✅ Success — 99.70 USDC received on Arc]
[View on ArcScan] [View on Etherscan]
```

### 3.5 Giao diện Bridge Panel

```
┌─────────────────────────────────────────┐
│  Token: [USDC ▼]                        │
├─────────────────────────────────────────┤
│  From: [Ethereum     ▼]  Balance: 250.00│
│  ┌───────────────────────────────────┐  │
│  │  100.00                     [MAX] │  │
│  └───────────────────────────────────┘  │
│                   ⇅                     │
│  To:   [Arc Network  ▼]                 │
├─────────────────────────────────────────┤
│  Recipient:  [0x...same...] [✏️ edit]   │
├─────────────────────────────────────────┤
│  Speed:  ● Fast (~30s)  ○ Slow (~13min) │
├─────────────────────────────────────────┤
│  Bridge amount:        100.00 USDC      │
│  App fee (1%):         + 1.00 USDC      │
│  CCTP fee (Fast):      - 0.10 USDC      │
│  Forwarding fee:       - 0.20 USDC      │
│  You receive:          ≈ 99.70 USDC     │
│  Estimated time:       ~30 seconds      │
├─────────────────────────────────────────┤
│         [   Bridge Now   ]              │
└─────────────────────────────────────────┘
```

### 3.6 History Tab

Bảng lịch sử:
- TxHash (source) · From → To · Amount · Fee · Status · Timestamp
- Status: `pending` / `attesting` / `minting` / `completed` / `failed`
- Click row → Detail modal: 2 explorer links (source + destination)
- Filter: chain, status, date range

### 3.7 Error Recovery

App Kit cung cấp `bridge-error-recovery` flow. Nếu burn thành công nhưng mint thất bại:
- User có thể retry mint sau
- UI hiển thị trạng thái rõ ràng + nút "Retry Mint"
- Tham khảo: `docs.arc.network/app-kit/references/bridge-error-recovery`

### 3.8 Cross-Chain Swap (Token-to-Token Bridge)

Để hỗ trợ các token không phải USDC (ví dụ: EURC), hệ thống sử dụng quy trình **Swap-Bridge-Swap**:

1. **Step 1 (Source):** `kit.swap()` — Đổi Source Token (EURC) sang USDC trên Source Chain.
2. **Step 2 (Bridge):** `kit.bridge()` — Bridge USDC sang Arc Network.
3. **Step 3 (Dest):** `kit.swap()` — Đổi USDC sang Destination Token (EURC) trên Arc Network.

**Lưu ý kỹ thuật:**
- Mỗi bước yêu cầu 1-2 lần ký (Approve + Exec).
- Frontend quản lý state "Multi-step Tx" để dẫn dắt user qua từng bước.
- Nếu gãy ở bất kỳ bước nào, hệ thống cung cấp nút "Resume" dựa trên transaction history lưu ở Backend.

---

## 4. MESSENGER (`/zkmessenger`)

### 4.1 Kiến trúc

Messenger **không** là tính năng có sẵn của App Kit. Đây là custom dApp xây trên Arc:
- **Smart contract** `MessengerContract.sol` deploy trên Arc Network
- **Message content** lưu trên IPFS (hash on-chain)
- **Nếu user gửi từ chain khác** → dùng App Kit bridge USDC fee nhỏ về Arc → sau đó gọi contract

```
User (any chain)
    │
    ├─ 1. Upload content lên IPFS → lấy CID
    ├─ 2. [Nếu không trên Arc] Bridge nhỏ USDC về Arc qua kit.bridge()
    ├─ 3. Gọi MessengerContract.sendMessage(recipient, CID, metadata)
    │     Gas: ~$0.01 USDC trên Arc
    │
Arc Network (MessengerContract)
    ├─ 4. Lưu message record on-chain (emit MessageSent event)
    │
Backend Indexer
    └─ 5. Detect event → update DB → push notification
```

### 4.2 Smart Contract — MessengerContract.sol

Deploy trên: **Arc Testnet** (Chain ID: 5042002)

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// ⚠️ Arc-specific notes:
// - Gas token = USDC, không phải ETH
// - Không dùng block.prevrandao (luôn = 0)
// - Không dùng SELFDESTRUCT với value
// - Timestamp có thể trùng giữa các block

contract MessengerContract {
    struct Message {
        bytes32  id;
        address  sender;
        string   senderChain;
        address  recipient;
        string   recipientChain;
        string   contentCID;      // IPFS CID
        string   subject;         // optional
        uint256  timestamp;
        bool     isRead;
    }

    mapping(bytes32 => Message) public messages;
    mapping(address => bytes32[]) public inbox;
    mapping(address => bytes32[]) public outbox;

    event MessageSent(
        bytes32 indexed id,
        address indexed sender,
        address indexed recipient,
        string senderChain,
        string recipientChain,
        string contentCID,
        uint256 timestamp
    );
    event MessageRead(bytes32 indexed id, address indexed reader);

    // Fee: nhỏ USDC để chống spam (optional)
    uint256 public messageFee = 0;  // owner-configurable

    function sendMessage(
        address recipient,
        string calldata recipientChain,
        string calldata senderChain,
        string calldata contentCID,
        string calldata subject
    ) external returns (bytes32 messageId);

    function markAsRead(bytes32 messageId) external;

    function getInbox(address user, uint256 offset, uint256 limit)
        external view returns (Message[] memory);

    function getOutbox(address user, uint256 offset, uint256 limit)
        external view returns (Message[] memory);
}
```

**Security requirements:**
- `ReentrancyGuard` (OpenZeppelin)
- `Pausable` — owner có thể pause khi cần
- `Ownable` — chỉ owner set fee, pause
- Validate: `recipient != address(0)`, `contentCID` không rỗng
- Không dùng `block.prevrandao` cho message ID — dùng `keccak256(abi.encodePacked(sender, recipient, block.number, nonce))`

### 4.3 User Flow — Gửi tin nhắn

```
[Connect Wallet]
    ↓
[Chọn Sender Chain] ← auto-detect
[Chọn Receiver Chain]
[Nhập Recipient Address]
    ↓
[Compose Message]
  - Rich text editor (TipTap)
  - Attach file → upload IPFS → lấy CID
  - Subject (optional)
    ↓
[Fee Preview]
  - IPFS pin fee: ~$0.01
  - Arc gas: ~$0.01 USDC
  - Bridge fee (nếu không trên Arc): ~CCTP fee
    ↓
[Send Message]
    ↓
[Upload file IPFS → CID]
    ↓
[Nếu wallet không trên Arc: bridge small USDC về Arc]
    ↓
[Wallet: Confirm MessengerContract.sendMessage()]
    ↓
[Success + Message ID + ArcScan link]
```

### 4.4 Giao diện

**Compose Panel:**
```
┌────────────────────────────────────────────┐
│  From: [Ethereum    ▼]  To: [Arc Network ▼]│
│  Recipient: [0x...]                         │
│  Subject: [...]                (optional)   │
├────────────────────────────────────────────┤
│  [B] [I] [Code] [Link] [—] [Ul] [Ol]       │
│  ┌──────────────────────────────────────┐  │
│  │                                      │  │
│  │  Hello! Message content here...      │  │
│  │                                      │  │
│  └──────────────────────────────────────┘  │
│  📎 Drag & drop or click to attach         │
│     [file.pdf  2.3MB ×]                     │
├────────────────────────────────────────────┤
│  Estimated fee: ~$0.02                      │
│  [        Send Message        ]             │
└────────────────────────────────────────────┘
```

**Inbox / Sent Tabs:**
- Sender addr (truncated) · From chain · Subject preview · Time · "New" badge
- Click → Message Detail Modal

**Message Detail Modal:**
- Rendered rich text content
- Attachments: icon · name · size · Download (IPFS link)
- Metadata: Message ID · From/To chain · Timestamp
- ArcScan tx link · IPFS content link
- [Mark as Read] button nếu unread

---

## 5. KIẾN TRÚC HỆ THỐNG

### 5.1 Sơ đồ tổng quan

```
┌──────────────────────────────────────────────────────────────┐
│                    FRONTEND (React + TypeScript)              │
│                                                               │
│  / Landing     /token Token Bridge    /zkmessenger Messenger  │
│                                                               │
│  Arc App Kit SDK (@circle-fin/app-kit)                        │
│    kit.bridge() │ kit.swap() │ kit.send() │ unifiedBalance    │
│                                                               │
│  Adapters: @circle-fin/adapter-viem-v2 (EVM)                 │
│            @circle-fin/adapter-solana-kit (Solana)            │
│            @circle-fin/adapter-circle-wallets (Circle)        │
│                                                               │
│  Wallet: wagmi v2 + viem + RainbowKit                        │
└────────────────────┬─────────────────────────────────────────┘
                     │ REST + WebSocket
┌────────────────────▼─────────────────────────────────────────┐
│                    BACKEND API (Node.js + TypeScript)          │
│                                                               │
│  /api/stats       Live bridge stats, TVB                     │
│  /api/history     Bridge tx history (per wallet)             │
│  /api/messages    Message CRUD, inbox/sent                    │
│  /api/upload      IPFS upload proxy                          │
│  WS /ws           Real-time tx status updates                │
│                                                               │
│  Services: BridgeIndexer │ MessageIndexer │ NotificationSvc   │
└──────┬─────────────────┬────────────────────┬────────────────┘
       │                 │                    │
┌──────▼──────┐  ┌───────▼────────┐  ┌───────▼──────────┐
│ Arc Network │  │ Circle CCTP    │  │  IPFS (Pinata)   │
│ Chain ID    │  │ (Bridge infra) │  │  Message files   │
│ 5042002     │  │                │  │  Attachments     │
│             │  │ 20+ EVM chains │  │                  │
│ Messenger   │  │ Solana         │  │  CID → content   │
│ Contract    │  │                │  │                  │
└─────────────┘  └────────────────┘  └──────────────────┘
       │
┌──────▼──────────────────┐
│  PostgreSQL + Redis      │
│  Tx history · Messages   │
│  Stats cache             │
└──────────────────────────┘
```

### 5.2 Frontend Stack

```json
{
  "@circle-fin/app-kit": "latest",
  "@circle-fin/adapter-viem-v2": "latest",
  "@circle-fin/bridge-kit": "latest",
  "viem": "^2.x",
  "wagmi": "^2.x",
  "@rainbow-me/rainbowkit": "^2.x",
  "@tiptap/react": "latest",
  "@tiptap/extension-placeholder": "latest",
  "zustand": "^4.x",
  "@tanstack/react-query": "^5.x",
  "framer-motion": "^11.x",
  "tailwindcss": "^3.x",
  "react": "^18.x",
  "typescript": "^5.x"
}
```

### 5.3 Backend Stack

```json
{
  "fastify": "^4.x",
  "@prisma/client": "^5.x",
  "ioredis": "^5.x",
  "bullmq": "^5.x",
  "viem": "^2.x",
  "pinata": "latest",
  "ws": "^8.x"
}
```

**Database schema (tóm tắt):**
```sql
-- Bridge transactions
bridge_txs(id, wallet, from_chain, to_chain, amount, fee, status, 
           source_tx_hash, dest_tx_hash, steps_json, created_at)

-- Messages
messages(id, sender, sender_chain, recipient, recipient_chain, 
         subject, content_cid, arc_tx_hash, is_read, created_at)

-- Stats (aggregated cache)
stats(id, total_volume_usdc, total_txs, updated_at)
```

### 5.4 Smart Contract Stack

```json
{
  "hardhat": "^2.x",
  "@nomicfoundation/hardhat-toolbox": "^4.x",
  "@openzeppelin/contracts": "^5.x",
  "solidity": "^0.8.20"
}
```

**Hardhat config cho Arc:**
```javascript
networks: {
  arc_testnet: {
    url: "https://rpc.testnet.arc.network",
    chainId: 5042002,
    accounts: [process.env.DEPLOYER_PRIVATE_KEY],
    // Gas denomination = USDC trên Arc
  }
}
```

### 5.5 Arc Network Config (Frontend)

```typescript
import { defineChain } from 'viem'

export const arcTestnet = defineChain({
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: {
    name: 'USDC',
    symbol: 'USDC',
    decimals: 18,           // native USDC = 18 decimals
  },
  rpcUrls: {
    default: { http: ['https://rpc.testnet.arc.network'] },
  },
  blockExplorers: {
    default: { name: 'ArcScan', url: 'https://testnet.arcscan.app' },
  },
})

// ⚠️ USDC ERC-20 interface dùng 6 decimals, native dùng 18
// Luôn dùng ERC-20 interface cho display và transfer
// Contract: 0x3600000000000000000000000000000000000000
```

---

## 6. BẢO MẬT

### 6.1 Smart Contract (MessengerContract)
- `ReentrancyGuard` — bảo vệ hàm `sendMessage` nếu thu fee
- `Pausable` + `Ownable` — admin control
- Message ID: dùng `keccak256(abi.encodePacked(sender, recipient, block.number, nonce))` — **không** dùng `prevrandao`
- USDC amount validation: kiểm tra `messageFee >= 1e-6` nếu thu phí
- Audit bắt buộc trước mainnet

### 6.2 Frontend
- Validate address: checksum + format trước submit
- Amount validation: > 0, ≤ balance, ≤ CCTP max limit
- Hiển thị đầy đủ fee breakdown trước confirm — người dùng thấy: bridge amount + custom fee + expected receive
- Rate limiting: giới hạn message submit (backend)
- Content Security Policy headers

### 6.3 Backend
- SIWE (Sign-In With Ethereum) cho auth
- Rate limiting: 10 bridge requests/min per wallet, 5 messages/min
- Input sanitization (message content trước khi upload IPFS)
- File type whitelist cho attachments: jpg/png/gif/pdf/txt/md (max 10MB)

### 6.4 Arc-Specific
- Không giả định timestamp tăng nghiêm ngặt (nhiều block cùng timestamp)
- USDC blocklist: nếu user bị blocklist, tx sẽ bị reject ở pre-mempool — hiển thị error rõ
- Compliance tools: tích hợp Elliptic hoặc TRM Labs nếu cần wallet screening

---

## 7. DATA FLOW — USDC DECIMALS (Critical)

```
Arc native USDC:
  - Dùng: gas fees, native balance
  - Decimals: 18
  - Ví dụ: 1 USDC = 1_000_000_000_000_000_000 (1e18)

Arc USDC ERC-20 interface:
  - Dùng: transferFrom, approve, display, App Kit
  - Decimals: 6
  - Contract: 0x3600000000000000000000000000000000000000
  - Ví dụ: 1 USDC = 1_000_000 (1e6)

App Kit (kit.bridge, kit.send, v.v.):
  - Nhận vào: human-readable decimal string "100.00"
  - Tự xử lý conversion nội bộ

⚠️ KHÔNG mix 2 representation. Luôn dùng ERC-20 (6 dec) cho UI và accounting.
```

---

## 8. OPEN QUESTIONS (Cần quyết định trước khi viết spec chi tiết)

| # | Câu hỏi | Tùy chọn | Tác động |
|---|---|---|---|
| 1 | Bridge chỉ USDC hay cần thêm token? | **Swap + Bridge flow (EURC, v.v.)** | Đã chốt: Hỗ trợ đa token qua Swap |
| 2 | Transfer speed mặc định? | FAST (nhanh, có phí) · SLOW (chậm, miễn phí) | UX vs cost |
| 3 | Thu custom bridge fee không? | Có (App monetization) · Không | Revenue model; nếu "Có": set % |
| 4 | Messenger fee để chống spam? | 0 (free) · $0.01 USDC per msg | UX vs anti-spam |
| 5 | Decentralized storage? | IPFS (Pinata) · Arweave · chỉ on-chain hash | Permanence vs cost |
| 6 | Unified Balance feature Phase 1? | Có · Để Phase 2 | Scope |
| 7 | Auth cho backend? | SIWE · JWT · Không cần | Privacy |
| 8 | Node provider? | Alchemy · QuickNode · dRPC · Blockdaemon | Reliability |
| 9 | Compliance screening? | Elliptic · TRM Labs · Không | Regulatory |
| 10 | Mainnet vs Testnet only? | Testnet only (Phase 1) · Mainnet ngay | Risk |

---

## 9. PHÂN CHIA PHASES

### Phase 1 — MVP Token Bridge (4–6 tuần)
- [ ] Landing Page (static stats placeholder)
- [ ] Arc Network config (Chain ID 5042002, RPC, USDC contract)
- [ ] Token Bridge UI — USDC, 5 chains (ETH, Base, Arbitrum, OP, Arc)
- [ ] Wallet: MetaMask + WalletConnect (RainbowKit)
- [ ] Bridge flow: App Kit `kit.bridge()` + fee breakdown display
- [ ] Transaction progress: real-time steps từ App Kit
- [ ] Transaction history: local storage + backend API
- [ ] Backend API: /stats, /history, WebSocket tx updates
- [ ] Testnet deploy + E2E testing
- [ ] Setup MCP arc-docs cho dev team

### Phase 2 — Messenger (3–4 tuần)
- [ ] MessengerContract.sol viết + test + deploy Arc Testnet
- [ ] Messenger UI: Compose, Inbox, Sent, Detail
- [ ] TipTap rich text editor
- [ ] IPFS integration (Pinata)
- [ ] Backend: MessageIndexer, notification
- [ ] E2E test cross-chain message flow

### Phase 3 — Mở rộng (ongoing)
- [ ] Thêm chains (Solana, Avalanche, Polygon, v.v.)
- [ ] Slow vs Fast transfer speed selector
- [ ] Custom bridge fee (monetization)
- [ ] Unified Balance UI
- [ ] Cross-chain Swap+Bridge single flow
- [ ] Live stats trên Landing Page (real backend data)
- [ ] Mobile optimization
- [ ] Smart contract audit → Mainnet

---

## 10. CHECKLIST TRƯỚC KHI CODE

- [ ] Setup MCP arc-docs: `claude mcp add --transport http arc-docs https://docs.arc.network/mcp`
- [ ] Install Circle Skills: `/plugin marketplace add circlefin/skills`
- [ ] Có USDC testnet từ https://faucet.circle.com
- [ ] Verify Arc Testnet kết nối (Chain ID 5042002)
- [ ] Check contract addresses mới nhất tại docs.arc.network/arc/references/contract-addresses
- [ ] Confirm Kit Key từ Circle Console (cho `kit.swap()`)
- [ ] Chọn node provider (Alchemy / QuickNode / dRPC)
- [ ] Quyết định 8 Open Questions ở mục 8 trước khi viết sub-specs

---

## 11. ĐỊNH NGHĨA THUẬT NGỮ

| Thuật ngữ | Định nghĩa |
|---|---|
| Arc Network | L1 blockchain EVM-compatible, gas = USDC, finality < 1s, built by Circle |
| App Kit | `@circle-fin/app-kit` — SDK cho bridge/swap/send/unified-balance |
| CCTP | Circle Cross-Chain Transfer Protocol — burn/mint USDC cross-chain |
| CCTP Domain | Số định danh chain trong CCTP. Arc Testnet = **26** |
| Malachite BFT | Consensus engine của Arc (Tendermint-based), permissioned validators |
| Reth | Rust EVM execution layer của Arc, Prague hard fork |
| Fast Transfer | CCTP bridge ~20–30s, có protocol fee |
| Slow Transfer | CCTP bridge ~13 phút, không có protocol fee |
| Custom fee | App fee thu từ user (90% về app, 10% về Arc) |
| Forwarding Service | Circle service tự mint ở destination, thu service fee |
| Unified Balance | Circle Gateway — gộp USDC nhiều chain, spend tức thời |
| ArcScan | Block explorer Arc Testnet: testnet.arcscan.app |
| Kit Key | API key từ Circle Console, cần cho `kit.swap()` |
| IPFS CID | Content Identifier — địa chỉ file trên IPFS |
| MessengerContract | Custom Solidity contract deploy trên Arc, lưu message metadata |
| SIWE | Sign-In With Ethereum — auth bằng wallet signature |

---

*Master Spec v3.0 — Arc Network / Circle stack. Đã cross-check với docs.arc.network (llms.txt + contract addresses + EVM compatibility + bridge fees + chain config).*  
*Tiếp theo: SPEC_FRONTEND.md · SPEC_BACKEND.md · SPEC_SMARTCONTRACT.md*
