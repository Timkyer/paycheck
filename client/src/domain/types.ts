// ============================================================
// Shared Nina domain types (client copy)
// ------------------------------------------------------------
// MUST stay in sync with server/src/domain/types.ts.
// Both files describe the exact same shapes — they are the
// single contract between frontend and backend.
// If you add/change a field here, change it in the server copy.
// ============================================================

// ------------------------------------------------------------
// Primitives
// ------------------------------------------------------------

export type ISODateString = string;
export type UUID = string;
export type Language = "de" | "en";

// ------------------------------------------------------------
// User + Profile
// ------------------------------------------------------------

export type UserProfile = {
  name?: string;
  age?: number;
  location?: string;
  email?: string;
  language?: Language;

  // Career identity
  background?: string[];
  likes?: string[];
  dislikes?: string[];
  workStyle?: string[];
  constraints?: string[];
  goal?: string[];

  // Enrichment (derived by Nina from conversations)
  energySources?: string[];
  stressTriggers?: string[];
  contradictions?: string[];
  decisionType?: string;

  // Meta
  experienceLevel?: "student" | "entry" | "junior" | "mid" | "senior" | "lead";
  skills?: string[];
  isPremium?: boolean;
};

export type User = {
  id: UUID;
  email: string;
  firstName?: string;
  lastName?: string;
  profile: UserProfile;
  createdAt?: ISODateString;
  updatedAt?: ISODateString;
};

// ------------------------------------------------------------
// Job
// ------------------------------------------------------------

export type JobType = "full-time" | "part-time" | "contract" | "internship" | "unknown";

export type Job = {
  id: string;
  externalJobId?: string;
  title: string;
  company: string;
  location: string;
  type?: JobType | string;
  url?: string;
  salary?: string;
  snippet?: string;
  description?: string;
  requirements?: string[];
  source?: string;
  updated?: ISODateString;
  locked?: boolean;

  match?: string;
  why?: string;
  strengths?: string[];
  risks?: string[];
  recommendation?: string;
};

// ------------------------------------------------------------
// Job analysis (structured output from analysis pipeline)
// ------------------------------------------------------------

export type JobVerdict = "go" | "stretch" | "skip";

export type JobAnalysis = {
  jobId: string;
  fitScore: number;
  realityScore: number;
  combinedScore: number;

  verdict: JobVerdict;
  fitSummary: string;

  strengthsToHighlight: string[];
  missingSignals: string[];
  riskFactors: string[];
  positioningAdvice: string;
  recommendedNextStep: string;

  reasoning?: string;
  generatedAt: ISODateString;
};

export type JobRecommendation = {
  job: Job;
  analysis: JobAnalysis;
};

export type JobRecommendationsResponse = {
  recommendations: JobRecommendation[];
  totalCandidates: number;
  query?: string;
  location?: string;
};

// ------------------------------------------------------------
// Conversation + Messages
// ------------------------------------------------------------

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessage = {
  id?: UUID;
  role: ChatRole;
  content: string;
  createdAt?: ISODateString;
};

export type ConversationSurface =
  | "hub"
  | "chat"
  | "detail"
  | "application"
  | "compose"
  | "voice";

export type ConversationMode = "text" | "voice";

export type Conversation = {
  id: UUID;
  userId: UUID;
  surface: ConversationSurface;
  mode: ConversationMode;
  activeJobId?: string;
  applicationId?: UUID;
  title?: string;
  messages: ChatMessage[];
  createdAt?: ISODateString;
  updatedAt?: ISODateString;
};

// ------------------------------------------------------------
// Application lifecycle
// ------------------------------------------------------------

export type ApplicationStatus =
  | "draft"
  | "reviewing"
  | "ready_to_send"
  | "sending"
  | "sent"
  | "failed"
  | "archived";

export type Application = {
  id: UUID;
  userId: UUID;
  jobId?: string;
  job?: Job;
  status: ApplicationStatus;
  selectedStrategy?: string;
  notes?: string;
  documentIds?: UUID[];
  emailDraftId?: UUID;
  createdAt?: ISODateString;
  updatedAt?: ISODateString;
};

// ------------------------------------------------------------
// Generated documents
// ------------------------------------------------------------

export type DocumentType =
  | "cv"
  | "cover_letter"
  | "interview_prep"
  | "strategy"
  | "summary"
  | "follow_up"
  | "questions";

export type GeneratedDocument = {
  id: UUID;
  applicationId?: UUID;
  userId: UUID;
  jobId?: string;
  type: DocumentType;
  content: string;
  version: number;
  pdfRef?: string;
  createdAt?: ISODateString;
  updatedAt?: ISODateString;
};

// ------------------------------------------------------------
// Email lifecycle
// ------------------------------------------------------------

export type EmailStatus =
  | "draft_prepared"
  | "ready_to_send"
  | "sending"
  | "sent"
  | "failed";

export type EmailAttachmentRef = {
  documentId?: UUID;
  filename: string;
  mimeType: string;
  pdfRef?: string;
};

export type EmailDraft = {
  id: UUID;
  applicationId?: UUID;
  userId: UUID;
  to: string;
  from?: string;
  subject: string;
  body: string;
  attachments?: EmailAttachmentRef[];
  status: EmailStatus;
  readiness: {
    hasRecipient: boolean;
    hasSubject: boolean;
    hasBody: boolean;
    hasAttachments: boolean;
  };
  errorMessage?: string;
  sentAt?: ISODateString;
  createdAt?: ISODateString;
  updatedAt?: ISODateString;
};

// ------------------------------------------------------------
// Nina orchestration contract
// ------------------------------------------------------------

export type NinaIntent =
  | "answer_question"
  | "explain_job_fit"
  | "explain_job_risks"
  | "recommend_next_step"
  | "generate_cv"
  | "generate_cover_letter"
  | "generate_interview_prep"
  | "generate_strategy"
  | "update_existing_document"
  | "prepare_application_email"
  | "recommend_top_jobs"
  | "smalltalk"
  | "ask_clarifying_question";

export type NinaAction =
  | { type: "reply"; text: string }
  | { type: "document_updated"; documentType: DocumentType; content: string }
  | { type: "document_generated"; documentType: DocumentType; content: string }
  | { type: "email_prepared"; draft: EmailDraft }
  | { type: "application_created"; applicationId: UUID }
  | { type: "analysis_attached"; analysis: JobAnalysis }
  | { type: "clarification_requested"; question: string };

export type NinaRespondRequest = {
  surface: ConversationSurface;
  mode: ConversationMode;
  userId?: UUID;
  activeJobId?: string;
  applicationId?: UUID;
  currentDocument?: { type: DocumentType; content: string };
  message: string;
  history?: ChatMessage[];
  profile?: UserProfile;
  isPremium?: boolean;
};

export type NinaRespondResponse = {
  success: boolean;
  intent: NinaIntent;
  reply: string;
  actions: NinaAction[];
  error?: string;
};

// ------------------------------------------------------------
// Nina memory / analysis cache
// ------------------------------------------------------------

export type NinaMemory = {
  id: UUID;
  userId: UUID;
  activeJobId?: string;
  extractedFacts?: Record<string, string | string[]>;
  lastRecommendations?: JobRecommendation[];
  fitAnalysis?: JobAnalysis;
  applicationSnapshot?: {
    applicationId?: UUID;
    status?: ApplicationStatus;
    documents?: Array<{ type: DocumentType; version: number }>;
  };
  updatedAt?: ISODateString;
};
