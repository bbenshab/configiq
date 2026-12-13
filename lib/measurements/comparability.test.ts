import { describe, expect, it } from 'vitest';
import type { ComparisonEntry } from '@/lib/comparison/types';
import type { ServeItBundle } from './serveit';
import { comparability } from './comparability';

describe('measurement comparability', () => {
  it('identifies mismatches, missing deployment evidence, and exhausted traces', () => {
    const prediction = { model: 'model/a', workload: { isl: 1024, osl: 128, concurrency: 4 },
      topology: { tp: 2 } } as ComparisonEntry;
    const record = { source: { kind: 'measured', status: 'completed' }, model: { id: 'model/b' },
      workload: { isl: 1024, osl: 128, concurrency_requested: 8 }, topology: { tp: 2 },
      environment: { gpu_model: null }, runtime: { image: null }, effective_config: null,
      termination: { requests_exhausted: true } } as ServeItBundle['records'][number];
    const issues = comparability(prediction, record);
    expect(issues).toContain('Model differs: prediction model/a, run model/b.');
    expect(issues).toContain('Requested concurrency differs: prediction 4, run 8.');
    expect(issues).toContain('Effective engine settings are not reported.');
    expect(issues.some(issue => issue.includes('exhausted'))).toBe(true);
  });
});
