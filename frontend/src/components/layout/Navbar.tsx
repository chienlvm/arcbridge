import { Link, useLocation } from 'react-router-dom';
import { Wallet, MessageSquare, LayoutGrid } from 'lucide-react';

export function Navbar() {
  const location = useLocation();

  const navItems = [
    { name: 'Home', path: '/', icon: LayoutGrid },
    { name: 'Bridge', path: '/token', icon: Wallet },
    { name: 'Messenger', path: '/arcmessage', icon: MessageSquare },
  ];

  return (
    <nav className="border-b border-white/10 bg-background/50 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-arc-gradient rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-primary/20">
                A
              </div>
              <span className="text-xl font-bold tracking-tight text-white">Arc Bridge</span>
            </Link>
            
            <div className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    location.pathname === item.path
                      ? 'bg-white/10 text-white'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.name}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <appkit-button />
          </div>
        </div>
      </div>
    </nav>
  );
}
