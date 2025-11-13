const fs = require("fs").promises;
const { loadJobs, updateJobState } = require("./queue");

const DLQ_FILE = "dlq.json";
const CONFIG_FILE = "config.json";

async function readJSON(file) {
  try {
    const data = await fs.readFile(file, "utf8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function loadConfig() {
  try {
    const data = await fs.readFile(CONFIG_FILE, "utf8");
    return JSON.parse(data);
  } catch {
    return { failureRate: 0.3, baseDelay: 2 };
  }
}

async function loadDLQ() {
  return await readJSON(DLQ_FILE);
}

async function processJob(job) {
  const config = await loadConfig();
  const failureRate = config.failureRate || 0.3;
  const baseDelay = config.baseDelay || 2;

  console.log(`Processing job: ${job.command}`);

  const failed = Math.random() < failureRate;

  if (failed) {
    console.log(`Job failed (${job.attempts + 1}/${job.max_retries})`);
    job.attempts += 1;

    if (job.attempts >= job.max_retries) {
      console.log(`Moving job ${job.id} to DLQ`);
      job.state = "dead";
      job.error = "Simulated failure";

      const dlq = await readJSON(DLQ_FILE);
      dlq.push(job);
      await fs.writeFile(DLQ_FILE, JSON.stringify(dlq, null, 2));

      await updateJobState(job.id, { state: "dead", error: job.error });
    } else {
      job.state = "pending";
      await updateJobState(job.id, {
        state: "pending",
        attempts: job.attempts,
      });

      const delay = baseDelay ** job.attempts * 1000;
      console.log(
        `Retrying job ${job.id} after ${delay / 1000}s (exponential backoff)`
      );

      setTimeout(runWorker, delay);
      return;
    }
  } else {
    console.log(`Job ${job.id} completed successfully`);
    await updateJobState(job.id, { state: "completed" });
  }
}

let isRunning = false; 

async function runWorker() {
  if (isRunning) return;
  isRunning = true;

  const jobs = await loadJobs();
  const pendingJob = jobs.find((j) => j.state === "pending");

  if (pendingJob) {
    pendingJob.state = "running";
    await updateJobState(pendingJob.id, { state: "running" });
    await processJob(pendingJob);
  } else {
    console.log("No pending jobs");
  }

  isRunning = false;
  setTimeout(runWorker, 3000);
}

module.exports = { runWorker, loadDLQ };
