'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { LanguageSwitcher } from '@/app/components/LanguageSwitcher';
import { TranslatedText } from '@/app/components/TranslatedText';

export default function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <nav className="glass-nav sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center">
          <img
            src="/AuraSutra-Full_BlackText-Transparent.png"
            alt="AuraSutra"
            className="h-12 object-contain"
          />
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden md:flex items-center gap-3">
          <div className="w-40">
            <LanguageSwitcher />
          </div>
          <a
            href="https://www.aurasutra.org/#download-app"
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 text-white text-sm font-semibold smooth-transition hover:bg-blue-700"
          >
            <TranslatedText>Get Doctor App</TranslatedText>
          </a>
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden p-2 text-blue-700 hover:bg-blue-100 rounded-lg smooth-transition"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label="Toggle Menu"
        >
          {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Navigation Dropdown */}
      {isMenuOpen && (
        <div className="md:hidden px-6 pt-3 pb-5 border-t border-blue-100 flex flex-col gap-3">
          <LanguageSwitcher />
          <a
            href="https://www.aurasutra.org/#download-app"
            onClick={() => setIsMenuOpen(false)}
            className="w-full text-center px-4 py-3 rounded-full bg-blue-600 text-white text-sm font-semibold"
          >
            <TranslatedText>Get Doctor App</TranslatedText>
          </a>
        </div>
      )}
    </nav>
  );
}
