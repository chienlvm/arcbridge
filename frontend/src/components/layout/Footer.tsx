import { Github, Twitter, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-white/5 bg-black/20 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="col-span-1 md:col-span-2 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-arc-gradient rounded-lg flex items-center justify-center font-bold text-white shadow-lg">A</div>
              <span className="text-xl font-bold text-white tracking-tight">Arc Bridge</span>
            </div>
            <p className="text-gray-500 text-sm max-w-xs leading-relaxed">
              The next generation of cross-chain interoperability. Fast, secure, and native USDC bridging powered by Circle CCTP and Arc Network.
            </p>
            <div className="flex items-center gap-4 pt-2">
              <a href="https://twitter.com/arcnetwork" target="_blank" rel="noopener noreferrer" className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-500 hover:text-white">
                <Twitter className="w-5 h-5" />
              </a>
              <a href="https://github.com/arcnetwork" target="_blank" rel="noopener noreferrer" className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-500 hover:text-white">
                <Github className="w-5 h-5" />
              </a>
              <a href="https://discord.gg/arcnetwork" target="_blank" rel="noopener noreferrer" className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-500 hover:text-white">
                <MessageSquare className="w-5 h-5" />
              </a>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="text-sm font-bold text-white uppercase tracking-widest">Protocol</h4>
            <ul className="space-y-2">
              <li><Link to="/docs" className="text-sm text-gray-500 hover:text-primary-light transition-colors">Documentation</Link></li>
              <li><Link to="/cctp" className="text-sm text-gray-500 hover:text-primary-light transition-colors">Circle CCTP</Link></li>
              <li><Link to="/governance" className="text-sm text-gray-500 hover:text-primary-light transition-colors">Governance</Link></li>
              <li><Link to="/audit" className="text-sm text-gray-500 hover:text-primary-light transition-colors">Security Audit</Link></li>
            </ul>
          </div>

          <div className="space-y-4">
            <h4 className="text-sm font-bold text-white uppercase tracking-widest">Ecosystem</h4>
            <ul className="space-y-2">
              <li><Link to="/network" className="text-sm text-gray-500 hover:text-primary-light transition-colors">Arc Network</Link></li>
              <li><Link to="/scan" className="text-sm text-gray-500 hover:text-primary-light transition-colors">ArcScan</Link></li>
              <li><Link to="/dev" className="text-sm text-gray-500 hover:text-primary-light transition-colors">Developer Portal</Link></li>
              <li><Link to="/bounty" className="text-sm text-gray-500 hover:text-primary-light transition-colors">Bug Bounty</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-gray-600">
            © 2026 Arc Network. All rights reserved. Built with Circle CCTP.
          </p>
          <div className="flex gap-8">
            <Link to="/privacy" className="text-xs text-gray-600 hover:text-white transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="text-xs text-gray-600 hover:text-white transition-colors">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
