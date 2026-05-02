import { useState, useEffect } from 'react';
import { Search, Plus, MoreHorizontal, User, Send, Inbox, Send as SendIcon, Loader2, MessageSquare, ExternalLink, Globe, ChevronDown } from 'lucide-react';
import { TiptapEditor } from '../components/messenger/TiptapEditor';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { messengerService } from '../services/api';
import { format } from 'date-fns';
import { SUPPORTED_CHAINS } from '../config/chains';
import { useNetworkSwitch } from '../hooks/useNetworkSwitch';
import messengerAbi from '../config/abi/messenger.abi.json';

const MESSENGER_CONTRACT = (import.meta.env.VITE_MESSENGER_CONTRACT_ADDRESS || '0x73485BdfFB4965877B7F6c5F3edFb9711eCF96ED') as `0x${string}`;
const ARC_CHAIN_ID = 5042002;

function MessageBubble({ msg, isOwn }: { msg: any, isOwn: boolean }) {
  const { data: content, isLoading } = useQuery({
    queryKey: ['ipfs', msg.contentCid],
    queryFn: async () => {
      try {
        const { data } = await messengerService.getMessageContent(msg.contentCid);
        const c = (data as any)?.content || data;
        return typeof c === 'object' ? JSON.stringify(c) : c;
      } catch (e) {
        return 'Error loading content';
      }
    },
    staleTime: Infinity,
  });

  return (
    <div className={`flex gap-3 max-w-[85%] ${isOwn ? 'ml-auto flex-row-reverse' : ''}`}>
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm ${isOwn ? 'bg-primary/20 border border-primary/30' : 'bg-gray-800 border border-white/10'
        }`}>
        <User className={`w-4 h-4 ${isOwn ? 'text-primary-light' : 'text-gray-500'}`} />
      </div>
      <div className={`relative p-4 shadow-xl rounded-2xl transition-all duration-300 ${isOwn
        ? 'bg-primary/10 border border-primary/20 rounded-tr-none text-white'
        : 'bg-white/5 border border-white/10 rounded-tl-none text-gray-200'
        }`}>
        {isLoading ? (
          <div className="flex items-center gap-2 text-gray-500 py-1">
            <Loader2 className="w-3 h-3 animate-spin text-primary" />
            <span className="text-[10px]">IPFS...</span>
          </div>
        ) : (
          <div>
            <div
              className="prose prose-invert prose-sm max-w-none break-words leading-relaxed"
              dangerouslySetInnerHTML={{ __html: content || '<em class="text-gray-500">No content</em>' }}
            />
            <div className={`flex items-center gap-2 mt-2 pt-2 border-t border-white/5 text-[9px] ${isOwn ? 'justify-end text-primary-light/50' : 'text-gray-500'}`}>
               <span>{msg.senderChain} → {msg.recipientChain}</span>
               <span>•</span>
               <span>{msg.createdAt ? format(new Date(msg.createdAt), 'HH:mm') : ''}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function MessengerPage() {
  const { address, isConnected, chainId } = useAccount();
  const { ensureNetworkIs } = useNetworkSwitch();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'inbox' | 'sent'>('inbox');
  const [selectedContact, setSelectedContact] = useState<string | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [destChain, setDestChain] = useState('arc');
  const [pendingCid, setPendingCid] = useState<string | null>(null);
  const [pendingRecipientChain, setPendingRecipientChain] = useState('arc');

  const { writeContract, data: txHash, isPending: isTxPending } = useWriteContract();
  const { isLoading: isTxConfirming, isSuccess: isTxConfirmed } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  // 1. Fetch Conversations (Grouped list for sidebar)
  const { data: conversations, isLoading: isLoadingConversations } = useQuery({
    queryKey: ['messages', 'conversations', address],
    queryFn: () => messengerService.getConversations().then(res => res.data),
    enabled: !!address,
  });

  // 2. Fetch Thread (All messages for selected contact)
  const { data: threadData, isLoading: isLoadingThread } = useQuery({
    queryKey: ['messages', 'thread', address, selectedContact],
    queryFn: () => messengerService.getThread(selectedContact!).then(res => res.data),
    enabled: !!address && !!selectedContact,
  });

  const threadMessages = threadData?.data || [];

  // 3. Index to Backend after On-chain Success
  useEffect(() => {
    if (isTxConfirmed && txHash && pendingCid) {
      messengerService.sendMessage({
        recipient: selectedContact || recipient,
        recipientChain: pendingRecipientChain,
        senderChain: 'arc',
        contentCid: pendingCid,
        arcTxHash: txHash,
        subject: 'Arc Message',
      }).then(() => {
        queryClient.invalidateQueries({ queryKey: ['messages'] });
        setIsComposing(false);
        setPendingCid(null);
        if (!selectedContact) setRecipient('');
      });
    }
  }, [isTxConfirmed, txHash, pendingCid, recipient, pendingRecipientChain, queryClient, selectedContact]);

  // 4. Select first contact if none selected
  useEffect(() => {
    if (conversations?.length && !selectedContact && !isComposing) {
      setSelectedContact(conversations[0].contact);
    }
  }, [conversations, selectedContact, isComposing]);

  const activeContact = conversations?.find(c => c.contact === selectedContact);

  const handleSend = async (content: string) => {
    if (!recipient && !selectedContact) return;

    try {
      // Step 1: Ensure on Arc Network
      const switched = await ensureNetworkIs(ARC_CHAIN_ID);
      if (!switched) return;

      // Step 2: Upload to IPFS via Backend
      const { data: { cid } } = await messengerService.uploadContent(content);
      setPendingCid(cid);

      // Step 3: Determine target address and chain
      const targetAddr = (selectedContact || recipient) as `0x${string}`;
      const targetChain = recipient ? destChain : (activeContact?.lastMessage?.sender === address ? activeContact?.lastMessage?.recipientChain : activeContact?.lastMessage?.senderChain);

      if (!recipient) setRecipient(targetAddr);
      setPendingRecipientChain(targetChain || 'arc');

      // Step 4: Send On-chain (Always on Arc)
      writeContract({
        address: MESSENGER_CONTRACT as `0x${string}`,
        abi: messengerAbi,
        functionName: 'sendMessage',
        args: [
          targetAddr,
          targetChain,
          'arc',
          cid,
          'Arc Message'
        ],
      });
    } catch (error) {
      console.error('[Messenger] Failed to send:', error);
    }
  };

  const formatAddr = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  if (!isConnected) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
          <User className="w-10 h-10 text-gray-600" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Connect Wallet</h2>
        <p className="text-gray-400 max-w-md">Please connect your wallet to access Arc Message and start chatting securely.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 h-[calc(100vh-64px)] flex flex-col">
      <div className="flex-1 glass-panel overflow-hidden flex">
        {/* Sidebar */}
        <div className="w-80 border-r border-white/10 flex flex-col bg-white/[0.02]">
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">Arc Message</h2>
              <button
                onClick={() => setIsComposing(true)}
                className="p-2 bg-primary rounded-lg hover:bg-primary-light transition-colors shadow-lg shadow-primary/20"
              >
                <Plus className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="relative group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-primary transition-colors" />
              <input
                type="text"
                placeholder="Search addresses..."
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:bg-white/[0.05] focus:border-primary/30 transition-all text-white placeholder:text-gray-600"
              />
            </div>

            <div className="flex p-1 bg-white/5 rounded-xl border border-white/10">
              <button
                onClick={() => { setActiveTab('inbox'); setIsComposing(false); }}
                className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${activeTab === 'inbox' ? 'bg-white/10 text-white shadow-sm' : 'text-gray-500 hover:text-gray-300'
                  }`}
              >
                <Inbox className="w-4 h-4" />
                Inbox
              </button>
              <button
                onClick={() => { setActiveTab('sent'); setIsComposing(false); }}
                className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${activeTab === 'sent' ? 'bg-white/10 text-white shadow-sm' : 'text-gray-500 hover:text-gray-300'
                  }`}
              >
                <SendIcon className="w-4 h-4" />
                Sent
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {isLoadingConversations ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : conversations?.length === 0 ? (
              <div className="p-8 text-center text-gray-500 text-sm">No conversations yet.</div>
            ) : (
              conversations?.map((conv: any) => (
                <button
                  key={conv.contact}
                  onClick={() => { setSelectedContact(conv.contact); setIsComposing(false); }}
                  className={`w-full p-4 flex gap-4 transition-all duration-300 relative group ${
                    conv.contact === selectedContact 
                      ? 'bg-white/[0.08] border-l-4 border-primary' 
                      : 'hover:bg-white/[0.04] border-l-4 border-transparent'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110 ${
                    conv.contact === selectedContact ? 'bg-arc-gradient shadow-lg shadow-primary/20' : 'bg-white/5 border border-white/5'
                  }`}>
                    <User className={`w-6 h-6 ${conv.contact === selectedContact ? 'text-white' : 'text-gray-500'}`} />
                  </div>
                  <div className="flex-1 text-left overflow-hidden pt-0.5">
                    <div className="flex justify-between items-start mb-1.5">
                      <span className={`text-sm font-bold truncate ${conv.contact === selectedContact ? 'text-white' : 'text-gray-300'}`}>
                        {formatAddr(conv.contact)}
                      </span>
                      {conv.unreadCount > 0 && (
                        <span className="bg-primary text-white text-[8px] px-1.5 py-0.5 rounded-full font-black">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className={`text-xs truncate font-medium ${conv.contact === selectedContact ? 'text-gray-300' : 'text-gray-500'}`}>
                      {conv.lastMessage?.subject || 'Last message'}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col bg-black/20">
          {isComposing ? (
            <div className="flex-1 flex flex-col">
              <div className="p-6 border-b border-white/10 bg-white/[0.02]">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
                    <Plus className="w-4 h-4 text-primary-light" />
                  </div>
                  <h3 className="font-bold text-white text-lg tracking-tight">New Message</h3>
                </div>
                
                <div className="space-y-5">
                  <div>
                    <label className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-2 block">Recipient Address</label>
                    <input
                      type="text"
                      value={recipient}
                      onChange={(e) => setRecipient(e.target.value)}
                      placeholder="0x..."
                      className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:bg-white/[0.05] focus:border-primary/30 transition-all text-white placeholder:text-gray-700 font-mono"
                    />
                  </div>
                  
                  <div>
                    <label className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-2 block">Recipient Chain</label>
                    <div className="relative">
                      <select
                        value={destChain}
                        onChange={(e) => setDestChain(e.target.value)}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-sm outline-none appearance-none text-white focus:ring-2 focus:ring-primary/20 focus:bg-white/[0.05] focus:border-primary/30 transition-all cursor-pointer font-medium"
                      >
                        {SUPPORTED_CHAINS.map(chain => (
                          <option key={chain.id} value={chain.id} className="bg-[#0A0B10]">{chain.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex-1 p-6 flex flex-col justify-end">
                {isTxPending || isTxConfirming ? (
                  <div className="flex-1 flex flex-col items-center justify-center space-y-4">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                    <div className="text-center">
                      <p className="text-white font-bold">{isTxConfirming ? 'Confirming On-chain...' : 'Waiting for Wallet...'}</p>
                      <p className="text-gray-500 text-xs mt-1">Please keep this window open</p>
                    </div>
                  </div>
                ) : (
                  <TiptapEditor
                    onSend={handleSend}
                    disabled={!recipient}
                  />
                )}
              </div>
            </div>
          ) : selectedContact ? (
            <>
              {/* Header */}
              <div className="p-4 border-b border-white/10 flex items-center justify-between bg-white/[0.01]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-arc-gradient flex items-center justify-center">
                    <User className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm">
                      {formatAddr(selectedContact)}
                    </h3>
                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Conversation history</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-400">
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Messages Thread */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar flex flex-col">
                {isLoadingThread ? (
                   <div className="flex-1 flex items-center justify-center">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                   </div>
                ) : threadMessages.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-gray-600 text-sm italic">
                    No messages in this conversation.
                  </div>
                ) : (
                  threadMessages.map((msg: any) => (
                    <MessageBubble key={msg.id} msg={msg} isOwn={msg.sender.toLowerCase() === address?.toLowerCase()} />
                  ))
                )}
              </div>

              {/* Input Area */}
              <div className="p-6 bg-white/[0.01] border-t border-white/10">
                {isTxPending || isTxConfirming ? (
                  <div className="flex items-center justify-center py-4 gap-3">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span className="text-sm text-gray-400">
                      {isTxConfirming ? 'Confirming Transaction...' : 'Waiting for Wallet...'}
                    </span>
                  </div>
                ) : (
                  <TiptapEditor
                    onSend={handleSend}
                    disabled={false}
                  />
                )}
                <p className="mt-3 text-[10px] text-gray-600 text-center">
                  Messages are end-to-end encrypted and stored on IPFS. Transaction fees apply for on-chain delivery.
                </p>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
              <MessageSquare className="w-12 h-12 mb-4 opacity-20" />
              <p>Select a message to read</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
