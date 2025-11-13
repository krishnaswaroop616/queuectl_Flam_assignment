SETUP INSTRUCTIONS

Requirements
-> Node.js
-> npm

Steps:
1. Clone the repository -
git clone https://github.com/krishnaswaroop616/queuectl_Flam_assignment.git

2. Install the dependencies - 
npm install

3. Run the CLI -
node index.js


USAGE EXAMPLES

1. Add a new job
node index.js enqueue "echo hello world"

2. List all jobs
node index.js status

3. List jobs according to their status
node index.js list [state]  # ex: completed, pending, dead

3. Start the worker
node index.js worker start

4. View Dead Letter Queue (DLQ)
node index.js dlq list

5. Retry a failed DLQ job
node index.js dlq retry <jobId>

6. Show the current configuration
node index.js config show

7. Update the configuration
node index.js config set <property> <value>


ARCHITECTURE OVERVIEW

1. Job Lifecycle

-Each job begins in the pending state when enqueued using enqueue command.
-The worker process for pending jobs and picks one at a time.
-Once picked, the job is marked as running and processed.
-If the job completes successfully, it is updated to completed.
-If the job fails, it is retried with exponential backoff delay.
-After exceeding the maximum retry attempts, the job is moved to the Dead Letter Queue (DLQ) and marked as dead.

Job States:
pending → running → completed
or
pending → running → failed → retried → dead(DLQ)

2. Data Persistence
-All job data is stored in jobs.json.
-Failed jobs that reach their retry limit are moved to dlq.json.
-Configuration details like failureRate and baseDelay are stored in config.json.
-The project uses JSON files for storing the data instead of a database.

3. Worker Logic
-The worker runs continuously and checks for jobs in the pending state.
-It executes each job command and randomly simulates success or failure based on the configured failureRate.
-When a job fails:
    If retries remain, it is re-queued with an exponential delay (baseDelay^attempts sec).
    If the retry limit is reached, the job is moved to the DLQ.
The worker can be started with multiple instances using node index.js worker start --count=<num> 

4. Configuration Management
-Config values can be viewed or updated using:
    node index.js config show - displays current settings.
    node index.js config set <key> <value> - updates a specific configuration.
This affects job retry timings and failure dynamically without changing the code.

5. Dead Letter Queue (DLQ)
-The DLQ stores all jobs that have failed after the maximum number of retries.
-Users can list DLQ jobs or retry them manually using:
    node index.js dlq list
    node index.js dlq retry <jobId>
-Retried jobs are moved back into the main queue for reprocessing.


ASSUMPTIONS
-The app runs locally using Node.js.
-Jobs are simple simulated tasks, not real heavy commands.
-Data persistence is handled using JSON files.
-Configuration values like failureRate and baseDelay are global and numeric.


TRADE-OFFS
-JSON files are used instead of a database for simplicity.
-Jobs in DLQ must be retried explicitly with CLI to keep behavior transparent.


TESTING INSTRUCTIONS
1. Enqueue jobs
node index.js enqueue "echo hello world"
node index.js enqueue "test job"

2. Check jobs status
node index.js status

3. Start the worker
node index.js worker start

4. View DLQ (Dead Letter Queue)
node index.js dlq list

5. Retry a failed job
node index.js dlq retry <jobId>

6. Adjust config to test retries/failures
node index.js config set failureRate 0.9
node index.js config show
