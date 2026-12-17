import { describe, expect, it } from "vitest";

import {
  RULES_BY_TYPE,
  keyFromLabel,
  newDraftField,
  toDraftField,
  toFormField,
  type DraftField,
  type FormField,
} from "./forms";

const draft = (changes: Partial<DraftField>): DraftField => ({
  ...newDraftField(),
  key: "f",
  label: "F",
  ...changes,
});

describe("keyFromLabel (the contract's key pattern ^[a-z][a-z0-9_]*$)", () => {
  it.each([
    ["PAN number", "pan_number"],
    ["Date of birth", "date_of_birth"],
    ["  Mobile No. (India) ", "mobile_no_india"],
    ["2nd address line", "nd_address_line"],
    ["Café name", "cafe_name"],
    ["", ""],
  ])("%j -> %j", (label, key) => {
    expect(keyFromLabel(label)).toBe(key);
  });
});

describe("toFormField (what the API gets)", () => {
  it("sends only the rules the type allows, numbers as numbers", () => {
    const field = toFormField(
      draft({
        type: "number",
        rules: { min: "18", max: "99", min_length: "3", pattern: "^x$" },
      }),
    );
    expect(field.rules).toEqual({ min: 18, max: 99 });
  });

  it("sends text rules for text-like types, and dates as dates", () => {
    expect(
      toFormField(draft({ type: "pincode", rules: { min_length: "6", max_length: "6" } })).rules,
    ).toEqual({ min_length: 6, max_length: 6 });
    expect(
      toFormField(draft({ type: "date", rules: { min_date: "2000-01-01", max: "5" } })).rules,
    ).toEqual({ min_date: "2000-01-01" });
  });

  it("leaves out rules that are empty, and the whole rules object when none is left", () => {
    const field = toFormField(draft({ type: "text", rules: { min_length: " ", pattern: "" } }));
    expect(field).not.toHaveProperty("rules");
  });

  it("sends choices only for type choice, one per line, without empty lines", () => {
    expect(toFormField(draft({ type: "choice", choices: "Yes\n\n No \n" })).choices).toEqual([
      "Yes",
      "No",
    ]);
    expect(toFormField(draft({ type: "text", choices: "Yes\nNo" })).choices).toBeNull();
  });

  it("always marks aadhaar and pan as sensitive, and keeps the admin's choice otherwise", () => {
    expect(toFormField(draft({ type: "aadhaar", sensitive: false })).sensitive).toBe(true);
    expect(toFormField(draft({ type: "pan", sensitive: false })).sensitive).toBe(true);
    expect(toFormField(draft({ type: "phone", sensitive: true })).sensitive).toBe(true);
    expect(toFormField(draft({ type: "text", sensitive: false })).sensitive).toBe(false);
  });

  it("trims texts and sends empty prompt and help as null", () => {
    expect(
      toFormField(draft({ key: " pan ", label: " PAN ", prompt: "  ", help: " Ten characters " })),
    ).toMatchObject({ key: "pan", label: "PAN", prompt: null, help: "Ten characters" });
  });

  it("keeps a number rule the browser cannot read as it is (the server explains)", () => {
    expect(toFormField(draft({ type: "number", rules: { min: "abc" } })).rules).toEqual({
      min: "abc",
    });
  });

  it("gives back the same field after a round trip through the editor", () => {
    const field: FormField = {
      key: "age",
      label: "Age",
      type: "number",
      required: true,
      sensitive: false,
      prompt: "How old are you?",
      help: null,
      choices: null,
      rules: { min: 18, max: 120 },
    };
    expect(toFormField(toDraftField(field))).toEqual(field);
  });
});

it("lists rules only for types that have them", () => {
  expect(RULES_BY_TYPE.aadhaar).toEqual([]);
  expect(RULES_BY_TYPE.choice).toEqual([]);
  expect(RULES_BY_TYPE.number).toEqual(["min", "max"]);
});
