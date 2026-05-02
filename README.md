# Arc Bridge 🌉

The next-generation cross-chain interoperability platform. Fast, secure, and native USDC bridging powered by **Circle CCTP** and **Arc Network**, featuring an integrated **Threaded Messenger** for cross-chain communication.

<p align="center">
  <img src="https://docs.arc.network/img/logo.svg" alt="Arc Network Logo" width="200" />
</p>

## 🚀 Key Features

- **Native Bridging**: Utilizes Circle's Cross-Chain Transfer Protocol (CCTP) to burn and mint native USDC—no wrapped assets, no liquidity pools, zero slippage.
- **Threaded Messenger**: A modern, chat-like interface for sending messages across chains, indexed via IPFS and secured on-chain.
- **Real-time Updates**: Live transaction tracking and instant message delivery using WebSockets.
- **Secure by Design**: Built with SIWE (Sign-In with Ethereum) and robust smart contract architecture.

## 🏗 Project Structure

The project is organized as a multi-package monorepo:

- [**`/frontend`**](./frontend): React + Vite application with Tailwind CSS and Reown AppKit.
- [**`/backend`**](./backend): Fastify server with Prisma ORM, Redis/BullMQ for background tasks, and WebSocket support.
- [**`/contracts`**](./contracts): Solidity smart contracts managed with Foundry (Arc Bridge & Messenger).

## 🛠 Tech Stack

| Component | Technology |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, Framer Motion |
| **Web3** | Wagmi, Viem, Reown AppKit (Web3Modal), Circle CCTP SDK |
| **Backend** | Fastify, Node.js, Prisma, PostgreSQL |
| **Real-time** | WebSockets (Fastify-WebSocket) |
| **Queue/Cache** | Redis, BullMQ |
| **Storage** | IPFS (Pinata) |
| **Contracts** | Solidity, Foundry |

## 🌐 Powered by Arc Network

Arc Bridge is built on the **Arc Network**, a purpose-built Layer-1 blockchain designed specifically for financial applications and stablecoin interoperability.

- **USDC as Native Gas**: No need for a separate volatile gas token. Transaction fees are denominated in USDC, ensuring predictable costs (~$0.01 per tx).
- **Sub-second Finality**: Powered by the **Malachite BFT** consensus engine, Arc delivers deterministic finality in under one second with no risk of chain reorganization.
- **EVM Compatibility**: Full support for Solidity, Foundry, and Hardhat, allowing for seamless deployment and integration with the Ethereum ecosystem.
- **Deterministic Scaling**: Optimized for real-world economic activity with predictable fee mechanisms (EIP-1559 style).

## 📜 Smart Contracts

The messaging core is powered by the **MessengerContract** deployed on the Arc Network.

### Key Functions
- `sendMessage`: Encapsulates message metadata and IPFS CID. Supports optional fees and cross-chain tracking.
- `getInbox / getOutbox`: Efficiently retrieves message history with built-in pagination.
- `markAsRead`: Updates message status on-chain for read-receipt synchronization.

### Deployment (Foundry)

1. **Install dependencies**:
   ```bash
   cd contracts
   forge install
   ```

2. **Compile**:
   ```bash
   forge build
   ```

3. **Deploy to Arc Testnet**:
   ```bash
   forge create --rpc-url https://rpc.testnet.arc.network \
     --private-key <YOUR_PRIVATE_KEY> \
     src/MessengerContract.sol:MessengerContract \
     --constructor-args <OWNER_ADDRESS>
   ```

---

## 🏁 Getting Started

### Prerequisites

- Node.js (v20+)
- Docker & Docker Compose
- Foundry (for contracts)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/chienlvm/arcbridge.git
   cd arcbridge
   ```

2. **Backend Setup:**
   ```bash
   cd backend
   cp .env.example .env
   # Fill in DATABASE_URL, REDIS_URL, PINATA_JWT, etc.
   npm install
   npx prisma generate
   ```

3. **Frontend Setup:**
   ```bash
   cd ../frontend
   cp .env.example .env
   # Fill in VITE_PROJECT_ID, VITE_API_URL, etc.
   npm install
   ```

### Running Locally

You can run each part separately using `npm run dev`, or use Docker for a production-like environment:

```bash
# Start everything with Docker
docker compose up -d --build
```

The app will be available at:
- **Frontend**: `http://localhost:8181`
- **Backend**: `http://localhost:3100`

## 📦 Deployment

This project is configured for deployment on an Ubuntu VPS using Docker and Nginx.

1. Point your domain (e.g., `arcbridge.chienlvm.network`) to your VPS IP.
2. Configure Nginx as a reverse proxy for ports `8181` (frontend) and `3100` (backend).
3. Use Certbot for SSL.
4. Run `docker compose up -d` on the server.

## 📄 License

© 2026 Arc Network. All rights reserved. Built with Circle CCTP.
