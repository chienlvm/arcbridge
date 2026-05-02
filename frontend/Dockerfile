# frontend/Dockerfile
FROM node:20-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Set environment variables for build time
# These can be overridden by --build-arg
ARG VITE_API_URL=https://arcbridge.chienlvm.network/api
ARG VITE_WS_URL=wss://arcbridge.chienlvm.network
ARG VITE_PROJECT_ID=430861789fe141d9f695c7d6613138cb
ARG VITE_MESSENGER_CONTRACT_ADDRESS=0x485892646acfca354f3cc2b1735c6bbb09ed6059
ARG VITE_IPFS_GATEWAY=https://tomato-advisory-jellyfish-848.mypinata.cloud

ENV VITE_API_URL=$VITE_API_URL
ENV VITE_WS_URL=$VITE_WS_URL
ENV VITE_PROJECT_ID=$VITE_PROJECT_ID
ENV VITE_MESSENGER_CONTRACT_ADDRESS=$VITE_MESSENGER_CONTRACT_ADDRESS
ENV VITE_IPFS_GATEWAY=$VITE_IPFS_GATEWAY

RUN npm run build

FROM nginx:stable-alpine

# Copy built files
COPY --from=builder /app/dist /usr/share/nginx/html

# Custom nginx config for SPA routing
RUN echo 'server { \
    listen 80; \
    location / { \
        root /usr/share/nginx/html; \
        index index.html index.htm; \
        try_files $uri $uri/ /index.html; \
    } \
}' > /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
