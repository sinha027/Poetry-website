import React from 'react';
import { Linkedin, Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Footer() {
  const { route, navigate, prefs, toggleTheme, bookSettings } = useApp();

  if (route.name === 'read') return null;

  const linkedinHref = bookSettings.linkedinUrl?.trim() || 'https://www.linkedin.com/';

  return (
    <footer
      id="book-note"
      className="relative border-t border-[#DFD6C7] dark:border-[#2B2622] px-4 sm:px-8 pt-14 sm:pt-24 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-20 bg-[#F5EFE5]/65 dark:bg-[#12100E] paper-grain"
    >
      <div className="max-w-[1040px] mx-auto">
        <div className="max-w-xl mx-auto text-center">
          <div className="flex items-center justify-center gap-3 mb-4" aria-hidden="true">
            <span className="w-12 h-px bg-gradient-to-l from-[#B49A68]/70 to-transparent dark:from-[#C9AF7C]/60" />
            <span className="w-1.5 h-1.5 rotate-45 border border-[#8C3B2B]/70 dark:border-[#C9AF7C]/70" />
            <span className="w-12 h-px bg-gradient-to-r from-[#B49A68]/70 to-transparent dark:from-[#C9AF7C]/60" />
          </div>

          <p className="font-editorial italic text-[36px] sm:text-[44px] leading-tight text-[#1F1B18] dark:text-[#F4EFE7]">
            Magical Love
          </p>
          <p className="mt-3.5 font-verse italic text-[15px] leading-[1.85] text-[#5F554B] dark:text-[#A89C90]">
            {bookSettings.bookBrief}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] tracking-[0.04em] text-[#7A6F64] dark:text-[#9C9185]">
            <button
              type="button"
              onClick={() => navigate({ name: 'about' })}
              className="hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] transition-colors cursor-pointer"
            >
              About Us
            </button>
            <span aria-hidden="true" className="text-[#B49A68]/60">·</span>
            <button
              type="button"
              onClick={() => navigate({ name: 'contact' })}
              className="hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] transition-colors cursor-pointer"
            >
              Contact
            </button>
            <span aria-hidden="true" className="text-[#B49A68]/60">·</span>
            <button
              type="button"
              onClick={() => navigate({ name: 'legal', doc: 'privacy' })}
              className="hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-[#B49A68]/60">·</span>
            <button
              type="button"
              onClick={() => navigate({ name: 'legal', doc: 'terms' })}
              className="hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] transition-colors cursor-pointer"
            >
              Terms
            </button>
            <span aria-hidden="true" className="text-[#B49A68]/60">·</span>
            <button
              type="button"
              onClick={() => navigate({ name: 'legal', doc: 'copyright' })}
              className="hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] transition-colors cursor-pointer"
            >
              Copyright
            </button>
          </div>
        </div>

        <div className="gilded-rule mt-14 mb-7" aria-hidden="true" />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-center sm:text-left text-[#7D7165] dark:text-[#968A7E]">
          <span className="tracking-[0.02em]">
            © {new Date().getFullYear()} Magical Love — {bookSettings.authorName}
          </span>
          <div className="flex items-center gap-4">
            <a
              href={linkedinHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] transition-colors"
            >
              <Linkedin className="w-3.5 h-3.5" />
              <span>LinkedIn</span>
            </a>
            <span aria-hidden="true" className="text-[#B49A68]/60">·</span>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] transition-colors cursor-pointer"
            >
              {prefs.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#D4B67B]" />
                  <span>Daylight</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#8C3B2B]" />
                  <span>Evening</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
