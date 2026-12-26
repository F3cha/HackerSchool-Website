// Same rules as the backend (UserService): keep them in step. Empty is fine, both fields are optional.

/** 9 to 15 digits, optionally starting with "+". */
export function isValidPhone(value: string): boolean {
  const phone = value.trim();
  return phone === "" || /^\+?\d{9,15}$/.test(phone);
}

/** ist10 up to ist9999999. */
export function isValidIstId(value: string): boolean {
  const istId = value.trim();
  return istId === "" || /^ist[1-9]\d{1,6}$/.test(istId);
}
