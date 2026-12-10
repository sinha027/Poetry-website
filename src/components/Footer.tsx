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
      className="border-t border-[#E5DDD0] dark:border-[#2B2622] px-5 sm:px-8 py-16 sm:py-24 pb-24 md:pb-16 bg-[#FAF7F2] dark:bg-[#161412]"
    >
      <div className="max-w-[1040px] mx-auto">
        <div className="max-w-xl mx-auto text-center">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#8C3B2B] dark:text-[#C9735B]">
            Book Note
          </p>
          <p className="mt-4 font-editorial italic text-[32px] sm:text-[38px] text-[#1F1B18] dark:text-[#F4EFE7]">
            Magical Love
          </p>
          <p className="mt-3 font-verse italic text-[15px] leading-relaxed text-[#6B6158] dark:text-[#A59A8E]">
            {bookSettings.bookBrief}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] text-[#7A6F64] dark:text-[#9C9185]">
            <button
              type="button"
              onClick={() => navigate({ name: 'about' })}
              className="hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
            >
              About Us
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate({ name: 'contact' })}
              className="hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
            >
              Contact
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate({ name: 'legal', doc: 'privacy' })}
              className="hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate({ name: 'legal', doc: 'terms' })}
              className="hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
            >
              Terms
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate({ name: 'legal', doc: 'copyright' })}
              className="hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
            >
              Copyright
            </button>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#E5DDD0] dark:border-[#2B2622] flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#8A7E72] dark:text-[#968A7E]">
          <span>
            © {new Date().getFullYear()} Magical Love — {bookSettings.authorName}
          </span>
          <div className="flex items-center gap-4">
            <a
              href={linkedinHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors"
            >
              <Linkedin className="w-3.5 h-3.5" />
              <span>LinkedIn</span>
            </a>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
            >
              {prefs.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#C9735B]" />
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
