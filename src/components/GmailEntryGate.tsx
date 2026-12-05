import { useState, type FormEvent } from 'react';
import { Crown, Mail, ShieldCheck, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { isValidGmailAddress } from '../lib/api';

interface GmailEntryGateProps {
  initialGmail: string;
  onContinue: (gmail: string) => void;
}

export function GmailEntryGate({ initialGmail, onContinue }: GmailEntryGateProps) {
  const [gmailInput, setGmailInput] = useState(initialGmail);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const normalized = gmailInput.trim().toLowerCase();
    if (!normalized) {
      setError('Please enter your Gmail address to continue.');
      return;
    }
    if (!isValidGmailAddress(normalized)) {
      setError('Enter a valid Gmail address ending in @gmail.com (example: squad@gmail.com).');
      return;
    }
    setError(null);
    onContinue(normalized);
  };

  return (
    <div className="min-h-screen w-full bg-[#070709] throne-grid-bg relative flex flex-col items-center justify-center px-4 py-10 overflow-hidden">
      {/* Subtle 3D radial crimson/gold atmospheric depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(153,27,27,0.28),transparent_58%),radial-gradient(ellipse_at_bottom,rgba(212,175,55,0.12),transparent_55%)]"
      />

      <motion.main
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-lg"
      >
        <div className="throne-card-3d rounded-2xl p-6 sm:p-10 text-center">
          {/* 3D Crest Emblem */}
          <div className="mx-auto mb-6 w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-[#D4AF37]/40 bg-[#0D0B0E] throne-glow-crimson flex items-center justify-center">
            {!imgFailed ? (
              <img
                src="/src/assets/images/crest_throne_emblem_1796494460238.jpg"
                alt="THRONE OFFICIAL royal esports crest"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#2B0A0D] via-[#0D0B0E] to-[#1C1508]">
                <Crown className="w-10 h-10 text-[#D4AF37]" />
              </div>
            )}
          </div>

          <p className="text-xs font-medium tracking-[0.22em] text-[#D4AF37] uppercase mb-3">
            Free Fire Esports League
          </p>

          <h1
            className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#FBF6EE] mb-3"
            style={{ textWrap: 'balance' }}
          >
            WELCOME TO THRONE OFFICIAL
          </h1>

          <p className="text-sm sm:text-base font-semibold tracking-wide text-[#E5C158] mb-2">
            ENTER YOUR GMAIL ID TO CONTINUE
          </p>

          <p className="text-xs sm:text-sm text-[#A8A29E] max-w-md mx-auto mb-7 leading-relaxed">
            Your Gmail address identifies your squad during this session for League Room slot registration and WhatsApp dispatch. No password is ever required.
          </p>

          <form onSubmit={handleSubmit} noValidate className="space-y-4 text-left">
            <div>
              <label
                htmlFor="entry-gmail"
                className="block text-xs font-medium text-[#D6D0C6] mb-2"
              >
                Gmail Address
              </label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="w-4 h-4 text-[#D4AF37]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  id="entry-gmail"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoFocus
                  value={gmailInput}
                  onChange={(e) => {
                    setGmailInput(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="yourname@gmail.com"
                  className="w-full min-h-[48px] pl-10 pr-4 py-3 rounded-xl bg-[#09080B] border border-[#D4AF37]/30 text-[#FBF6EE] placeholder:text-[#6B6661] text-sm sm:text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus:border-[#D4AF37] transition-colors"
                />
              </div>
              {error && (
                <p role="alert" className="mt-2 text-xs text-[#F87171] font-medium">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#991B1B] hover:from-[#B91C1C] hover:to-[#DC2626] text-white font-semibold text-sm sm:text-base tracking-wide border border-[#D4AF37]/50 throne-glow-crimson flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.99] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <span>CONTINUE</span>
              <ArrowRight className="w-4 h-4 text-[#F5C451]" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/10 flex items-center justify-center gap-2 text-xs text-[#9C958C]">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span>Session-only Gmail entry · Zero passwords requested</span>
          </div>
        </div>
      </motion.main>
    </div>
  );
}
