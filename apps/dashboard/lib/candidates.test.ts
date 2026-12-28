import { describe, expect, it } from "vitest";

import type { KnowledgeCandidate } from "./api";
import { approvalBlocker, personalDataLabel } from "./candidates";

function candidate(overrides: Partial<KnowledgeCandidate> = {}): KnowledgeCandidate {
  return {
    id: "c1",
    ticket_id: "t1",
    conversation_id: "conv-1",
    question: "How do I reset my password?",
    answer: "Open Settings and click Reset password.",
    status: "pending",
    contains_personal_data: false,
    personal_data_types: [],
    review_note: null,
    knowledge_source_id: null,
    created_at: "2026-12-08T10:00:00Z",
    origin: "handoff",
    query_type: null,
    answered_by: null,
    reviewed_by: null,
    reviewed_at: null,
    ...overrides,
  };
}

describe("approvalBlocker (same checks as the backend's approve)", () => {
  it("allows a clean answer with a question", () => {
    expect(approvalBlocker(candidate())).toBeNull();
  });

  it("needs a question first", () => {
    expect(approvalBlocker(candidate({ question: "  " }))).toBe("Write the question first.");
  });

  it("refuses personal data", () => {
    expect(
      approvalBlocker(
        candidate({ contains_personal_data: true, personal_data_types: ["PHONE_NUMBER"] }),
      ),
    ).toBe("Remove the personal data first.");
  });
});

describe("personalDataLabel", () => {
  it("names the privacy layer's types in plain words", () => {
    expect(personalDataLabel("PHONE_NUMBER")).toBe("a phone number");
    expect(personalDataLabel("IN_AADHAAR")).toBe("an Aadhaar number");
  });

  it("shows an unknown type as it is", () => {
    expect(personalDataLabel("NEW_TYPE")).toBe("NEW_TYPE");
  });
});
