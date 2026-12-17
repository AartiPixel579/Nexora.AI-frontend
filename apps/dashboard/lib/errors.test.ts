import { describe, expect, it } from "vitest";

import { ApiError, errorMessage, flattenDetails, toApiError } from "./errors";

describe("backend errors", () => {
  it("turns validation details into one message per field, nested ones with dots", () => {
    expect(
      flattenDetails({
        email: ["Enter a valid email address.", "second"],
        colors: { primary: ["Not a colour."] },
      }),
    ).toEqual({ email: "Enter a valid email address.", "colors.primary": "Not a colour." });
  });

  it("reads a list with one entry per item (forms template fields), by position", () => {
    expect(
      flattenDetails({
        fields: [
          { key: ["Used by another field."] },
          {},
          { key: ["Used by another field."] },
          { rules: { min: ["Must not be greater than max."] } },
        ],
        fields_errors: ["Field keys must be unique."],
      }),
    ).toEqual({
      "fields.0.key": "Used by another field.",
      "fields.2.key": "Used by another field.",
      "fields.3.rules.min": "Must not be greater than max.",
      fields_errors: "Field keys must be unique.",
    });
  });

  it("reads the platform-common error format", () => {
    const error = toApiError(400, {
      error: {
        code: "validation_error",
        message: "Invalid input.",
        details: { password: ["Too short."] },
        request_id: "r1",
      },
    });
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe("validation_error");
    expect(error.fields).toEqual({ password: "Too short." });
  });

  it("copes with an answer that is not in that format", () => {
    expect(toApiError(502, "<html>Bad gateway</html>").message).toMatch(/something went wrong/i);
  });

  it("explains a conflict (409) in plain words", () => {
    expect(errorMessage(new ApiError(409, "conflict", "Version mismatch."))).toMatch(
      /someone else changed/i,
    );
    expect(errorMessage(new TypeError("Failed to fetch"))).toMatch(/could not reach the server/i);
  });
});
