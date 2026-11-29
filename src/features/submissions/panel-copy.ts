import { GOOGLE_FILE_LIMIT } from "@/features/submissions/google-pilot";
import { SIMULATED_ACCEPT, SIMULATED_MAX_BYTES, SIMULATED_LABEL, SIMULATED_RECEIPT_LABEL } from "@/features/simulated-lms/contract";

/** Provider wording for the submission panel. The panel's states and layout are shared; only these words differ. */
export type SubmissionCopy = {
  provider: string;
  title: string;
  fileHint: string;
  accept: string;
  maxBytes: number;
  tooLarge: string;
  submit: string;
  fileUploaded: string;
  account: string;
  reviewNote: string;
  steps: readonly [title: string, detail: string][];
  receiptTitle: string;
  receiptDetail: string;
  view: string;
  unsubmit: string;
  open: string;
  openShort: string;
  checkFallback: string;
  reconnectTitle: string;
  reconnectBody: string;
  reconnectPill: string;
  environment: string;
  verification: string;
};

export const GOOGLE_COPY: SubmissionCopy = {
  provider: "Google Classroom",
  title: "Official submission",
  fileHint: "One PDF or DOCX up to 2 MB",
  accept: ".pdf,.docx",
  maxBytes: GOOGLE_FILE_LIMIT,
  tooLarge: "Choose a file no larger than 2 MB.",
  submit: "Submit to Google Classroom",
  fileUploaded: "Uploaded to Drive",
  account: "Connected Google account",
  reviewNote: "Turning in makes this your official submission in Google Classroom. Ownership of the attached Drive file transfers to your teacher.",
  steps: [
    ["Uploading to your Google Drive", "a copy Classroom can see"],
    ["Attaching to the assignment", "your submission in Classroom"],
    ["Turning in", "official turn-in request"],
    ["Confirming with Classroom", "reading the status back"],
  ],
  receiptTitle: "Turned in",
  receiptDetail: "Confirmed by reading it back from Google Classroom",
  view: "View in Google Classroom",
  unsubmit: "Unsubmit in Classroom",
  open: "Open in Google Classroom",
  openShort: "Open Classroom",
  checkFallback: "Check Google Classroom before trying again.",
  reconnectTitle: "Reconnect Google Classroom",
  reconnectBody: "Connect the Google account for this assignment to check whether Kyu can submit it.",
  reconnectPill: "Reconnect Google",
  environment: "Connected coursework",
  verification: "Authoritative read-back",
};

export const SIMULATED_COPY: SubmissionCopy = {
  provider: SIMULATED_LABEL,
  title: "Simulated submission",
  fileHint: "One PDF, DOCX or PPTX up to 10 MB",
  accept: SIMULATED_ACCEPT,
  maxBytes: SIMULATED_MAX_BYTES,
  tooLarge: "Choose a file no larger than 10 MB.",
  submit: `Submit to ${SIMULATED_LABEL}`,
  fileUploaded: "Ready to upload",
  account: "Connected simulated student",
  reviewNote: "Turning in sends this file to the simulated LMS. It is a synthetic demo, not an official school submission.",
  steps: [
    ["Uploading the file", "sent once to the simulated LMS"],
    ["Attaching to the assignment", "your simulated submission"],
    ["Turning in", "simulated turn-in request"],
    ["Confirming with the simulated LMS", "reading the submission back"],
  ],
  receiptTitle: SIMULATED_RECEIPT_LABEL,
  receiptDetail: "Kyu re-read this submission from the simulated LMS. Not an official school record.",
  view: `View in ${SIMULATED_LABEL}`,
  unsubmit: "Unsubmit in the simulated LMS",
  open: `Open in ${SIMULATED_LABEL}`,
  openShort: "Open in Simulated Microsoft Teams",
  checkFallback: "Check the simulated LMS before trying again.",
  reconnectTitle: "Reconnect simulated LMS",
  reconnectBody: "Reconnect Simulated Microsoft Teams in Settings so Kyu can check and turn in this assignment.",
  reconnectPill: "Reconnect LMS",
  environment: "Synthetic demo provider",
  verification: "Simulation read-back",
};
