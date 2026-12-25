import { describe, expect, it } from 'vitest';
import { isSameSite, siteCandidates } from '../src/site';

describe('site address', () => {
  it.each([
    ['club.example', ['https://club.example']],
    ['  https://Club.example/  ', ['https://club.example']],
    ['http://club.example', ['https://club.example']],
    ['club.example/chess/', ['https://club.example/chess', 'https://club.example']],
    ['https://club.example/wp-admin/index.php', ['https://club.example']],
    ['https://club.example/chess/wp-login.php?x=1#y', ['https://club.example/chess', 'https://club.example']],
    ['localhost:8888', ['http://localhost:8888']],
    ['club.test', ['http://club.test']],
    ['https://club.test', ['https://club.test']],
  ])('%s', (input, expected) => {
    expect(siteCandidates(input)).toEqual(expected);
  });

  it.each(['', 'ftp://club.example', 'not a site', 'javascript:alert(1)'])('refuses "%s"', input => {
    expect(() => siteCandidates(input)).toThrow();
  });
});

it('compares sites', () => {
  expect(isSameSite('http://www.club.example/', 'https://club.example')).toBe(true);
  expect(isSameSite('https://club.example/a', 'https://club.example/b')).toBe(false);
  expect(isSameSite('https://club.example', 'https://club.example.evil.test')).toBe(false);
  expect(isSameSite('nonsense', 'nonsense')).toBe(false);
});
