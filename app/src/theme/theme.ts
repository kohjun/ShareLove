// ShareLove 디자인 토큰 — 모던/프리미엄. Tinder 레퍼런스 + 고급스러운 톤.

export const colors = {
  bg: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#F6F6F9',
  ink: '#16161D',
  inkSoft: '#5B5B6B',
  muted: '#9A9AA8',
  faint: '#E6E6EE',
  line: '#ECECF2',
  brand: '#FF2D6F',
  brandSoft: '#FF6B8B',
  brandDeep: '#B5179E',
  like: '#FF2D6F',
  pass: '#2E2E38',
  white: '#FFFFFF',
  gold: '#E9C46A',
  onDark: '#FFFFFF',
} as const;

export const gradients = {
  brand: ['#FF6B8B', '#FF2D6F'] as [string, string],
  match: ['#FF6B8B', '#FF2D6F', '#B5179E'] as [string, string, string],
  // 익명 미스터리 카드 — 딥 플럼/와인 → 핫핑크
  mystery: ['#241526', '#52203F', '#9D1B6B'] as [string, string, string],
  goldRim: ['#F6D78B', '#E9C46A'] as [string, string],
} as const;

export const radius = { sm: 12, md: 16, lg: 20, xl: 28, pill: 999 } as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const shadow = {
  card: {
    shadowColor: '#1B1B2E',
    shadowOpacity: 0.14,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  soft: {
    shadowColor: '#1B1B2E',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  brand: {
    shadowColor: '#FF2D6F',
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;

export const typography = {
  display: { fontSize: 34, fontWeight: '800' as const, letterSpacing: -0.6 },
  title: { fontSize: 24, fontWeight: '700' as const, letterSpacing: -0.3 },
  subtitle: { fontSize: 16, fontWeight: '500' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  label: { fontSize: 13, fontWeight: '600' as const, letterSpacing: 0.2 },
  caption: { fontSize: 13, fontWeight: '500' as const },
} as const;
