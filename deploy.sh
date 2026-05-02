#!/bin/bash

# Arc Bridge Deployment Script
# Usage: chmod +x deploy.sh && ./deploy.sh

echo "🚀 Starting Deployment..."

# 1. Pull latest code (optional, uncomment if running on VPS)
# git pull origin main

# 2. Setup Backend
echo "📦 Setting up Backend..."
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run build

# Restart or Start Backend with PM2
pm2 describe arc-backend > /dev/null
if [ $? -eq 0 ]; then
  echo "🔄 Restarting Backend..."
  pm2 restart arc-backend
else
  echo "🟢 Starting Backend for the first time..."
  pm2 start dist/server.js --name arc-backend
fi

# 3. Setup Frontend
echo "📦 Setting up Frontend..."
cd ../frontend
npm install
npm run build

echo "✅ Deployment Complete!"
echo "💡 Note: Ensure your Nginx root points to: $(pwd)/dist"
echo "💡 Check logs with: pm2 logs arc-backend"
