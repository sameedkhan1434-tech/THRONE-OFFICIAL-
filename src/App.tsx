import { useCallback, useEffect, useState } from 'react';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { Footer } from './components/Footer';
import { GmailEntryGate } from './components/GmailEntryGate';
import { HeroSection } from './components/HeroSection';
import { LeagueSlotsSection } from './components/LeagueSlotsSection';
import { Navbar } from './components/Navbar';
import { TimeSection } from './components/TimeSection';
import {
  fetchPublicSlots,
  fetchSchedule,
  isValidGmailAddress,
} from './lib/api';
import type { LeagueSchedule, PublicSlot } from './types';

const SESSION_GMAIL_KEY = 'throne_official_session_gmail';

export default function App() {
  const [sessionGmail, setSessionGmail] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_GMAIL_KEY) || '';
      return isValidGmailAddress(saved) ? saved.trim().toLowerCase() : '';
    } catch {
      return '';
    }
  });

  const [slots, setSlots] = useState<PublicSlot[]>([]);
  const [schedule, setSchedule] = useState<LeagueSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Admin auth token stays strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const loadPublicData = useCallback(async () => {
    try {
      const [slotsData, scheduleData] = await Promise.all([
        fetchPublicSlots(),
        fetchSchedule(),
      ]);
      setSlots(slotsData);
      setSchedule(scheduleData);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load league data.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionGmail) return;
    void loadPublicData();

    const intervalId = window.setInterval(() => {
      void loadPublicData();
    }, 20000);

    const handleFocus = () => {
      void loadPublicData();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [sessionGmail, loadPublicData]);

  const handleGmailContinue = (gmail: string) => {
    try {
      sessionStorage.setItem(SESSION_GMAIL_KEY, gmail);
    } catch {
      // ignore storage errors
    }
    setSessionGmail(gmail);
  };

  const handleChangeGmail = () => {
    try {
      sessionStorage.removeItem(SESSION_GMAIL_KEY);
    } catch {
      // ignore storage errors
    }
    setSessionGmail('');
  };

  if (!sessionGmail) {
    return (
      <GmailEntryGate
        initialGmail=""
        onContinue={handleGmailContinue}
      />
    );
  }

  const availableCount = slots.filter((s) => s.status === 'AVAILABLE').length;
  const confirmedCount = slots.filter((s) => s.status === 'CONFIRMED').length;

  return (
    <div className="min-h-screen bg-[#070709] text-[#F5EFE6] flex flex-col">
      <Navbar onOpenAdmin={() => setAdminModalOpen(true)} />

      <main className="flex-1">
        {loadError && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
            <div
              role="alert"
              className="p-4 rounded-xl bg-[#1F0B0E] border border-[#DC2626]/60 text-sm text-[#FCA5A5] flex items-center justify-between gap-4"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadPublicData()}
                className="min-h-[36px] px-3 rounded-lg bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        <HeroSection
          sessionGmail={sessionGmail}
          availableCount={availableCount}
          confirmedCount={confirmedCount}
          onChangeGmail={handleChangeGmail}
        />

        <TimeSection
          schedule={schedule}
          loading={loading}
          adminToken={adminToken}
          onAdminAuthenticated={(token) => setAdminToken(token)}
          onScheduleUpdated={(updated) => setSchedule(updated)}
          onOpenFullAdmin={() => setAdminModalOpen(true)}
        />

        <LeagueSlotsSection
          slots={slots}
          loading={loading}
          sessionGmail={sessionGmail}
          onRegistrationComplete={(updatedSlot) => {
            setSlots((prev) =>
              prev.map((s) =>
                s.slotNumber === updatedSlot.slotNumber ? updatedSlot : s
              )
            );
          }}
        />
      </main>

      <Footer />

      <AdminDashboardModal
        open={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        adminToken={adminToken}
        onAdminAuthenticated={(token) => setAdminToken(token)}
        onAdminLogout={() => setAdminToken(null)}
        schedule={schedule}
        onPublicDataRefresh={loadPublicData}
        onScheduleUpdated={(updated) => setSchedule(updated)}
      />
    </div>
  );
}
