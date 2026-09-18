import React, { useState, useEffect } from 'react';
import { Share2 } from 'lucide-react';

const NAV_LINKS = [
  { href: '#features',     label: 'AI Agents' },
  { href: '#how-it-works', label: 'How it Works' },
  { href: '#impact',       label: 'Impact' },
  { href: '#team',         label: 'The Team' },
];

const Navbar = ({ onNavigate }) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-white/80 backdrop-blur-md border-b border-neutral-200 shadow-sm'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">

          {/* Logo */}
          <div className="flex items-center gap-2 cursor-pointer group animate-fade-in-down" onClick={() => onNavigate('landing')}>
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-brand-lightPurple text-brand-purple group-hover:bg-brand-purple group-hover:text-white transition-all duration-300 group-hover:rotate-6">
              <Share2 size={24} strokeWidth={2.5} className="-rotate-90" />
            </div>
            <span className="text-xl font-bold text-neutral-900 tracking-tight">MindMesh</span>
          </div>

          {/* Links */}
          <div className="hidden md:flex items-center gap-8">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href}
                className="relative text-sm font-medium text-neutral-700 hover:text-brand-blue transition-colors after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-0 after:bg-brand-blue after:transition-all hover:after:w-full">
                {l.label}
              </a>
            ))}
          </div>

          {/* Auth */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate('login')}
              className="hidden md:block text-sm font-semibold text-neutral-700 hover:text-brand-blue transition-colors px-3 py-2"
            >
              Sign In
            </button>
            <button
              onClick={() => onNavigate('signup')}
              className="bg-brand-blue hover:bg-brand-darkBlue text-white px-4 py-2 rounded-lg font-semibold text-sm transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5"
            >
              Get Started
            </button>
          </div>

        </div>
      </div>
    </nav>
  );
};

export default Navbar;
