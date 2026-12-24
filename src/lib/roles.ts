// League roles. Shared by server and browser code (no server-only imports here).

export const ROLES = ['super_admin', 'moderator', 'registrar', 'statistician'] as const;
export type Role = (typeof ROLES)[number];
export const isRole = (v: unknown): v is Role => (ROLES as readonly string[]).includes(String(v));

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Супер админ',
  moderator: 'Модератор',
  registrar: 'Бүртгэлийн ажилтан',
  statistician: 'Статистикч',
};

/** What each role is for, shown when creating a user. */
export const ROLE_HINT: Record<Role, string> = {
  super_admin: 'Бүх хэрэглэгчийг үүсгэж, эрх өгнө. Бүх хэсэгт нэвтэрнэ.',
  moderator: 'Тэмцээн зарлаж, оролцох тойрог, зочин багийг тохируулна. Тоглолт үүсгэж болно.',
  registrar: 'Тойрог, сургууль, баг, тамирчдыг бүртгэнэ.',
  statistician: 'Тоглолтын хуваарь гаргаж, ямар ч тоглолтын оноог бүртгэж засна.',
};

/** Where each role lands after signing in. */
export function homeFor(role: unknown): string {
  switch (role) {
    case 'super_admin': return '/admin';
    case 'moderator': return '/moderator';
    case 'registrar': return '/registry';
    default: return '/';
  }
}
