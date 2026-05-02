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

## 🏁 Getting Started (Manual Deployment)

This project is optimized for deployment on **Ubuntu** with **Node.js v22+**.

### 1. System Requirements
- Node.js v22+ (Current: v22.22.2)
- PostgreSQL v15+
- Redis Server
- Nginx
- PM2 (Process Manager)

### 2. Infrastructure Setup (Ubuntu)
```bash
# Install Redis & Postgres
sudo apt update
sudo apt install -y postgresql postgresql-contrib redis-server nginx

# Setup Database
sudo -u postgres psql -c "CREATE DATABASE arcbridge;"
sudo -u postgres psql -c "CREATE USER arcuser WITH PASSWORD 'arcpassword';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE arcbridge TO arcuser;"
sudo -u postgres psql -c "ALTER DATABASE arcbridge OWNER TO arcuser;"

# Install PM2 globally
sudo npm install -g pm2
```

### 3. Backend Deployment
```bash
cd backend
npm install
cp .env.example .env # Update DATABASE_URL and secrets
npx prisma migrate deploy
npm run build
pm2 start dist/server.js --name arc-backend
```

### 4. Frontend Deployment
```bash
cd frontend
npm install
npm run build # Generates the /dist folder
```

### 5. Nginx Configuration
Create a site configuration at `/etc/nginx/sites-available/arcbridge`:
```nginx
server {
    listen 80;
    server_name arcbridge.chienlvm.network;

    location / {
        root /path/to/arcbridge/frontend/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:3000/api;
        proxy_set_header Host $host;
    }

    location /ws {
        proxy_pass http://localhost:3000/ws;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
    }
}
```

## 📄 License
...

© 2026 Arc Network. All rights reserved. Built with Circle CCTP.
