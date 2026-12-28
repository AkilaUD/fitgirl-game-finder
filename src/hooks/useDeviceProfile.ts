import { useEffect, useState } from 'react';
import { detectDeviceProfile, type DeviceProfile } from '../lib/deviceProfile';

function applyDeviceToDocument(p: DeviceProfile) {
  document.documentElement.dataset.device = p.kind;
  document.documentElement.classList.toggle('is-mobile', p.isMobile);
}

export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => {
    const p = detectDeviceProfile();
    if (typeof document !== 'undefined') applyDeviceToDocument(p);
    return p;
  });

  useEffect(() => {
    const update = () => {
      const next = detectDeviceProfile();
      setProfile(next);
      applyDeviceToDocument(next);
    };

    const mqNarrow = window.matchMedia('(max-width: 767px)');
    const mqCoarse = window.matchMedia('(pointer: coarse)');
    mqNarrow.addEventListener('change', update);
    mqCoarse.addEventListener('change', update);
    window.addEventListener('orientationchange', update);
    window.addEventListener('resize', update);

    return () => {
      mqNarrow.removeEventListener('change', update);
      mqCoarse.removeEventListener('change', update);
      window.removeEventListener('orientationchange', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return profile;
}