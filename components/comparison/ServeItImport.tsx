'use client';

import * as React from 'react';
import { Alert, Button, FormGroup } from '@patternfly/react-core';
import { MAX_BUNDLE_BYTES, parseServeItBundle, type ServeItBundle } from '@/lib/measurements/serveit';

function value(value: unknown, unit = ''): string {
  return typeof value === 'number' && Number.isFinite(value) ? `${value.toLocaleString()}${unit}` : 'Not reported';
}

/** An explicitly selected private bundle stays in component memory, not the comparison set. */
export function ServeItImport() {
  const [bundle, setBundle] = React.useState<ServeItBundle | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > MAX_BUNDLE_BYTES) throw new Error('File exceeds the 2 MB limit.');
      const parsed = parseServeItBundle(JSON.parse(await file.text()));
      setBundle(parsed);
      setError(null);
    } catch {
      setError('Could not read the measurement bundle. Select a valid ServeIt v1 JSON file under 2 MB.');
    }
  }

  return (
    <section aria-labelledby="serveit-import-title" style={{ marginBlock: '24px' }}>
      <h2 id="serveit-import-title">ServeIt measurements</h2>
      <p>Inspect a measurement bundle locally in this browser. Predictions and measurements should be compared only when their workload and deployment match.</p>
      <FormGroup label="Import a measurement bundle" fieldId="serveit-import">
        <input id="serveit-import" type="file" accept="application/json,.json" onChange={onFile} />
      </FormGroup>
      {error && <Alert isInline variant="danger" title={error} />}
      {bundle && <>
        <p>{bundle.records.length} records · {bundle.source.simulated_rows_excluded} simulated records excluded · exported {bundle.source.exported_at}</p>
        <Button variant="secondary" onClick={() => setBundle(null)}>Clear measurements</Button>
        {bundle.records.map((item, index) => (
          <section key={`${item.identity.run_id}-${item.identity.test_row_id}-${index}`} aria-label={`Measurement ${index + 1}`} style={{ marginBlock: '16px' }}>
            <h3>{item.source.kind === 'measured' ? 'Measured' : 'Simulated'} · {item.model.id ?? 'Model not reported'} · run {item.identity.run_id}</h3>
            <p>Test {item.identity.test_row_id ?? 'not reported'} · {item.source.status ?? 'status unknown'} · {item.topology.architecture ?? 'architecture unknown'} · TP {value(item.topology.tp)}</p>
            <p>Input {value(item.workload.isl)} tokens · output {value(item.workload.osl)} tokens · requested concurrency {value(item.workload.concurrency_requested)} · observed {value(item.workload.concurrency_observed_mean)}</p>
            <p>TTFT p50: {value(item.measurements.ttft_ms.p50, ' ms')} · TPOT p50: {value(item.measurements.tpot_ms.p50, ' ms')} · ITL p50: {value(item.measurements.itl_ms.p50, ' ms')} · output: {value(item.measurements.output_tokens_per_second, ' tokens/s')}</p>
            <p>Duration: {value(item.termination.benchmark_duration_s, ' s')} / {value(item.termination.configured_duration_s, ' s')} configured · end: {item.termination.measurement_end_reason ?? 'unknown'} · GPU: {item.environment.gpu_model ?? 'not reported'}</p>
          </section>
        ))}
      </>}
    </section>
  );
}
