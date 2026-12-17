'use client';

import * as React from 'react';
import {
  Alert, Button, Form, FormGroup, FormSelect, FormSelectOption,
  Modal, ModalBody, ModalFooter, ModalHeader, TextArea, TextInput, Tooltip,
} from '@patternfly/react-core';
import type { EngineSection } from '@/lib/api/engine';
import type { DebugRecord } from '@/lib/debug/types';
import { buildBenchmarkJob, recordedRouterContent } from '@/lib/measurements/benchmark-job';

interface Props {
  engine: EngineSection | null;
  system: string;
  simulator: string;
  inputTokens: number;
  outputTokens: number;
  concurrency: number | null;
  prefixTokens: number;
  debug?: DebugRecord | null;
  disabledReason?: string | null;
}

/** Export the evaluated configuration for validation in a ServeIt instance. */
export function BenchmarkJobButton(props: Props) {
  const [open, setOpen] = React.useState(false);
  const [modelImage, setModelImage] = React.useState('');
  const [schedulerImage, setSchedulerImage] = React.useState('');
  const [sidecarImage, setSidecarImage] = React.useState('');
  const [network, setNetwork] = React.useState<'eth0' | 'dra'>('eth0');
  const [router, setRouter] = React.useState('');
  const [concurrency, setConcurrency] = React.useState('');
  const [maxRequests, setMaxRequests] = React.useState('');
  const [requestId, setRequestId] = React.useState('');
  const [stopKind, setStopKind] = React.useState<'max_requests' | 'duration_seconds'>('max_requests');
  const [error, setError] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState(false);

  const reason = props.disabledReason ?? (props.engine == null ? 'This result did not report engine limits.' : null);
  const show = () => {
    setRequestId(`benchmark-${crypto.randomUUID()}`);
    setConcurrency(props.concurrency == null ? '' : String(props.concurrency));
    setRouter(props.engine ? recordedRouterContent(props.debug, props.engine) ?? '' : '');
    setStopKind('max_requests');
    setMaxRequests('');
    setError(null);
    setOpen(true);
  };
  const exportJob = async () => {
    if (!props.engine) return;
    setExporting(true);
    setError(null);
    try {
      const job = await buildBenchmarkJob({
        requestId, engine: props.engine, inputTokens: props.inputTokens, outputTokens: props.outputTokens,
        concurrency: Number(concurrency), stopKind, stopValue: Number(maxRequests), prefixTokens: props.prefixTokens,
        simulator: props.simulator, system: props.system, modelImage, schedulerImage, sidecarImage,
        network, routerContent: router || undefined,
      });
      const url = URL.createObjectURL(new Blob([JSON.stringify(job, null, 2)], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'benchmark-job.json';
      anchor.click();
      URL.revokeObjectURL(url);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The benchmark job could not be exported.');
    } finally {
      setExporting(false);
    }
  };
  const button = <Button variant="secondary" onClick={show} isDisabled={reason != null}>Export benchmark job</Button>;
  return <>
    {reason ? <Tooltip content={reason}><span tabIndex={0}>{button}</span></Tooltip> : button}
    <Modal isOpen={open} onClose={() => setOpen(false)} variant="medium" aria-labelledby="benchmark-job-title">
      <ModalHeader title="Export benchmark job" labelId="benchmark-job-title" />
      <ModalBody>
        <p>Export the selected configuration, then open your ServeIt instance and use Benchmark job to validate and run it. If the EPP configuration was not captured, paste its exact YAML from the evaluated router.</p>
        <Alert variant="info" isInline title="Exact execution is assessed by ServeIt">
          Unknown engine values remain unknown. Provide digest-pinned images and the evaluated router configuration; ServeIt reports any unsupported settings before starting.
        </Alert>
        {error && <Alert variant="danger" isInline title="Unable to export">{error}</Alert>}
        <Form>
          <FormGroup label="Request ID" fieldId="benchmark-request-id"><TextInput id="benchmark-request-id" value={requestId} onChange={(_e, v) => setRequestId(v)} /></FormGroup>
          <FormGroup label="Concurrency" fieldId="benchmark-concurrency"><TextInput id="benchmark-concurrency" type="number" value={concurrency} onChange={(_e, v) => setConcurrency(v)} /></FormGroup>
          <FormGroup label="Stop condition" fieldId="benchmark-stop-kind">
            <FormSelect id="benchmark-stop-kind" value={stopKind} onChange={(_e, v) => setStopKind(v as 'max_requests' | 'duration_seconds')}>
              <FormSelectOption value="max_requests" label="Maximum requests" /><FormSelectOption value="duration_seconds" label="Duration in seconds" />
            </FormSelect>
          </FormGroup>
          <FormGroup label={stopKind === 'max_requests' ? 'Maximum requests' : 'Duration in seconds'} fieldId="benchmark-max-requests"><TextInput id="benchmark-max-requests" type="number" value={maxRequests} onChange={(_e, v) => setMaxRequests(v)} /></FormGroup>
          <FormGroup label="Model-server image digest" fieldId="benchmark-model-image"><TextInput id="benchmark-model-image" value={modelImage} onChange={(_e, v) => setModelImage(v)} placeholder="registry/image@sha256:…" /></FormGroup>
          <FormGroup label="Scheduler image digest" fieldId="benchmark-scheduler-image"><TextInput id="benchmark-scheduler-image" value={schedulerImage} onChange={(_e, v) => setSchedulerImage(v)} placeholder="registry/image@sha256:…" /></FormGroup>
          {props.engine?.mode === 'disagg' && <FormGroup label="P/D sidecar image digest" fieldId="benchmark-sidecar-image"><TextInput id="benchmark-sidecar-image" value={sidecarImage} onChange={(_e, v) => setSidecarImage(v)} placeholder="registry/image@sha256:…" /></FormGroup>}
          <FormGroup label="Cluster network" fieldId="benchmark-network">
            <FormSelect id="benchmark-network" value={network} onChange={(_e, v) => setNetwork(v as 'eth0' | 'dra')}>
              <FormSelectOption value="eth0" label="Ethernet" /><FormSelectOption value="dra" label="GPU/NIC DRA" />
            </FormSelect>
          </FormGroup>
          <FormGroup label="Evaluated EPP configuration YAML" fieldId="benchmark-router">
            <TextArea id="benchmark-router" value={router} onChange={(_e, v) => setRouter(v)} rows={8} />
          </FormGroup>
        </Form>
      </ModalBody>
      <ModalFooter>
        <Button variant="primary" onClick={exportJob} isLoading={exporting} isDisabled={exporting}>Download job</Button>
        <Button variant="link" onClick={() => setOpen(false)}>Cancel</Button>
      </ModalFooter>
    </Modal>
  </>;
}
