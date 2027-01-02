export const MIN_NEW_PASSWORD_LENGTH = 8;

export const MAX_NEW_PASSWORD_LENGTH = 15;

export const MAX_PASSWORD_LENGTH = 128;

const BLOCKED_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "admin123",
  "passwordpassword",
  "password123456789",
  "123456789012345",
  "1234567890123456",
  "qwertyuiopasdfgh",
  "finwiseaipassword",
  "adminadminadmin",
  "letmeinletmeinletmein",
]);

export function passwordLength(value: string): number {
  return Array.from(value).length;
}

export function newPasswordError(
  value: string,
): string | null {
  const length = passwordLength(value);

  if (
    length < MIN_NEW_PASSWORD_LENGTH ||
    length > MAX_NEW_PASSWORD_LENGTH
  ) {
    return "Password must contain 8-15 characters.";
  }

  if (
    !value.trim() ||
    BLOCKED_PASSWORDS.has(value.toLowerCase()) ||
    /^([\s\S])\1+$/u.test(value)
  ) {
    return "Choose a less predictable password.";
  }

  return null;
}

export function isExistingPasswordValid(
  value: string,
): boolean {
  const length = passwordLength(value);

  return length >= 1 && length <= MAX_PASSWORD_LENGTH;
}
