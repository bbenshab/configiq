import type { EngineSection } from '@/lib/api/engine'
import type { DebugRecord } from '@/lib/debug/types'

export interface BenchmarkJobInput {
  requestId: string
  engine: EngineSection
  inputTokens: number
  outputTokens: number
  concurrency: number
  stopKind: 'max_requests' | 'duration_seconds'
  stopValue: number
  prefixTokens: number
  simulator: string
  system: string
  modelImage: string
  schedulerImage: string
  network: 'eth0' | 'dra'
  sidecarImage?: string
  routerContent?: string
}

/** Find the exact router bytes captured alongside a simulation, if available. */
export function recordedRouterContent(debug: DebugRecord | null | undefined, engine: EngineSection): string | null {
  if (!engine.router || !debug) return null
  const expected = engine.router.sha256.replace(/^sha256:/, '').toLowerCase()
  if (!/^[a-f0-9]{64}$/.test(expected)) return null
  const suffix = `router/${engine.router.path}`
  const candidates = debug.invocations.flatMap(invocation => invocation.files)
    .filter(file => file.path === suffix || file.path.endsWith(`/${suffix}`))
    .map(file => file.contents)
  return new Set(candidates).size === 1 ? candidates[0] : null
}

/** Construct the public handoff without synthesizing missing engine values. */
export async function buildBenchmarkJob(input: BenchmarkJobInput) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.requestId)) {
    throw new Error('Use a request ID of 1–128 letters, digits, dots, underscores, colons, or hyphens.')
  }
  for (const [label, value] of [['Input tokens', input.inputTokens], ['Output tokens', input.outputTokens],
    ['Concurrency', input.concurrency], ['Stop value', input.stopValue]] as const) {
    if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`${label} must be a positive whole number.`)
  }
  if (!Number.isSafeInteger(input.prefixTokens) || input.prefixTokens < 0 || input.prefixTokens > input.inputTokens) {
    throw new Error('Prefix tokens must be between zero and the input length.')
  }
  if (!input.modelImage.trim() || !input.schedulerImage.trim()) {
    throw new Error('Provide the model-server and scheduler image references.')
  }
  if (!input.system.trim() || !input.simulator.trim()) {
    throw new Error('The selected result did not report its simulator and hardware system.')
  }
  if (input.engine.mode === 'disagg' && !input.sidecarImage?.trim()) {
    throw new Error('Provide the P/D routing sidecar image reference.')
  }
  const content = input.routerContent
  if (content) {
    if (!input.engine.router) throw new Error('The evaluated engine did not report router metadata.')
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content))
    const actual = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
    if (actual !== input.engine.router.sha256.replace(/^sha256:/, '').toLowerCase()) {
      throw new Error('The router configuration does not match the evaluated router digest.')
    }
  }
  const runtimeImages = [input.modelImage.trim(), input.schedulerImage.trim(),
    ...(input.engine.mode === 'disagg' ? [input.sidecarImage!.trim()] : [])]
  if (runtimeImages.some(image => !/^[A-Za-z0-9][A-Za-z0-9._/@:-]{0,255}$/.test(image))) {
    throw new Error('Use valid image references without whitespace or credentials.')
  }
  return {
    contract: 'serveit.benchmark-job',
    version: 1,
    request_id: input.requestId,
    mode: 'exact_validation',
    engine: input.engine,
    workload: {
      kind: 'synthetic', input_tokens: input.inputTokens, output_tokens: input.outputTokens,
      rate_type: 'concurrent', concurrency: input.concurrency, [input.stopKind]: input.stopValue,
      prefix_tokens: input.prefixTokens,
    },
    runtime: {
      model_image: input.modelImage.trim(), scheduler_image: input.schedulerImage.trim(),
      network_type: input.network,
      ...(input.network === 'dra' ? {
        dra_device_class: 'composite-gpu-nic-pair', dra_resource_key: 'composite.dra.io/gpu-nic-pair',
      } : {}),
      ...(input.engine.mode === 'disagg' ? {
        kv_connector: 'NixlConnector', sidecar_image: input.sidecarImage!.trim(),
      } : {}),
    },
    ...(content ? { router_config: { content } } : {}),
    provenance: { source: 'configiq', simulator: input.simulator, system: input.system },
  }
}
