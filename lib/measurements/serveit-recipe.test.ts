import { describe, expect, it } from 'vitest';
import type { RecommendRequest } from '@/lib/api/schemas';
import type { RecommendResult } from '@/lib/api/recommend';
import { serveItRecipe } from './serveit-recipe';

const params = { model_path: 'test/model', system: 'h200', isl: 2048, osl: 128,
  target_concurrency: 32 } as RecommendRequest;
const result = { requestId: '123', simulator: 'sample', mode: 'agg',
  recommendation: { gpusNeeded: 8, tensorParallelSize: 4, pipelineParallelSize: 1,
    dataParallelSize: 1, contextParallelSize: 1, replicasNeeded: 2 },
  performance: { ttftLatencyMs: 50, tpotMs: 10 },
  throughput: { tokensPerSecond: 300 } } as RecommendResult;

describe('ServeIt recipe handoff', () => {
  it('exports a supported aggregate recommendation and prediction provenance', () => {
    expect(serveItRecipe(params, result)).toMatchObject({ goal: 'single_test',
      provenance: { source: 'configiq', predicted: { ttft_ms: 50 } },
      config: { model: 'test/model', users: 32, single_test_architecture: 'aggregated',
        single_test_tp: 4, single_test_replicas: 2 } });
  });
  it('does not silently translate unsupported topology or request-rate intent', () => {
    expect(serveItRecipe(params, { ...result, mode: 'disagg' })).toBeNull();
    expect(serveItRecipe({ ...params, target_concurrency: null, target_request_rate: 5 }, result)).toBeNull();
    expect(serveItRecipe(params, { ...result, recommendation: { ...result.recommendation, dataParallelSize: 2 } })).toBeNull();
  });
});
