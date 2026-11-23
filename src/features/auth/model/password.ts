/**
 * Rules for a new password. Sign-up and password recovery show them before
 * Auth is called. Local Auth enforces the same rules.
 */
const MIN_PASSWORD_LENGTH = 8;

/**
 * Sentence shown when a new password breaks these rules.
 */
export const PASSWORD_RULE_MESSAGE =
  "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.";

/**
 * Stable id for one requirement row.
 */
export type PasswordRuleId = "length" | "lowercase" | "uppercase" | "digit";

/**
 * One password rule shown under the field and enforced before Auth is called.
 */
type PasswordRule = {
  /** Stable id for the requirement row. */
  readonly id: PasswordRuleId;
  /** Sentence the form shows for this rule. */
  readonly label: string;
  /** True when `password` satisfies the rule. */
  readonly met: (password: string) => boolean;
};

const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: "length",
    label: "At least 8 characters",
    met: (password) => password.length >= MIN_PASSWORD_LENGTH,
  },
  {
    id: "lowercase",
    label: "One lowercase letter",
    met: (password) => /[a-z]/.test(password),
  },
  {
    id: "uppercase",
    label: "One uppercase letter",
    met: (password) => /[A-Z]/.test(password),
  },
  {
    id: "digit",
    label: "One number",
    met: (password) => /[0-9]/.test(password),
  },
];

/**
 * One password requirement and whether the current password meets it.
 */
export type PasswordCheck = {
  /** Stable id for the requirement row. */
  readonly id: PasswordRuleId;
  /** Sentence the form shows for this rule. */
  readonly label: string;
  /** True when the current password satisfies the rule. */
  readonly met: boolean;
};

/**
 * Each password rule, in the order the form lists them.
 */
export function passwordChecks(password: string): readonly PasswordCheck[] {
  return PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.met(password),
  }));
}

/**
 * True when the password satisfies every rule Auth enforces on this project.
 */
export function isPasswordValid(password: string): boolean {
  return passwordChecks(password).every((check) => check.met);
}
