import type { ComparisonEntry } from '@/lib/comparison/types';
import type { ServeItBundle } from './serveit';

type RecordEntry = ServeItBundle['records'][number];

/** Differences and unknowns must remain visible before interpreting an overlay. */
export function comparability(entry: ComparisonEntry, measured: RecordEntry): string[] {
  const issues: string[] = [];
  if (measured.source.kind !== 'measured') issues.push('The imported record is simulated, not measured.');
  if (measured.source.status !== 'completed') issues.push('The imported test did not complete successfully.');
  const compare = (label: string, predicted: unknown, actual: unknown) => {
    if (predicted == null || actual == null) issues.push(`${label} is not reported on both sides.`);
    else if (predicted !== actual) issues.push(`${label} differs: prediction ${predicted}, run ${actual}.`);
  };
  compare('Model', entry.model, measured.model.id);
  compare('Input tokens', entry.workload.isl, measured.workload.isl);
  compare('Output tokens', entry.workload.osl, measured.workload.osl);
  compare('Requested concurrency', entry.workload.concurrency, measured.workload.concurrency_requested);
  compare('Tensor parallelism', entry.topology.tp, measured.topology.tp);
  if (!measured.environment.gpu_model) issues.push('Run GPU model is not reported.');
  if (!measured.runtime.image) issues.push('Deployed serving image is not reported.');
  if (!measured.effective_config) issues.push('Effective engine settings are not reported.');
  if (measured.termination.requests_exhausted === true) issues.push('The workload was exhausted before or at the end of the run.');
  return issues;
}
