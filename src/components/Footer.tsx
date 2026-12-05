import { ExternalLink } from 'lucide-react';
import { WHATSAPP_CHANNEL_URL } from '../lib/api';

export function Footer() {
  return (
    <footer id="channel" className="bg-[#060608] border-t border-[#D4AF37]/20 py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div>
          <p className="font-display text-lg sm:text-xl font-bold tracking-wider text-[#F5C451] mb-2">
            THRONE OFFICIAL
          </p>
          <p className="text-xs sm:text-sm text-[#9C958C] max-w-md leading-relaxed">
            Official Free Fire League Room management platform. All match times operate on Pakistan Standard Time (Asia/Karachi).
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full md:w-auto">
          <a
            href={WHATSAPP_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#991B1B] hover:from-[#B91C1C] hover:to-[#DC2626] text-white text-xs sm:text-sm font-bold tracking-wider border border-[#D4AF37]/50 throne-glow-crimson inline-flex items-center justify-center gap-2.5 whitespace-nowrap transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <span>FOLLOW THRONE ESPORTS OFFICIAL</span>
            <ExternalLink className="w-4 h-4 text-[#F5C451]" />
          </a>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#7A746C]">
        <span>© {new Date().getFullYear()} THRONE OFFICIAL. All rights reserved.</span>
        <div className="flex items-center gap-5">
          <a href="#slots" className="hover:text-[#F5C451] transition-colors">
            15 League Slots
          </a>
          <a href="#schedule" className="hover:text-[#F5C451] transition-colors">
            Match Time
          </a>
        </div>
      </div>
    </footer>
  );
}
