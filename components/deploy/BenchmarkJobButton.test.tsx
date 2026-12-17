// @vitest-environment happy-dom
import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { parseEngineSection } from '@/lib/api/engine';
import { BenchmarkJobButton } from './BenchmarkJobButton';

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

it('opens a P/D handoff with explicit runtime and workload inputs', async () => {
  const engine = parseEngineSection({ model: 'example/model', backend: 'vllm', mode: 'disagg',
    prefill: {}, decode: {}, router: null });
  await act(async () => root.render(<BenchmarkJobButton engine={engine} system="h200" simulator="blis"
    inputTokens={128} outputTokens={32} concurrency={4} prefixTokens={0} />));
  const button = Array.from(document.querySelectorAll('button')).find(item => item.textContent?.includes('Export benchmark job'));
  expect(button).toBeDefined();
  await act(async () => button!.click());
  expect(document.body.textContent).toContain('Export benchmark job');
  expect(document.getElementById('benchmark-sidecar-image')).not.toBeNull();
  expect((document.getElementById('benchmark-concurrency') as HTMLInputElement).value).toBe('4');
  expect((document.getElementById('benchmark-max-requests') as HTMLInputElement).value).toBe('');
  expect(document.getElementById('benchmark-router')).not.toBeNull();
});
