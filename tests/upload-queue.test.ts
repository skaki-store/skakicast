import { beforeEach, expect, it, vi } from 'vitest';
import { UploadQueue } from '../src/upload-queue';

const upload = vi.fn<() => Promise<void>>();
const reset = vi.fn<() => Promise<void>>();
const failed = vi.fn();
const recovered = vi.fn();
let queue: UploadQueue;

beforeEach(() => {
  vi.useFakeTimers();
  for (const mock of [upload, reset]) mock.mockReset().mockResolvedValue();
  failed.mockReset();
  recovered.mockReset();
  queue = new UploadQueue(upload, reset, { failed, recovered });
});

async function seconds(count: number) {
  for (let i = 0; i < count; i++) {
    vi.advanceTimersByTime(1000);
    await queue.tick();
  }
}

it('uploads once per change', async () => {
  await seconds(3);
  expect(upload).not.toHaveBeenCalled();
  queue.request();
  queue.request();
  await seconds(3);
  expect(upload).toHaveBeenCalledTimes(1);
});

it('keeps a change made during an upload, and never uploads twice at once', async () => {
  let finish = () => {};
  upload.mockImplementationOnce(() => new Promise(resolve => (finish = resolve)));
  queue.request();
  const first = queue.tick();
  queue.request(); // a move is played while the upload runs
  await seconds(5);
  expect(upload).toHaveBeenCalledTimes(1);
  finish();
  await first;
  await seconds(1);
  expect(upload).toHaveBeenCalledTimes(2);
});

it('retries until it works, waiting longer, and reports each problem once', async () => {
  upload.mockRejectedValue(new Error('offline'));
  queue.request();
  await seconds(300);
  const attempts = upload.mock.calls.length;
  expect(attempts).toBeGreaterThan(10);
  expect(attempts).toBeLessThan(20);
  expect(failed.mock.calls).toEqual([['offline']]);

  upload.mockRejectedValue(new Error('error 500'));
  await seconds(31);
  expect(failed).toHaveBeenLastCalledWith('error 500');

  upload.mockResolvedValue();
  await seconds(31);
  expect(recovered).toHaveBeenCalledTimes(1);
  const done = upload.mock.calls.length;
  await seconds(60);
  expect(upload).toHaveBeenCalledTimes(done);
});

it('resets before uploading, and only once when the upload then fails', async () => {
  upload.mockRejectedValueOnce(new Error('offline'));
  queue.requestReset();
  await seconds(10);
  expect(reset).toHaveBeenCalledTimes(1);
  expect(upload).toHaveBeenCalledTimes(2);
  expect(reset.mock.invocationCallOrder[0]).toBeLessThan(upload.mock.invocationCallOrder[0]);
});

it('does not upload when the reset fails', async () => {
  reset.mockRejectedValueOnce(new Error('offline'));
  queue.requestReset();
  await seconds(1);
  expect(upload).not.toHaveBeenCalled();
  await seconds(5);
  expect(reset).toHaveBeenCalledTimes(2);
  expect(upload).toHaveBeenCalledTimes(1);
});

it('stops', async () => {
  queue.request();
  queue.stop();
  await seconds(5);
  expect(upload).not.toHaveBeenCalled();
});
