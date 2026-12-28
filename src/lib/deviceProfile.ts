export type DeviceKind = 'mobile' | 'tablet' | 'desktop';

export interface DeviceProfile {
  kind: DeviceKind;
  /** Phone-sized or phone UA */
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  /** Windows PC — can run the .exe scanner */
  canUsePcScanner: boolean;
}

const MOBILE_UA = /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i;
const TABLET_UA = /iPad|Tablet|PlayBook|Silk/i;
const WINDOWS_UA = /Windows NT/i;
const WINDOWS_PHONE = /Windows Phone|IEMobile|WPDesktop/i;

export function detectDeviceProfile(): DeviceProfile {
  if (typeof navigator === 'undefined') {
    return { kind: 'desktop', isMobile: false, isTablet: false, isDesktop: true, canUsePcScanner: true };
  }

  const ua = navigator.userAgent;
  const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  const tabletUa = TABLET_UA.test(ua) || (MOBILE_UA.test(ua) && width >= 768);
  const mobileUa = MOBILE_UA.test(ua) && !tabletUa;
  const narrowCoarse = width < 768 && coarse;

  let kind: DeviceKind = 'desktop';
  if (tabletUa || (width >= 600 && width < 1024 && coarse)) kind = 'tablet';
  else if (mobileUa || narrowCoarse) kind = 'mobile';

  const isMobile = kind === 'mobile';
  const isTablet = kind === 'tablet';
  const isDesktop = kind === 'desktop';
  const canUsePcScanner = WINDOWS_UA.test(ua) && !WINDOWS_PHONE.test(ua) && !isMobile;

  return { kind, isMobile, isTablet, isDesktop, canUsePcScanner };
}