import { useState } from 'react';
import { ArrowDown, Crown, Mail } from 'lucide-react';
import { motion } from 'motion/react';

interface HeroSectionProps {
  sessionGmail: string;
  availableCount: number;
  confirmedCount: number;
  onChangeGmail: () => void;
}

export function HeroSection({
  sessionGmail,
  availableCount,
  confirmedCount,
  onChangeGmail,
}: HeroSectionProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <section id="top" className="relative overflow-hidden border-b border-[#D4AF37]/20">
      {/* 16:9 Championship Arena Backdrop */}
      <div className="relative min-h-[520px] sm:min-h-[580px] flex items-center">
        <div className="absolute inset-0">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/hero_throne_arena_1796494461335.jpg"
              alt="THRONE OFFICIAL 3D championship esports stage"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover object-center opacity-70"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#1C070A] via-[#070709] to-[#1A1307]" />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#070709] via-[#070709]/70 to-[#070709]/50"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#070709]/90 via-[#070709]/55 to-transparent"
          />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl"
          >
            {/* Unboxed Metadata Kicker */}
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#E5C158] font-medium mb-4">
              <Crown className="w-4 h-4 text-[#D4AF37]" />
              <span>Free Fire Esports League</span>
              <span aria-hidden="true">·</span>
              <span>15 League Room Slots</span>
              <span aria-hidden="true">·</span>
              <span>Pakistan Standard Time</span>
            </div>

            <h1
              className="font-display font-bold text-[#FBF6EE] tracking-tight leading-[1.1] mb-5"
              style={{
                fontSize: 'clamp(2.25rem, 4.5vw, 3.75rem)',
                textWrap: 'balance',
              }}
            >
              Claim Your Seat in THRONE OFFICIAL
            </h1>

            <p className="text-sm sm:text-base text-[#D6D0C6] leading-relaxed max-w-xl mb-7">
              Reserve one of 15 dedicated League Room slots for your five-role squad and send your prepared registration directly to league officials on WhatsApp.
            </p>

            {/* Primary CTA + Secondary Anchor */}
            <div className="flex flex-wrap items-center gap-4 mb-8">
              <a
                href="#slots"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#991B1B] hover:from-[#B91C1C] hover:to-[#DC2626] text-white font-semibold text-sm sm:text-base border border-[#D4AF37]/50 throne-glow-crimson inline-flex items-center gap-2.5 transition-all whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                <span>Register League Slot</span>
                <ArrowDown className="w-4 h-4 text-[#F5C451]" />
              </a>

              <a
                href="#schedule"
                className="min-h-[48px] px-5 py-3 rounded-xl border border-[#D4AF37]/30 bg-black/50 hover:bg-black/75 hover:border-[#D4AF37]/60 text-[#F5EFE6] font-medium text-sm sm:text-base inline-flex items-center transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                View Match Time
              </a>
            </div>

            {/* Active Session Gmail Bar */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#B8B1A7]">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Signed in as</span>
                <strong className="text-[#FBF6EE] font-medium">{sessionGmail}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onChangeGmail}
                className="text-[#E5C158] hover:text-[#F5C451] underline underline-offset-4 cursor-pointer min-h-[32px] px-1"
              >
                Switch Gmail
              </button>
            </div>
          </motion.div>
        </div>
      </div>

      {/* 4-Column Summary Strip below Hero */}
      <div className="bg-[#0B0A0E] border-t border-[#D4AF37]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="border-r border-white/10 pr-3 last:border-r-0">
            <p className="text-xs text-[#9C958C] mb-1">Total League Rooms</p>
            <p className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#F5C451]">
              15 Slots
            </p>
          </div>
          <div className="lg:border-r lg:border-white/10 pr-3">
            <p className="text-xs text-[#9C958C] mb-1">Open for Registration</p>
            <p className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#FBF6EE]">
              {String(availableCount).padStart(2, '0')} AVAILABLE
            </p>
          </div>
          <div className="border-r border-white/10 pr-3">
            <p className="text-xs text-[#9C958C] mb-1">Confirmed Squads</p>
            <p className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#FBF6EE]">
              {String(confirmedCount).padStart(2, '0')} CONFIRMED
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9C958C] mb-1">Schedule Timezone</p>
            <p className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#E5C158]">
              Asia/Karachi
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
