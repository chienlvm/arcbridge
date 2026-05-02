import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAccount } from 'wagmi';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';

export function useRealtimeUpdates() {
  const queryClient = useQueryClient();
  const { address } = useAccount();
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!address) return;

    const token = localStorage.getItem('arc_bridge_token');
    const ws = new WebSocket(`${WS_URL}/ws?token=${token}`);

    ws.onopen = () => {
      console.log('✅ WebSocket connected');
      setIsConnected(true);

      // Subscribe to user messages (inbox)
      ws.send(JSON.stringify({
        type: 'subscribe_inbox',
        token
      }));
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      console.log('📩 WS Message:', message);

      switch (message.type) {
        case 'stats_update':
          queryClient.setQueryData(['stats'], message.data);
          break;
        case 'new_message':
          // Invalidate both the conversations list and the specific thread
          queryClient.invalidateQueries({ queryKey: ['messages', 'conversations', address] });
          if (message.sender) {
            queryClient.invalidateQueries({ 
              queryKey: ['messages', 'thread', address, message.sender.toLowerCase()] 
            });
          }
          break;
        case 'bridge_update':
          queryClient.invalidateQueries({ queryKey: ['bridge', 'history', address] });
          if (message.txId) {
             queryClient.invalidateQueries({ queryKey: ['bridge', 'tx', message.txId] });
          }
          break;
      }
    };

    ws.onclose = () => {
      console.log('❌ WebSocket disconnected');
      setIsConnected(false);
    };

    ws.onerror = (error) => {
      console.error('⚠️ WS Error:', error);
    };

    return () => {
      ws.close();
    };
  }, [address, queryClient]);

  return { isConnected };
}
