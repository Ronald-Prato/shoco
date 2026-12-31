/** Credits pay for the voice notes. Nobody buys them: every account starts with some. */
import { MAX_NOTE_SECONDS } from "./receipt/note";

export const WELCOME_CREDITS = 100;
export const SECONDS_PER_CREDIT = 30;
/** From here on, the app offers to ask for more. */
export const FEW_CREDITS = 10;
/** The recording is measured in whole seconds, rounded up. That one is not charged. */
const GRACE_SECONDS = 1;

/** What a note of this length costs: one credit for every 30 seconds that it starts. */
export const creditsFor = (seconds: number): number =>
  Math.max(1, Math.ceil((seconds - GRACE_SECONDS) / SECONDS_PER_CREDIT));

/** How long a note can be with these credits. */
export const secondsFor = (credits: number): number =>
  Math.min(MAX_NOTE_SECONDS, credits * SECONDS_PER_CREDIT);
