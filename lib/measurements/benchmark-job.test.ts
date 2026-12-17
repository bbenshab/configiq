import { webcrypto } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { parseEngineSection } from '@/lib/api/engine'
import { buildBenchmarkJob, recordedRouterContent } from './benchmark-job'
import type { DebugRecord } from '@/lib/debug/types'

vi.stubGlobal('crypto', webcrypto)

const router = 'apiVersion: llm-d.ai/v1alpha1\nkind: EndpointPickerConfig\nplugins: []\n'
const digest = Buffer.from(await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(router))).toString('hex')
const names = ['replicas', 'tensor_parallel_size', 'pipeline_parallel_size', 'data_parallel_size',
  'context_parallel_size', 'decode_context_parallel_size', 'moe_tensor_parallel_size', 'moe_expert_parallel_size',
  'max_model_len', 'max_num_seqs', 'max_num_batched_tokens', 'block_size', 'gpu_memory_utilization',
  'enable_prefix_caching', 'enable_chunked_prefill', 'kv_cache_dtype', 'quantization']
const role = Object.fromEntries(names.map(name => [name, { value: 1, source: 'evaluated' }]))
Object.assign(role, {
  max_model_len: { value: 4096, source: 'evaluated' },
  gpu_memory_utilization: { value: 0.9, source: 'requested' },
  enable_prefix_caching: { value: true, source: 'evaluated' },
  enable_chunked_prefill: { value: null, source: 'not-modeled' },
  kv_cache_dtype: { value: null, source: 'backend-default' },
  quantization: { value: null, source: 'backend-default' },
})
const engine = parseEngineSection({ model: 'example/model', backend: 'vllm', backend_version: '0.31.0',
  mode: 'agg', agg: role, prefill: null, decode: null,
  router: { policy: 'test', path: 'guides/test.yaml', sha256: digest, version: 'v1' } })!
const input = { requestId: 'benchmark-123', engine, inputTokens: 128, outputTokens: 32,
  concurrency: 4, stopKind: 'max_requests' as const, stopValue: 100, prefixTokens: 0, simulator: 'blis', system: 'h200',
  modelImage: 'example/model@sha256:' + 'a'.repeat(64),
  schedulerImage: 'example/epp@sha256:' + 'b'.repeat(64), network: 'eth0' as const,
  routerContent: router }

describe('benchmark job handoff', () => {
  it('preserves engine sources and exact router text', async () => {
    const job = await buildBenchmarkJob(input)
    expect(job.engine).toEqual(engine)
    expect(job.engine.agg?.enable_chunked_prefill).toEqual({ value: null, source: 'not-modeled' })
    expect(job.router_config?.content).toBe(router)
    expect(job.workload).toMatchObject({ concurrency: 4, max_requests: 100, prefix_tokens: 0 })
  })

  it('preserves separate P/D roles and DRA settings', async () => {
    const split = { ...engine, mode: 'disagg' as const, agg: null, prefill: engine.agg,
      decode: { ...engine.agg!, max_num_seqs: { value: 4, source: 'requested' as const } } }
    const job = await buildBenchmarkJob({ ...input, engine: split, network: 'dra', sidecarImage: 'example/sidecar@sha256:' + 'c'.repeat(64) })
    expect(job.engine.decode?.max_num_seqs.value).toBe(4)
    expect(job.runtime).toMatchObject({ network_type: 'dra', dra_resource_key: 'composite.dra.io/gpu-nic-pair', kv_connector: 'NixlConnector' })
  })

  it('is accepted by the actual ServeIt contract when the sibling checkout is available', async () => {
    const serveit = path.resolve(process.cwd(), '../serveit-studio')
    if (!existsSync(path.join(serveit, 'core/benchmark_contract.py'))) return
    for (const job of [await buildBenchmarkJob(input), await buildBenchmarkJob({ ...input,
      engine: { ...engine, mode: 'disagg', agg: null, prefill: engine.agg, decode: engine.agg },
      network: 'dra', sidecarImage: 'example/sidecar@sha256:' + 'c'.repeat(64) })]) {
      const output = execFileSync('python3', ['-c',
        'import json,sys; from core.benchmark_contract import validate_job,assess_job; j=json.load(sys.stdin); validate_job(j); print(json.dumps(assess_job(j)))'],
      { cwd: serveit, input: JSON.stringify(job), encoding: 'utf8' })
      const result = JSON.parse(output)
      expect(result.accepted).toBe(true)
      expect(result.ready_to_execute).toBe(true)
      expect(result.warnings.some((item: { field: string }) => item.field.endsWith('enable_chunked_prefill'))).toBe(true)
    }
  })

  it('refuses altered router bytes and invalid workload', async () => {
    await expect(buildBenchmarkJob({ ...input, routerContent: router + 'changed' })).rejects.toThrow('digest')
    await expect(buildBenchmarkJob({ ...input, concurrency: 0 })).rejects.toThrow('Concurrency')
  })

  it('preserves duration as an alternative stop condition', async () => {
    const job = await buildBenchmarkJob({ ...input, stopKind: 'duration_seconds', stopValue: 60 })
    expect(job.workload).toMatchObject({ duration_seconds: 60 })
    expect(job.workload).not.toHaveProperty('max_requests')
  })

  it('uses recorded router content only when the matching path is unambiguous', () => {
    const debug = { invocations: [{ files: [{ path: 'router/guides/test.yaml', contents: router }] }] } as unknown as DebugRecord
    expect(recordedRouterContent(debug, engine)).toBe(router)
    debug.invocations[0].files.push({ path: 'router/guides/test.yaml', contents: 'different' })
    expect(recordedRouterContent(debug, engine)).toBeNull()
  })
})
