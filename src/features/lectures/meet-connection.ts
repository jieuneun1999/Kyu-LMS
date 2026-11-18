export type MeetConnectionState =
  | "not_connected"
  | "checking"
  | "connected"
  | "permissions_required"
  | "reconnect_required"
  | "transcripts_unavailable";

export interface MeetStateMeta {
  id: MeetConnectionState;
  chipLabel: string;
  optionLabel: string;
  busy: boolean;
  showAccount: boolean;
  canConnect: boolean;
  canGrantTranscripts: boolean;
  canReconnect: boolean;
  canDisconnect: boolean;
}

export const MEET_STATE_META: Record<MeetConnectionState, MeetStateMeta> = {
  not_connected: {
    id: "not_connected",
    chipLabel: "Not connected",
    optionLabel: "Not connected",
    busy: false,
    showAccount: false,
    canConnect: true,
    canGrantTranscripts: false,
    canReconnect: false,
    canDisconnect: false,
  },
  checking: {
    id: "checking",
    chipLabel: "Checking connection",
    optionLabel: "Checking connection",
    busy: true,
    showAccount: false,
    canConnect: true,
    canGrantTranscripts: false,
    canReconnect: false,
    canDisconnect: false,
  },
  connected: {
    id: "connected",
    chipLabel: "Connected",
    optionLabel: "Connected",
    busy: false,
    showAccount: true,
    canConnect: false,
    canGrantTranscripts: false,
    canReconnect: false,
    canDisconnect: true,
  },
  permissions_required: {
    id: "permissions_required",
    chipLabel: "Additional permission required",
    optionLabel: "Additional permissions required",
    busy: false,
    showAccount: true,
    canConnect: false,
    canGrantTranscripts: true,
    canReconnect: false,
    canDisconnect: true,
  },
  reconnect_required: {
    id: "reconnect_required",
    chipLabel: "Reconnect required",
    optionLabel: "Reconnect required",
    busy: false,
    showAccount: true,
    canConnect: false,
    canGrantTranscripts: false,
    canReconnect: true,
    canDisconnect: true,
  },
  transcripts_unavailable: {
    id: "transcripts_unavailable",
    chipLabel: "Connected — transcripts unavailable",
    optionLabel: "Transcript access unavailable",
    busy: false,
    showAccount: true,
    canConnect: false,
    canGrantTranscripts: false,
    canReconnect: false,
    canDisconnect: true,
  },
};

export type MeetPreviewChoice = MeetConnectionState | "confirm";

export const MEET_PREVIEW_OPTIONS: Array<{ id: MeetPreviewChoice; label: string }> = [
  { id: "not_connected", label: "Not connected" },
  { id: "connected", label: "Connected" },
  { id: "permissions_required", label: "Additional permissions required" },
  { id: "reconnect_required", label: "Reconnect required" },
  { id: "transcripts_unavailable", label: "Transcript access unavailable" },
  { id: "checking", label: "Checking connection" },
  { id: "confirm", label: "Disconnect confirmation" },
];
