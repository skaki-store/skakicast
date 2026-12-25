import { vi } from 'vitest';

// Everything the app asks of Tauri, replaced for all tests. Tests give the mocks answers.
vi.mock('@tauri-apps/plugin-http', () => ({ fetch: vi.fn() }));
vi.mock('@tauri-apps/plugin-notification', () => ({
  isPermissionGranted: vi.fn(async () => false),
  requestPermission: vi.fn(),
  sendNotification: vi.fn(),
}));
vi.mock('vue3-toastify', () => ({ toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() } }));
