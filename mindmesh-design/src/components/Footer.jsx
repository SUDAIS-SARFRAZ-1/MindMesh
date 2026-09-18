import React from 'react';
import { Share2, Twitter, Linkedin, Github } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-neutral-900 text-neutral-400 py-12 border-t border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          
          {/* Brand Column */}
          <div className="col-span-1 md:col-span-1">
            <div className="flex items-center gap-2 mb-4 text-white">
              <div className="p-1.5 bg-brand-purple rounded">
                <Share2 size={16} className="text-white -rotate-90" />
              </div>
              <span className="text-lg font-bold">MindMesh</span>
            </div>
            <p className="text-sm leading-relaxed mb-4">
              AI-Powered Project Management for the modern software era. 
              Built for the BSSE Final Year Project 2026.
            </p>
          </div>

          {/* Links Column 1 */}
          <div>
            <h4 className="text-white font-bold mb-4">Product</h4>
            <ul className="space-y-2 text-sm">
              <li className="hover:text-brand-blue cursor-pointer">Features</li>
              <li className="hover:text-brand-blue cursor-pointer">Integrations</li>
              <li className="hover:text-brand-blue cursor-pointer">Pricing</li>
              <li className="hover:text-brand-blue cursor-pointer">Changelog</li>
            </ul>
          </div>

           {/* Links Column 2 */}
           <div>
            <h4 className="text-white font-bold mb-4">Resources</h4>
            <ul className="space-y-2 text-sm">
              <li className="hover:text-brand-blue cursor-pointer">Documentation</li>
              <li className="hover:text-brand-blue cursor-pointer">API Reference</li>
              <li className="hover:text-brand-blue cursor-pointer">Community</li>
            </ul>
          </div>

           {/* Links Column 3 */}
           <div>
            <h4 className="text-white font-bold mb-4">Legal</h4>
            <ul className="space-y-2 text-sm">
              <li className="hover:text-brand-blue cursor-pointer">Privacy Policy</li>
              <li className="hover:text-brand-blue cursor-pointer">Terms of Service</li>
            </ul>
          </div>

        </div>

        <div className="border-t border-neutral-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs">© 2026 MindMesh Inc. All rights reserved.</p>
          <div className="flex gap-6">
            <Twitter size={20} className="hover:text-white cursor-pointer transition-colors" />
            <Linkedin size={20} className="hover:text-white cursor-pointer transition-colors" />
            <Github size={20} className="hover:text-white cursor-pointer transition-colors" />
          </div>
        </div>

      </div>
    </footer>
  );
};

export default Footer;