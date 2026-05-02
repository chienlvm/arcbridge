import React from 'react';
import { motion } from 'framer-motion';
import { Layout, Clock, ShieldCheck, FileText, Globe, Code, Bug } from 'lucide-react';
import { useLocation } from 'react-router-dom';

const PAGE_DATA: Record<string, { title: string; icon: any; content: string }> = {
  '/protocol': {
    title: 'Protocol Details',
    icon: Layout,
    content: 'Arc Bridge protocol architecture and technical specifications. Learn how we utilize Circle CCTP for native transfers.'
  },
  '/docs': {
    title: 'Documentation',
    icon: FileText,
    content: 'Developer guides, API references, and quickstart tutorials for integrating with the Arc Bridge ecosystem.'
  },
  '/cctp': {
    title: 'Circle CCTP',
    icon: Globe,
    content: 'Deep dive into Circle\'s Cross-Chain Transfer Protocol and why native burning/minting is superior to wrapping.'
  },
  '/governance': {
    title: 'Governance',
    icon: ShieldCheck,
    content: 'Community-led decision making for the Arc Network ecosystem. Proposal submission and voting mechanisms.'
  },
  '/audit': {
    title: 'Security Audits',
    icon: ShieldCheck,
    content: 'Transparency is our priority. View our latest smart contract audits and security reports from leading firms.'
  },
  '/ecosystem': {
    title: 'Arc Ecosystem',
    icon: Globe,
    content: 'Explore the growing network of dApps, validators, and partners building on the Arc Network.'
  },
  '/network': {
    title: 'Arc Network',
    icon: Layout,
    content: 'The foundation of ultra-fast, decentralized interoperability. Technical specs of the Arc Layer 1/2 stack.'
  },
  '/scan': {
    title: 'ArcScan',
    icon: FileText,
    content: 'The official block explorer for Arc Network. Track transactions, blocks, and asset movements in real-time.'
  },
  '/dev': {
    title: 'Developer Portal',
    icon: Code,
    content: 'Tools, SDKs, and resources for builders. Join the developer community and start building on Arc.'
  },
  '/bounty': {
    title: 'Bug Bounty',
    icon: Bug,
    content: 'Help us secure the network. Report vulnerabilities and earn rewards through our bug bounty program.'
  },
  '/privacy': {
    title: 'Privacy Policy',
    icon: ShieldCheck,
    content: 'Information about how we handle data and protect user privacy within the Arc Bridge application.'
  },
  '/terms': {
    title: 'Terms of Service',
    icon: FileText,
    content: 'The legal terms and conditions for using the Arc Bridge protocol and interface.'
  }
};

export function StaticPage() {
  const { pathname } = useLocation();
  const page = PAGE_DATA[pathname] || {
    title: 'Coming Soon',
    icon: Clock,
    content: 'This page is currently under development. Stay tuned for updates!'
  };

  const Icon = page.icon;

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-4 py-20 relative">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 blur-[120px] rounded-full -z-10" />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-3xl w-full glass-panel p-12 text-center space-y-8"
      >
        <div className="w-20 h-20 bg-primary/10 rounded-3xl flex items-center justify-center mx-auto">
          <Icon className="w-10 h-10 text-primary-light" />
        </div>
        
        <div className="space-y-4">
          <h1 className="text-4xl md:text-5xl font-bold text-white tracking-tight">
            {page.title}
          </h1>
          <div className="h-1 w-20 bg-arc-gradient mx-auto rounded-full" />
        </div>

        <p className="text-xl text-gray-400 leading-relaxed">
          {page.content}
        </p>

        <div className="pt-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gray-500 text-sm italic">
            <Clock className="w-4 h-4" />
            Coming soon to Mainnet
          </div>
        </div>
      </motion.div>
    </div>
  );
}
