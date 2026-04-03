export type ChatRole = "system" | "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type JobResult = {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  url: string;
  salary?: string;
  locked: boolean;
  snippet?: string;
  source?: string;
  updated?: string;
  match?: string;
  why?: string;
  strengths?: string[];
  risks?: string[];
  recommendation?: string;
};

export type ClientProfile = {
  name?: string;
  age?: number;
  location?: string;
  desiredJob?: string;
  experienceLevel?: string;
  skills?: string[];
  language?: "de" | "en";
};

// --- Profile state machine ---

export type ProfileField =
  | "background"
  | "likes"
  | "dislikes"
  | "workStyle"
  | "constraints"
  | "goal";

export const ALL_PROFILE_FIELDS: ProfileField[] = [
  "background",
  "likes",
  "dislikes",
  "workStyle",
  "constraints",
  "goal",
];

export type ProfileData = {
  background: string[] | null;
  likes: string[] | null;
  dislikes: string[] | null;
  workStyle: string[] | null;
  constraints: string[] | null;
  goal: string[] | null;
};

export function emptyProfile(): ProfileData {
  return {
    background: null,
    likes: null,
    dislikes: null,
    workStyle: null,
    constraints: null,
    goal: null,
  };
}

// --- Message intent ---

export type MessageIntent =
  | "smalltalk"
  | "vague"
  | "interest_positive"
  | "interest_negative"
  | "constraint"
  | "goal"
  | "job_request"
  | "application_request"
  | "confirmation"
  | "decline"
  | "answer";

// --- Chat modes ---

export type ChatMode =
  | "smalltalk"
  | "discovery"
  | "analysis"
  | "offer_early"
  | "early_match"
  | "matching";

// Enrichment data — not required for job gate, but deepens understanding
export type ProfileEnrichment = {
  energySources: string[];    // what gives energy (derived from likes + signals)
  stressTriggers: string[];   // what drains energy (derived from dislikes + signals)
  decisionType: string | null; // "structured" | "intuitive" | "analytical" | null
  contradictions: string[];   // detected mismatches between claims and behavior
  shouldRealityCheck: boolean; // should Nina challenge an assumption?
  realityCheckTopic: string | null; // what to challenge
  shouldMicroTest: boolean;   // should Nina insert a light behavioral probe?
  microTestType: string | null; // "creativity" | "stress" | "decision" | "priority"
};

export type ChatDecision = {
  mode: ChatMode;
  language: "de" | "en";
  profile: ProfileData;
  enrichment: ProfileEnrichment;
  missingFields: ProfileField[];
  nextField: ProfileField | null;
  intent: MessageIntent;
  isLowEffort: boolean;
  shouldSearchJobs: boolean;
  shouldShowSummary: boolean;
  matchConfidence: "none" | "early" | "full";
  conversationDepth: number;
  strengths: string[];
  directions: string[];
  signals: string[];
  latestMessage: string;
  nextQuestion?: string;
};
