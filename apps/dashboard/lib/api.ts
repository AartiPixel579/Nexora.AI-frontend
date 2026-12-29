/** The backend client for logged-in pages: every call carries the access token (F02). */
import { CORE_PROXY_PREFIX, createCoreClient, type CoreSchemas } from "@nexora/api";

import { authFetch } from "./session";

// In the browser: this app's own address + /api/core (Next.js forwards it to core-service)
const baseUrl =
  typeof window === "undefined"
    ? CORE_PROXY_PREFIX
    : `${window.location.origin}${CORE_PROXY_PREFIX}`;

export const api = createCoreClient(baseUrl, authFetch);

export type Me = CoreSchemas["Me"];
export type Role = CoreSchemas["Role"];
/** An unfinished feature switched off on core (decision 0031) */
export type HiddenFeature = CoreSchemas["HiddenFeature"];
export type User = CoreSchemas["User"];
export type SourcePreview = CoreSchemas["SourcePreview"];
export type TenantSettings = CoreSchemas["TenantSettings"];
/** The five languages the chatbot speaks (decision 0030) */
export type Language = CoreSchemas["Language"];
export type UpdateTenantSettings = CoreSchemas["UpdateTenantSettingsRequest"];
export type ApiKey = CoreSchemas["ApiKey"];
export type ApiKeyType = CoreSchemas["ApiKeyType"];
export type ApiKeyWithSecret = CoreSchemas["ApiKeyWithSecret"];
export type KnowledgeSource = CoreSchemas["KnowledgeSource"];
export type KnowledgeSourceStatus = CoreSchemas["KnowledgeSourceStatus"];
export type KnowledgeSourceType = CoreSchemas["KnowledgeSourceType"];
export type SourceVersion = CoreSchemas["SourceVersion"];
export type Actor = CoreSchemas["Actor"];
export type SourceRequest = CoreSchemas["SourceRequest"];
export type KnowledgeCandidate = CoreSchemas["KnowledgeCandidate"];
export type CandidateStatus = CoreSchemas["CandidateStatus"];
export type AnalyticsSummary = CoreSchemas["AnalyticsSummary"];
export type UnansweredQuestion = CoreSchemas["UnansweredQuestion"];
export type Usage = CoreSchemas["Usage"];
/** Query types and their specialists (decision 0035) */
export type QueryType = CoreSchemas["QueryType"];
export type Specialist = CoreSchemas["Specialist"];
/** Handed-over chats (tickets, backend 0012 / 0035) */
export type CoreTicket = CoreSchemas["Ticket"];
export type TicketStatus = CoreSchemas["TicketStatus"];
export type TicketReason = CoreSchemas["TicketReason"];
export type UsageMetric = CoreSchemas["UsageMetric"];
/** Roles and permissions decided by the owner (decision 0033) */
export type CompanyRole = CoreSchemas["CompanyRole"];
export type PermissionInfo = CoreSchemas["Permission"];
/** Analytics per day (decision 0038) */
export type DayCount = CoreSchemas["DayCount"];
/** Who can be a specialist (decision 0033 update) */
export type SpecialistChoice = CoreSchemas["SpecialistChoice"];

/** Items per page in the dashboard's lists (the backend allows up to 100). */
export const PAGE_SIZE = 20;
