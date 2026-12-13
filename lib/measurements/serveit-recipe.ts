import type { RecommendResult } from '@/lib/api/recommend';
import type { RecommendRequest } from '@/lib/api/schemas';

/** Export only aggregate recommendations expressible by ServeIt's single-test UI. */
export function serveItRecipe(params: RecommendRequest, result: RecommendResult): object | null {
  const r = result.recommendation;
  const concurrency = params.target_concurrency;
  if (result.mode !== 'agg' || r.dataParallelSize !== 1 || r.contextParallelSize !== 1 ||
      concurrency == null || !Number.isInteger(concurrency) || concurrency <= 0 || !Number.isInteger(r.tensorParallelSize) ||
      r.tensorParallelSize <= 0 || !Number.isInteger(r.pipelineParallelSize) || r.pipelineParallelSize <= 0 ||
      !Number.isInteger(r.replicasNeeded) || r.replicasNeeded <= 0) return null;
  return {
    recipe_id: `configiq-${result.requestId}`,
    name: `ConfigIQ recommendation for ${params.model_path}`,
    goal: 'single_test',
    provenance: { source: 'configiq', simulator: result.simulator, request_id: result.requestId,
      predicted: { ttft_ms: result.performance.ttftLatencyMs, tpot_ms: result.performance.tpotMs,
        output_tokens_per_second: result.throughput.tokensPerSecond } },
    requires: { min_gpus: r.gpusNeeded },
    config: { goal: 'single_test', model: params.model_path, isl: params.isl, osl: params.osl,
      users: concurrency, single_test_architecture: 'aggregated',
      single_test_tp: r.tensorParallelSize, single_test_pipeline_parallelism: r.pipelineParallelSize,
      single_test_replicas: r.replicasNeeded },
  };
}
