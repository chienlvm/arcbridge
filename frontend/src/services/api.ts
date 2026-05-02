import axios from 'axios';

// Backend prefix: /api/v1
const VITE_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const API_URL = VITE_API_URL.endsWith('/v1') ? VITE_API_URL : `${VITE_API_URL}/v1`;

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to add Auth Token (SIWE/JWT)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('arc_bridge_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ---------------------------------------------------------------------------
// Auth service — SIWE flow
// ---------------------------------------------------------------------------
export const authService = {
  /** Step 1: Get nonce for SIWE message */
  getNonce: (wallet: string) =>
    api.get<{ nonce: string; expiresAt: string }>('/auth/nonce', { params: { wallet } }),

  /** Step 2: Submit signed SIWE message → receive JWT */
  verify: (message: string, signature: string) =>
    api.post<{ token: string }>('/auth/verify', { message, signature }),

  /** Logout (invalidate session on client side) */
  logout: () => api.post('/auth/logout'),
};

// ---------------------------------------------------------------------------
// Bridge — public endpoints
// ---------------------------------------------------------------------------
export const bridgeService = {
  /** GET /bridge/estimate — public (no auth) */
  estimateFees: (params: {
    fromChain: string;
    toChain: string;
    amount: string;
    speed?: 'FAST' | 'SLOW';
  }) => api.get('/bridge/estimate', { params }),

  /** GET /bridge/history — auth required; wallet resolved from JWT */
  getHistory: (options?: { page?: number; limit?: number; status?: string; fromChain?: string }) =>
    api.get('/bridge/history', { params: options }),

  /** GET /stats — global stats */
  getStats: () => api.get('/stats'),
};

// ---------------------------------------------------------------------------
// Bridge Transaction Lifecycle — auth required
// ---------------------------------------------------------------------------
export const bridgeTxService = {
  /** POST /bridge/tx — create a new bridge tx record */
  create: (data: {
    wallet: string;
    sourceToken: string;
    destToken: string;
    amount: string;
    fromChain: string;
    toChain: string;
    fromChainId: number;
    toChainId: number;
    recipient: string;
    speed?: 'FAST' | 'SLOW';
    customFee?: string;
    cctpFee?: string;
  }) =>
    api.post('/bridge/tx', {
      fromChain:   data.fromChain,
      toChain:     data.toChain,
      fromChainId: data.fromChainId,
      toChainId:   data.toChainId,
      sourceToken: data.sourceToken,
      destToken:   data.destToken,
      amount:      data.amount,
      recipient:   data.recipient,
      speed:       data.speed ?? 'FAST',
      customFee:   data.customFee ?? '0',
      cctpFee:     data.cctpFee ?? '0',
    }),

  /** PATCH /bridge/tx/:id — update status/step */
  updateStatus: (txId: string, status: string, extra?: Record<string, any>) =>
    api.patch(`/bridge/tx/${txId}`, { status, ...extra }),

  /** POST /bridge/tx/:id/retry-mint — retrigger mint (backend queue) */
  retryMint: (txId: string) => api.post(`/bridge/tx/${txId}/retry-mint`),
};

// ---------------------------------------------------------------------------
// Messenger — auth required
// Backend prefix: /messages  (not /messenger)
// ---------------------------------------------------------------------------
export const messengerService = {
  /** GET /messages/conversations — list of unique contacts */
  getConversations: () => api.get<any[]>('/messages/conversations'),

  /** GET /messages/thread/:contact — full chat history */
  getThread: (contact: string, options?: { page?: number; limit?: number }) =>
    api.get<{ data: any[]; total: number }> (`/messages/thread/${contact}`, { params: options }),

  /** GET /messages/inbox — paginated, unread filter */
  getInbox: (options?: { page?: number; limit?: number; unreadOnly?: boolean }) =>
    api.get('/messages/inbox', { params: options }),

  /** GET /messages/sent */
  getSent: (options?: { page?: number; limit?: number }) =>
    api.get('/messages/sent', { params: options }),

  /** POST /messages/upload-content — Upload body to IPFS */
  uploadContent: (content: string) => api.post<{ cid: string }>('/messages/upload-content', { content }),

  /** GET /messages/content/:cid — get content from IPFS */
  getMessageContent: (cid: string) => api.get(`/messages/content/${cid}`),

  /** GET /messages/:id — single message */
  getMessage: (id: string) => api.get(`/messages/${id}`),

  /** PATCH /messages/:id/read — mark as read */
  markRead: (id: string) => api.patch(`/messages/${id}/read`),

  /** POST /messages/send */
  sendMessage: (data: {
    recipient: string;
    recipientChain: string;
    senderChain: string;
    subject?: string;
    contentCid: string;
    arcTxHash?: string;
    attachmentIds?: string[];
  }) => api.post('/messages/send', data),
};

// ---------------------------------------------------------------------------
// Upload — auth required
// Backend: POST /upload  (not /messenger/upload)
// ---------------------------------------------------------------------------
export const uploadService = {
  uploadFile: (file: File, type: 'attachment' | 'avatar' = 'attachment') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);
    return api.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};
