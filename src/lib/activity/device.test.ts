import { describe, expect, it } from 'vitest';
import { deviceLabel, isNetwork, isNoise } from './device';

describe('deviceLabel', () => {
  it('names the device and browser', () => {
    expect(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605 Version/18.0 Mobile Safari/604')).toBe('iPhone · Safari');
    expect(deviceLabel('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537 Chrome/140 Safari/537 Edg/140')).toBe('Windows · Edge');
    expect(deviceLabel('Mozilla/5.0 (Linux; Android 15) AppleWebKit/537 Chrome/140 Mobile Safari/537')).toBe('Android · Chrome');
  });
});

describe('problem filter', () => {
  it('drops noise, keeps real errors', () => {
    expect(isNoise('NEXT_REDIRECT;replace;/login')).toBe(true);
    expect(isNoise("Cannot read properties of null (reading 'id')")).toBe(false);
    expect(isNetwork('TypeError: Failed to fetch')).toBe(true);
  });
});
