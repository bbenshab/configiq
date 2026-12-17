import { describe, expect, it } from 'vitest';
import type { ComparisonEntry } from '@/lib/comparison/types';
import type { ServeItBundle } from './serveit';
import { comparability } from './comparability';

describe('measurement comparability', () => {
  it('identifies mismatches, missing deployment evidence, and exhausted traces', () => {
    const prediction = { model: 'model/a', workload: { isl: 1024, osl: 128, concurrency: 4 },
      topology: { tp: 2 } } as ComparisonEntry;
    const percentiles = { p50: null, p90: null, p95: null, p99: null, mean: null };
    const record: ServeItBundle['records'][number] = {
      source: { kind: 'measured', measurement_kind: 'aggregate', status: 'completed' },
      identity: { run_id: 1, test_row_id: 2, cycle_index: null }, model: { id: 'model/b' },
      workload: { isl: 1024, osl: 128, concurrency_requested: 8 }, topology: { tp: 2 },
      environment: { gpu_model: null, network_type: null },
      runtime: { image: null, epp_image: null, epp_plugins: null, epp_config_sha256: null },
      requested_config: {}, effective_config: null,
      measurements: { ttft_ms: percentiles, tpot_ms: percentiles, itl_ms: percentiles,
        request_throughput_rps: null, output_tokens_per_second: null, total_tokens_per_second: null,
        gpu_utilization: null, kv_cache_usage: null, cache_hit_pct: null,
        requests: { total: null, successful: null, errored: null, incomplete: null } },
      termination: { requests_exhausted: true } };
    const issues = comparability(prediction, record);
    expect(issues).toContain('Model differs: prediction model/a, run model/b.');
    expect(issues).toContain('Requested concurrency differs: prediction 4, run 8.');
    expect(issues).toContain('Effective engine settings are not reported.');
    expect(issues.some(issue => issue.includes('exhausted'))).toBe(true);
  });
});
