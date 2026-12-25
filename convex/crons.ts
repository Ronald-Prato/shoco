import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.interval("archive missing PDFs", { hours: 6 }, internal.pdf.retryMissing);
export default crons;
