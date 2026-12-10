/** Canonical E.164 representation; local Vietnamese numbers use country code 84. */
export function normalizePhone(value: string): string {
  const phone = value.trim().replace(/[\s().-]/g, '');
  if (/^0[3-9]\d{8}$/.test(phone)) return `+84${phone.slice(1)}`;
  if (/^84[3-9]\d{8}$/.test(phone)) return `+${phone}`;
  return phone;
}

export function phoneAliases(value: string): string[] {
  const phone = normalizePhone(value);
  return phone.startsWith('+84')
    ? [phone, phone.slice(1), `0${phone.slice(3)}`]
    : [phone];
}
