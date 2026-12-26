export type OpportunityType = 'GRANT' | 'RFP' | 'TENDER';

export type OpportunityState =
  | 'NEW'
  | 'ANALYZING'
  | 'DRAFTING'
  | 'IN_REVIEW'
  | 'READY'
  | 'SUBMITTED'
  | 'WON'
  | 'LOST'
  | 'WITHDRAWN';

export type SectionState = 'DRAFT' | 'IN_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED';

export type Role = 'PROPOSAL_LEAD' | 'WRITER' | 'REVIEWER' | 'VIEWER';

export type FitVerdictType = 'ELIGIBLE' | 'PARTIALLY_ELIGIBLE' | 'NOT_ELIGIBLE' | 'NOT_EVALUATED';

export type Currency = 'USD' | 'EUR' | 'BDT';

export type RequirementCategory =
  | 'ELIGIBILITY'
  | 'DOCUMENT'
  | 'FORMATTING'
  | 'BUDGET'
  | 'EVALUATION'
  | 'DEADLINE';

export type ParagraphSourceType = 'PROFILE' | 'ANSWER_LIBRARY' | 'RULE_BASED_DRAFT' | 'HUMAN_EDITED';

export interface ChecklistItem {
  id: string;
  category: RequirementCategory;
  title: string;
  mandatory: boolean;
  done: boolean;
  sourceQuote: string;
  needsHumanReview: boolean;
  fromGap?: boolean;
  assigneeId?: string;
}

export interface EvaluationCriterion {
  id: string;
  name: string;
  weight: number;
  sourceQuote: string;
}

export interface FitReason {
  id: string;
  criterion: string;
  status: 'MATCH' | 'GAP' | 'MISSING_PROFILE' | 'REVIEW';
  detail: string;
  sourceQuote: string;
  profileField?: string;
}

export interface FitVerdict {
  verdict: FitVerdictType;
  score: number;
  summary: string;
  reasons: FitReason[];
  gaps: string[];
  evaluatedAt: string;
  modeLabel: string;
}

export interface ProposalParagraph {
  id: string;
  text: string;
  sourceType: ParagraphSourceType;
  sourceLabel: string;
  libraryAnswerId?: string;
  libraryAnswerTitle?: string;
  librarySnapshotVersion?: number;
}

export interface SectionComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  text: string;
  createdAt: string;
  actionTag?: 'COMMENT' | 'APPROVAL' | 'CHANGES_REQUESTED';
}

export interface ProposalSection {
  id: string;
  order: number;
  title: string;
  mandatory: boolean;
  wordLimit: number;
  state: SectionState;
  assigneeId: string | null;
  paragraphs: ProposalParagraph[];
  comments: SectionComment[];
  updatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
}

export interface SubmissionRecord {
  submittedDate: string;
  referenceNumber: string;
  recordedBy: string;
  notes: string;
  recordedAt: string;
}

export interface OpportunityTimelineEvent {
  id: string;
  type: 'CREATED' | 'EXTRACTED' | 'FIT_CHECKED' | 'DRAFT_GENERATED' | 'STATE_CHANGE' | 'SECTION_UPDATE' | 'SUBMITTED' | 'OUTCOME' | 'ERROR';
  message: string;
  actor: string;
  timestamp: string;
}

export interface Opportunity {
  id: string;
  title: string;
  funder: string;
  type: OpportunityType;
  state: OpportunityState;
  currency: Currency;
  budgetMin: number;
  budgetMax: number;
  deadline: string; // ISO date string YYYY-MM-DD
  internalReviewDeadline: string; // ISO date string YYYY-MM-DD
  expectedResultDate?: string; // ISO date string YYYY-MM-DD
  eligibilitySummary: string;
  documentText: string;
  simulated: boolean;
  extractedAt?: string;
  extractionModeLabel?: string;
  checklist: ChecklistItem[];
  evaluationCriteria: EvaluationCriterion[];
  requiredDocuments: string[];
  sectionOutline: { title: string; wordLimit: number; mandatory: boolean }[];
  fit: FitVerdict;
  sections: ProposalSection[];
  submission?: SubmissionRecord;
  noticeReceivedAt: string;
  readyReachedAt?: string;
  timeline: OpportunityTimelineEvent[];
}

export interface AnswerLibraryItem {
  id: string;
  title: string;
  category: string;
  tags: string[];
  content: string;
  approvedBy: string;
  version: number;
  updatedAt: string;
}

export interface PastProject {
  id: string;
  name: string;
  funder: string;
  year: number;
  valueUsd: number;
  sector: string;
  summary: string;
}

export interface OrgProfile {
  name: string;
  localName: string;
  legalType: string;
  registrationNumbers: string[];
  headquarters: string;
  operatingCountries: string[];
  yearsOperating: number;
  teamSize: number;
  annualBudgetUsd: number;
  auditedYears: number;
  sectors: string[];
  certifications: string[];
  policies: string[];
  missionStatement: string;
  primaryContactName: string;
  primaryContactEmail: string;
  taxId: string;
  dunsOrUei: string;
  pastProjects: PastProject[];
}

export interface Teammate {
  id: string;
  name: string;
  role: Role;
  title: string;
  location: string;
  initials: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  role: Role;
  action: string;
  entityType: 'OPPORTUNITY' | 'SECTION' | 'CHECKLIST' | 'LIBRARY' | 'PROFILE' | 'GOVERNANCE' | 'SYSTEM';
  entityId?: string;
  entityTitle?: string;
  status: 'OK' | 'REJECTED' | 'INFO';
  details: string;
}

export interface ReadinessBreakdown {
  checklistScore: number;
  checklistMax: number;
  documentsScore: number;
  documentsMax: number;
  placeholdersScore: number;
  placeholdersMax: number;
  approvalsScore: number;
  approvalsMax: number;
  deadlineScore: number;
  deadlineMax: number;
}

export interface ReadinessReport {
  score: number;
  breakdown: ReadinessBreakdown;
  blockers: string[];
  canMoveToReady: boolean;
  mandatoryChecklistTotal: number;
  mandatoryChecklistDone: number;
  mandatorySectionsTotal: number;
  mandatorySectionsApproved: number;
  unfilledPlaceholdersCount: number;
  daysToDeadline: number;
}

export interface GatewayRunLog {
  id: string;
  timestamp: string;
  task: 'EXTRACT_REQUIREMENTS' | 'EVALUATE_FIT' | 'GENERATE_DRAFT';
  mode: 'RULE_BASED_FALLBACK';
  actorRole: Role;
  opportunityId: string;
  inputChars: number;
  outputSummary: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface GrantPilotState {
  version: number;
  activeRole: Role;
  profile: OrgProfile;
  teammates: Teammate[];
  opportunities: Opportunity[];
  library: AnswerLibraryItem[];
  auditTrail: AuditEvent[];
  gatewayLogs: GatewayRunLog[];
}
