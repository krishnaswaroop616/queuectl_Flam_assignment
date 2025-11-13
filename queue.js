const fs = require("fs").promises;
const { v4: uuidv4 } = require("uuid");

const JOBS_FILE = "./jobs.json";

const loadJobs = async () => {
  try {
    const data = await fs.readFile(JOBS_FILE, "utf8");
    return JSON.parse(data);
  } catch (err) {
    if (err.code === "ENOENT") {
      await fs.writeFile(JOBS_FILE, "[]");
      return [];
    }
    console.error("Error reading jobs file:", err.message);
    return [];
  }
};


const saveJobs = async (jobs) => {
  await fs.writeFile(JOBS_FILE, JSON.stringify(jobs));
};

const enqueueJob = async (command) => {
  const jobs = await loadJobs();
  const newJob = {
    id: uuidv4(),
    command,
    state: "pending",
    attempts: 0,
    max_retries: 3,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  jobs.push(newJob);
  await saveJobs(jobs);
  console.log(`Enqueued job: ${newJob.id} (${command})`);
};

const updateJobState = async (id, updates) => {
  const jobs = await loadJobs();
  const idx = jobs.findIndex((j) => j.id === id);
  if (idx !== -1) {
    jobs[idx] = { ...jobs[idx], ...updates, updated_at: new Date().toISOString() };
    await saveJobs(jobs);
  }
};

const getNextPendingJob = async () => {
  const jobs = await loadJobs();
  return jobs.find((j) => j.state === "pending");
};

module.exports = { loadJobs, saveJobs, enqueueJob, updateJobState, getNextPendingJob };