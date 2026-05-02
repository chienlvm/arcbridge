#!/bin/bash

# Arc Bridge VPS Initial Setup Script
# Run this ONLY ONCE on a fresh Ubuntu VPS

echo "🌟 Starting VPS Infrastructure Setup..."

# 1. Update System
sudo apt update && sudo apt upgrade -y

# 2. Install Node.js v22
echo "🟢 Installing Node.js v22..."
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# 3. Install Essential Tools (Postgres, Redis, Nginx, Git)
echo "🟢 Installing Postgres, Redis, Nginx..."
sudo apt install -y postgresql postgresql-contrib redis-server nginx git

# 4. Install PM2 globally
echo "🟢 Installing PM2..."
sudo npm install -g pm2

# 5. Configure PostgreSQL
echo "🟢 Configuring PostgreSQL Database..."
# Create database and user (Modify password if needed)
DB_NAME="arcbridge"
DB_USER="arcuser"
DB_PASS="arcpassword"

sudo -u postgres psql -c "CREATE DATABASE $DB_NAME;"
sudo -u postgres psql -c "CREATE USER $DB_USER WITH PASSWORD '$DB_PASS';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;"
sudo -u postgres psql -c "ALTER DATABASE $DB_NAME OWNER TO $DB_USER;"

# 6. Start Services
sudo systemctl enable redis-server
sudo systemctl start redis-server
sudo systemctl enable postgresql
sudo systemctl start postgresql

echo "✅ Infrastructure Setup Complete!"
echo "Node version: $(node -v)"
echo "NPM version: $(npm -v)"
echo "PM2 version: $(pm2 -v)"
echo "------------------------------------------------"
echo "🚀 Next steps:"
echo "1. Clone your repo: git clone https://github.com/chienlvm/arcbridge.git"
echo "2. Setup your .env files in backend/ and frontend/"
echo "3. Run ./deploy.sh to start the app"
