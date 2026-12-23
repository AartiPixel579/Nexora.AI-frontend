/**
 * The password rules (backend decision 0029), checked while typing so people see what is
 * missing. The backend checks them again, plus "not a common password" and "not like your
 * name or email", and its message is shown next to the field.
 */
export const PASSWORD_RULES: { id: string; label: string; test: (password: string) => boolean }[] =
  [
    { id: "length", label: "At least 8 characters", test: (p) => p.length >= 8 },
    { id: "upper", label: "An uppercase letter (A-Z)", test: (p) => /[A-Z]/.test(p) },
    { id: "lower", label: "A lowercase letter (a-z)", test: (p) => /[a-z]/.test(p) },
    { id: "number", label: "A number (0-9)", test: (p) => /[0-9]/.test(p) },
    { id: "symbol", label: "A symbol (! @ # $ % …)", test: (p) => /[^A-Za-z0-9]/.test(p) },
  ];

export function passwordMeetsRules(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}
