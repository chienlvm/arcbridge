import { motion } from 'framer-motion';
import { 
  ArrowRight, Shield, 
  Layers, Lock, Cpu, 
  CheckCircle2, MousePointer2 
} from 'lucide-react';
import { Link } from 'react-router-dom';

export function LandingPage() {
  return (
    <div className="relative overflow-hidden bg-background">
      {/* Testnet Disclaimer */}
      <div className="bg-primary/20 border-b border-primary/30 py-2 px-4 text-center">
        <p className="text-xs md:text-sm text-primary-light font-medium flex items-center justify-center gap-2">
          <Shield className="w-4 h-4" />
          <span><strong>Testnet Notice:</strong> Arc Bridge is currently in public testnet. Do not use mainnet assets. All transactions are for testing purposes only.</span>
        </p>
      </div>

      {/* Background Glows */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-primary/10 blur-[120px] rounded-full -z-10 animate-pulse" />
      <div className="absolute top-1/2 right-0 w-[400px] h-[400px] bg-purple-500/5 blur-[120px] rounded-full -z-10" />
      
      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-32">
        <div className="text-center space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary-light text-xs font-semibold tracking-wider uppercase">
              Powered by Circle CCTP
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-5xl md:text-8xl font-bold tracking-tight text-white max-w-5xl mx-auto leading-tight"
          >
            Bridge Assets to <span className="text-transparent bg-clip-text bg-arc-gradient">Arc Network</span> with Zero Slippage
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto leading-relaxed"
          >
            The most secure, compliant, and efficient way to move USDC across the ecosystem. 
            Native interoperability powered by Circle CCTP technology.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4"
          >
            <Link
              to="/token"
              className="glass-button bg-primary hover:bg-primary-light text-white px-10 py-5 rounded-2xl font-bold text-lg flex items-center gap-2 shadow-2xl shadow-primary/30 w-full sm:w-auto justify-center"
            >
              Start Bridging <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              to="/zkmessenger"
              className="glass-button bg-white/5 hover:bg-white/10 text-white px-10 py-5 rounded-2xl font-bold text-lg border border-white/10 w-full sm:w-auto justify-center"
            >
              Send Message
            </Link>
          </motion.div>
        </div>

        {/* Live Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-24">
          {[
            { label: 'Total Volume', value: '$1.42B+' },
            { label: 'Transactions', value: '850K+' },
            { label: 'Finality', value: '< 1 Sec' },
            { label: 'Active Chains', value: '8' },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.4 + (i * 0.1) }}
              className="glass-panel p-6 text-center"
            >
              <div className="text-2xl md:text-3xl font-bold text-white mb-1">{stat.value}</div>
              <div className="text-xs text-gray-500 font-bold uppercase tracking-widest">{stat.label}</div>
            </motion.div>
          ))}
        </div>

        {/* Features Grid */}
        <div className="mt-40 space-y-32">
          {/* Section 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="space-y-6"
            >
              <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center">
                <Shield className="w-6 h-6 text-primary-light" />
              </div>
              <h2 className="text-4xl font-bold text-white">Native Security with Circle CCTP</h2>
              <p className="text-lg text-gray-400 leading-relaxed">
                Unlike traditional bridges that use wrapped assets, Arc Bridge uses Circle's 
                Cross-Chain Transfer Protocol to burn and mint native USDC. This eliminates 
                honeypot risks and ensures 1:1 parity at all times.
              </p>
              <ul className="space-y-4">
                {[
                  'No liquidity pools required',
                  'Zero slippage on transfers',
                  'Enterprise-grade security standards',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3 text-white font-medium">
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="glass-panel p-8 aspect-video flex items-center justify-center relative group"
            >
              <div className="absolute inset-0 bg-arc-gradient opacity-5 group-hover:opacity-10 transition-opacity" />
              <Layers className="w-32 h-32 text-primary-light/50" />
            </motion.div>
          </div>

          {/* How it works */}
          <div className="text-center space-y-16">
            <div className="space-y-4">
              <h2 className="text-4xl font-bold text-white">How it works</h2>
              <p className="text-gray-400 max-w-xl mx-auto">
                Moving assets between chains shouldn't be complicated. 
                Arc Bridge makes it as simple as a single transaction.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                { 
                  step: '01', 
                  title: 'Select Chain', 
                  desc: 'Choose your source and destination chains from our supported ecosystem.',
                  icon: MousePointer2
                },
                { 
                  step: '02', 
                  title: 'Approve & Burn', 
                  desc: 'Approve the USDC transfer and trigger the secure burn on the source chain.',
                  icon: Lock
                },
                { 
                  step: '03', 
                  title: 'Instant Mint', 
                  desc: 'Once attested, your native assets are minted on the Arc Network automatically.',
                  icon: Cpu
                }
              ].map((step, i) => (
                <div key={step.title} className="relative group">
                  <div className="glass-panel p-10 h-full space-y-6 relative z-10">
                    <div className="text-4xl font-black text-white/5 absolute top-6 right-8 group-hover:text-primary/10 transition-colors">
                      {step.step}
                    </div>
                    <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <step.icon className="w-7 h-7 text-primary-light" />
                    </div>
                    <h3 className="text-xl font-bold text-white">{step.title}</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">{step.desc}</p>
                  </div>
                  {i < 2 && (
                    <div className="hidden md:block absolute top-1/2 -right-4 w-8 h-[2px] bg-white/10 z-0" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* CTA Section */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="glass-panel p-12 md:p-20 text-center space-y-8 relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-arc-gradient opacity-10" />
            <h2 className="text-4xl md:text-6xl font-bold text-white relative z-10">Ready to bridge to the future?</h2>
            <p className="text-gray-400 max-w-xl mx-auto relative z-10 text-lg">
              Join thousands of users moving assets to Arc Network every day. 
              Safe, fast, and native.
            </p>
            <div className="relative z-10">
              <Link
                to="/token"
                className="glass-button bg-white text-black hover:bg-gray-200 px-12 py-5 rounded-2xl font-bold text-xl inline-flex items-center gap-2 shadow-2xl"
              >
                Go to App <ArrowRight className="w-6 h-6" />
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Footer Minimal */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/10">
        <div className="flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-arc-gradient rounded-lg flex items-center justify-center font-bold text-white">A</div>
            <span className="font-bold text-white">Arc Bridge</span>
          </div>
          <div className="flex gap-8 text-sm text-gray-500">
            <a href="#" className="hover:text-white transition-colors">Documentation</a>
            <a href="#" className="hover:text-white transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-white transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-white transition-colors">Twitter</a>
          </div>
          <div className="text-sm text-gray-600">
            © 2026 Arc Network. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
