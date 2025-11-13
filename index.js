const yargs = require("yargs");
const { hideBin } = require("yargs/helpers");
const { loadJobs, enqueueJob } = require("./queue");
const { runWorker, loadDLQ } = require("./worker");
const fs = require("fs").promises;
const path = require("path");

yargs(hideBin(process.argv))
  .command(
    "enqueue <job>",
    "Add a new job to the queue",
    (yargs) => {
      yargs.positional("job", {
        describe: "Command to run for this job",
        type: "string",
      });
    },
    async (argv) => {
      try {
        const command = argv.job.trim();
        await enqueueJob(command);
      } catch (err) {
        console.log("Error adding job:", err.message);
      }
    }
  )
  .command(
    "worker <action>",
    "Start or manage worker",
    (yargs) => {
      yargs.option("count", {
        alias: "c",
        type: "number",
        default: 1,
        describe: "Number of worker processes to start",
      });
    },
    async (argv) => {
      if (argv.action === "start") {
        const count = argv.count || 1;
        console.log(`Starting ${count} worker(s)...`);
        for (let i = 0; i < count; i++) {
          runWorker();
        }
      } else {
        console.log("Stopping workers not implemented yet");
      }
    }
  )
  .command(
    "status",
    "Show summary of all jobs",
    {},
    async () => {
      const jobs = await loadJobs();
      const summary = jobs.reduce((acc, j) => {
        acc[j.state] = (acc[j.state] || 0) + 1;
        return acc;
      }, {});
      console.table(summary);
    }
  )
  .command(
    "config <action> [key] [value]",
    "Manage configuration settings",
    (yargs) => {
      yargs
        .positional("action", {
          describe: "Action to perform (show or set)",
          type: "string",
          choices: ["show", "set"],
        })
        .positional("key", {
          describe: "Configuration key (for set)",
          type: "string",
        })
        .positional("value", {
          describe: "Configuration value (for set)",
          type: "string",
        });
    },
    async (argv) => {
      const file = path.join(__dirname, "config.json");
      const data = await fs.readFile(file, "utf-8");
      config = JSON.parse(data);
      if (argv.action === "show") {
        console.table(config);
      } 
      else if (argv.action === "set") {
        if (!argv.key || argv.value === undefined) {
          console.log("Usage: node index.js config set <key> <value>");
          return;
        }
        const value = Number(argv.value);
        config[argv.key] = value;
        await fs.writeFile(file, JSON.stringify(config));
        console.log(`configuration updated: ${argv.key} = ${value}`);
      }
    }
  )
  .command(
    "list [state]",
    "List jobs by their state",
    (yargs) => {
      yargs.positional("state", {
        describe: "State to filter by (pending, completed, failed, etc.)",
        type: "string",
      });
    },
    async (argv) => {
      const jobs = await loadJobs();
      const filteredJobs = argv.state ? jobs.filter(j => j.state === argv.state) : jobs;
      if (filteredJobs.length === 0) {
        console.log("No jobs found");
      } 
      else {
        console.table(filteredJobs, ["id", "command", "state", "attempts"]);
      }
    }
  )
  .command(
    "dlq <action> [jobId]",
    "manage Dead Letter Queue",
    (yargs) => {
      yargs
        .positional("action", {
          describe: "action to perform (list or retry)",
          type: "string",
          choices: ["list", "retry"]
        })
        .positional("jobId", {
          describe: "Job ID to retry",
          type: "string"
        })
    },
    async (argv) => {
      if (argv.action === "list") {
        const dlq = await loadDLQ();
        if (dlq.length === 0) console.log("DLQ is empty");
        else console.table(dlq, ["id", "command", "state", "error"]);
      }
      else if (argv.action === "retry") {
        if (!argv.jobId) {
          console.log("unable to use node.js retry <jobId>");
          return;
        }
        const dlq = await loadDLQ();
        const idx = dlq.findIndex((job) => job.id === argv.jobId);
        if (idx === -1) {
          console.log("Job not found in DLQ");
          return;
        }
        const job = { ...dlq[idx] };
        job.state = "pending";
        job.attempts = 0;
        job.error = null;

        dlq.splice(idx, 1);
        await fs.writeFile("dlq.json", JSON.stringify(dlq));
        const jobs = await loadJobs();
        const existingIdx = jobs.findIndex((j) => j.id === job.id);
        if (existingIdx !== -1) {
          jobs[existingIdx] = job; 
        }
        else jobs.push(job);
        await fs.writeFile("jobs.json", JSON.stringify(jobs));

        console.log(`Job ${job.id} retried successfully.`);
      }
    }
  )
  .demandCommand(1)
  .help()
  .argv;
