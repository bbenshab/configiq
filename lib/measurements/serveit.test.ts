import { describe, expect, it } from 'vitest';
import { parseServeItBundle } from './serveit';

const percentiles = { p50: 5, p90: null, p95: null, p99: null, mean: null };
const input = {
  schema_version: 1,
  source: { kind: 'serveit', exported_at: '2026-12-13T00:00:00Z', simulated_rows_excluded: 0 },
  records: [{
    source: { kind: 'measured', measurement_kind: 'aggregate', status: 'completed' },
    identity: { run_id: 1, test_row_id: 2, cycle_index: null },
    model: { id: 'test/model' }, environment: { gpu_model: null, network_type: 'dra' },
    runtime: { image: null, epp_image: null, epp_plugins: null, epp_config_sha256: null },
    workload: { isl: 2048, osl: 128, parallel_workloads: null }, topology: { tp: 4 },
    requested_config: {}, effective_config: null,
    measurements: { ttft_ms: percentiles, tpot_ms: percentiles, itl_ms: percentiles,
      request_throughput_rps: null, output_tokens_per_second: null, total_tokens_per_second: null,
      gpu_utilization: null, kv_cache_usage: null, cache_hit_pct: null,
      requests: { total: null, successful: null, errored: null, incomplete: null } },
    termination: { requests_exhausted: true, benchmark_duration_s: 55 },
  }],
};

describe('ServeIt measurement bundles', () => {
  it('preserves measurement provenance and early termination', () => {
    const parsed = parseServeItBundle(input);
    expect(parsed.records[0].source.kind).toBe('measured');
    expect(parsed.records[0].termination.requests_exhausted).toBe(true);
  });

  it('rejects unsupported versions and unexpected record fields', () => {
    expect(() => parseServeItBundle({ ...input, schema_version: 2 })).toThrow();
    expect(() => parseServeItBundle({ ...input, records: [{ ...input.records[0], secret: 'x' }] })).toThrow();
  });
});
