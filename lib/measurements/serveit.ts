import { z } from 'zod';

const scalar = z.union([z.string(), z.number().finite(), z.boolean(), z.null()]);
const nullableNumber = z.number().finite().nullable();
const percentiles = z.object({ p50: nullableNumber, p90: nullableNumber, p95: nullableNumber,
  p99: nullableNumber, mean: nullableNumber }).strict();

const record = z.object({
  source: z.object({ kind: z.enum(['measured', 'simulated']), measurement_kind: z.literal('aggregate'),
    status: z.string().nullable() }).strict(),
  identity: z.object({ run_id: z.number().int(), test_row_id: z.number().int().nullable(),
    cycle_index: z.number().int().nullable() }).strict(),
  model: z.object({ id: z.string().nullable() }).strict(),
  environment: z.object({ gpu_model: z.string().nullable(), network_type: z.string().nullable() }).strict(),
  runtime: z.object({ image: z.string().nullable(), epp_image: z.string().nullable(),
    epp_plugins: z.array(z.string()).nullable(), epp_config_sha256: z.string().nullable() }).strict(),
  workload: z.record(z.string(), z.union([scalar, z.array(z.record(z.string(), scalar))])),
  topology: z.record(z.string(), scalar),
  requested_config: z.record(z.string(), scalar),
  effective_config: z.null(),
  measurements: z.object({ ttft_ms: percentiles, tpot_ms: percentiles, itl_ms: percentiles,
    request_throughput_rps: nullableNumber, output_tokens_per_second: nullableNumber,
    total_tokens_per_second: nullableNumber, gpu_utilization: nullableNumber,
    kv_cache_usage: nullableNumber, cache_hit_pct: nullableNumber,
    requests: z.object({ total: nullableNumber, successful: nullableNumber, errored: nullableNumber,
      incomplete: nullableNumber }).strict() }).strict(),
  termination: z.record(z.string(), scalar),
}).strict();

const bundle = z.object({
  schema_version: z.literal(1),
  source: z.object({ kind: z.literal('serveit'), exported_at: z.string(),
    simulated_rows_excluded: z.number().int().nonnegative() }).strict(),
  records: z.array(record).max(5000),
}).strict();

export type ServeItBundle = z.infer<typeof bundle>;
export const MAX_BUNDLE_BYTES = 2_000_000;

export function parseServeItBundle(value: unknown): ServeItBundle {
  return bundle.parse(value);
}
