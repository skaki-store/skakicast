import { beforeEach, expect, it, test, vi } from 'vitest';
import { toast } from 'vue3-toastify';
import { openDeepLinks, parseDeepLink } from '../src/deep-links';
import { router } from '../src/router';
import { connected } from './helpers';

test('basic deep links', () => {
  expect(parseDeepLink('skakicast://')).toEqual({ scheme: 'skakicast', path: '/' });
  expect(parseDeepLink('skakicast://rounds/12?site=https%3A%2F%2Fclub.example')).toEqual({
    scheme: 'skakicast',
    path: '/rounds/12?site=https%3A%2F%2Fclub.example',
  });
});

test('invalid deep links', () => {
  expect(() => parseDeepLink('foo')).toThrowError('Invalid deep link: foo');
});

const push = vi.spyOn(router, 'push').mockResolvedValue(undefined);

beforeEach(() => {
  push.mockClear();
  vi.mocked(toast.error).mockClear();
});

it('opens rounds and tournaments of the connected site', () => {
  connected();
  openDeepLinks([
    'skakicast://rounds/12?site=https%3A%2F%2Fclub.example',
    'skakicast://events/3?site=https://www.club.example/',
  ]);
  expect(push.mock.calls).toEqual([['/rounds/12'], ['/events/3']]);
});

it('never switches to another site', () => {
  const user = connected();
  openDeepLinks(['skakicast://rounds/12?site=https%3A%2F%2Fevil.example']);
  expect(push).not.toHaveBeenCalled();
  expect(toast.error).toHaveBeenCalled();
  expect(user.site?.base).toBe('https://club.example');
});

it('ignores everything else', () => {
  connected();
  openDeepLinks([
    'foo',
    'skakicast://settings?site=https://club.example',
    'skakicast://rounds/12',
    'skakicast://rounds/x?site=https://club.example',
  ]);
  expect(push).not.toHaveBeenCalled();
});
