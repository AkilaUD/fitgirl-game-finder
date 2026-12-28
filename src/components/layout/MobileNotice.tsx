import { useState } from 'react';
import { useDeviceProfile } from '../../hooks/useDeviceProfile';

const DISMISS_KEY = 'rf.mobileNotice.dismissed';

export function MobileNotice() {
  const { isMobile, canUsePcScanner } = useDeviceProfile();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (!isMobile || dismissed) return null;

  return (
    <div className="mobile-notice hud-corners" role="status">
      <p>
        {canUsePcScanner
          ? 'Small screen mode — browsing and quick scan work here; full hardware pairing works best on a wider window.'
          : 'Phone or tablet — browse repacks and quick scan work here. For exact PC specs and the Windows scanner, open Game Finder on a Windows desktop.'}
      </p>
      <button
        type="button"
        className="btn ghost mobile-notice-dismiss"
        onClick={() => {
          setDismissed(true);
          try {
            sessionStorage.setItem(DISMISS_KEY, '1');
          } catch {
            /* ignore */
          }
        }}
      >
        Got it
      </button>
    </div>
  );
}