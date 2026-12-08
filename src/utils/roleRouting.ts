export function getStaffHomePath(role?: string | null): string | null {
  if (!role) return null;
  if (role === 'superadmin' || role === 'admin') return '/admin';
  if (role === 'organizer') return '/organizer';
  if (role === 'treasurer') return '/payments';
  if (role === 'certificate_issuer') return '/certificates';
  if (role === 'judge') return '/judge';
  if (role === 'supervisor') return '/supervisor';
  if (role === 'volunteer') return '/scanner';
  return null;
}

export function getRoleHomePath(role?: string | null): string {
  return getStaffHomePath(role) ?? '/tickets';
}
