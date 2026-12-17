# Benchmark a configuration in ServeIt

The Predict performance and Recommend sizing pages can export the displayed
engine configuration as a benchmark-job JSON file. A Pareto recommendation uses
the selected candidate. The export carries each engine field and its source,
the workload, simulator and hardware provenance, and the router configuration
when its exact bytes are available.

1. In ServeIt, connect a cluster and create an instance with assigned GPU nodes
   and enough GPUs. Prepare the model weights on its `serveit-cache` volume.
2. In ConfigIQ, run a prediction or recommendation and select the configuration.
   Choose **Export benchmark job**. Enter the workload stop condition, the
   digest-pinned model-server and scheduler images, and the target network. A
   P/D job also needs a digest-pinned sidecar image.
3. The dialog fills the EPP YAML when it was captured with the simulation. If it
   is absent, provide the exact evaluated router YAML. Its SHA-256 must match
   the reported router digest. An export without router content can still be
   inspected, but ServeIt will block its execution.
4. Open the ServeIt instance, select **Benchmark job**, and load the JSON file.
   Review validation warnings and blockers, then prepare and start the job.
   Refresh its status and download the measurement bundle when complete. The
   bundle can be imported in ConfigIQ's comparison view.

The job keeps unknown and backend-default fields as reported; it does not
invent simulator values. ServeIt checks whether the topology, workload and
runtime are executable and reports unsupported settings. Its compatibility
check does not reserve GPUs or verify the model revision. Its current execution
subset includes one aggregate replica or one prefill and one decode replica,
synthetic concurrent load, and the documented GPU/NIC DRA or Ethernet modes.
See the ServeIt [benchmark job contract](https://github.com/openshift-psap/serveit-studio/blob/main/docs/benchmark-job-contract.md)
for the complete contract and current prerequisites.
