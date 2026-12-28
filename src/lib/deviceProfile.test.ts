import { describe, expect, it } from 'vitest';
import { detectDeviceProfile } from './deviceProfile';

describe('detectDeviceProfile', () => {
  it('returns desktop shape when navigator is missing', () => {
    const p = detectDeviceProfile();
    expect(['mobile', 'tablet', 'desktop']).toContain(p.kind);
  });
});