export const ROUTES = {
  UPLOAD: '/',
  HIGHLIGHTS: '/highlights',
  EDITOR: '/editor',
} as const;

export const API_ROUTES = {
  HEALTH: '/api/health',
  ANALYZE: '/api/analyze',
} as const;

export type AppRoutePath = (typeof ROUTES)[keyof typeof ROUTES];
