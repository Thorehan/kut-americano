import { describe, expect, it } from 'vitest';
import { BUILD_UNKNOWN, CAP_CUSTOM, SERVER_CAPS, VERSION_PATH, buildCode, versionInfo } from '../src';

describe('sürüm ucu (GET /v1/surum)', () => {
  it('derleme kodu: yalnız onaltılık commit kodu geçer, 7 haneye kısalır', () => {
    expect(buildCode('0123456789abcdef0123456789abcdef01234567')).toBe('0123456');
    expect(buildCode('  ABCDEF1\n')).toBe('abcdef1');
    expect(buildCode('abc')).toBe(BUILD_UNKNOWN); // çok kısa
    expect(buildCode('yerel')).toBe(BUILD_UNKNOWN);
    expect(buildCode('<script>')).toBe(BUILD_UNKNOWN);
    expect(buildCode('')).toBe(BUILD_UNKNOWN);
    expect(buildCode(undefined)).toBe(BUILD_UNKNOWN);
    expect(buildCode(1234567)).toBe(BUILD_UNKNOWN);
  });
  it('yanıt yalnız iki alan taşır: derleme ve protokol', () => {
    const v = versionInfo('bf933ef0000');
    expect(Object.keys(v).sort()).toEqual(['derleme', 'protokol']);
    expect(v.derleme).toBe('bf933ef');
    expect(v.protokol).toEqual([...SERVER_CAPS]);
  });
  it('protokol listesi özel el yeteneğini içerir; yanıt listenin kopyasıdır', () => {
    expect(SERVER_CAPS).toContain(CAP_CUSTOM);
    const v = versionInfo(null);
    v.protokol.push('x');
    expect(versionInfo(null).protokol).toEqual([...SERVER_CAPS]);
    expect(VERSION_PATH).toBe('/v1/surum');
  });
});
