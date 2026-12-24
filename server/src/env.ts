// ============================================================
// LORE server — environment bindings (see wrangler.toml)
// ============================================================
export interface Env {
  DAILY_LOGIN_ENABLED?: string;
  /** Operator-controlled write barrier for the authorized production reset. */
  USER_DATA_RESET?: string;
  AUTH_RATE_LIMITER?: {limit(input:{key:string}):Promise<{success:boolean}>};
  INQUIRY_RATE_LIMITER?: {limit(input:{key:string}):Promise<{success:boolean}>};
  DB: D1Database;
  MATCHMAKER: DurableObjectNamespace;
  GAME_ROOM: DurableObjectNamespace;
  ASSETS: Fetcher; // Workers Static Assets — serves the built client (SPA)
  AUTH_SECRET: string;
  APP_ORIGIN: string;
  /** Test opponents in normal/ranked queues; opt in per environment only. */
  MATCH_TEST_BOTS?: string;
  // Google OAuth (optional — /api/auth/google returns 501 until both are set)
  GOOGLE_CLIENT_ID?: string;     // wrangler.toml [vars] or secret
  GOOGLE_CLIENT_SECRET?: string; // `wrangler secret put GOOGLE_CLIENT_SECRET`
  // Resend (optional — until set, register auto-verifies and no mail is sent)
  RESEND_API_KEY?: string;       // `wrangler secret put RESEND_API_KEY`
  // Admin allowlist — comma-separated emails that may open /admin (logged-in session).
  ADMIN_EMAILS?: string;         // wrangler.toml [vars]
}

export interface SessionUser {
  id: string;
  email: string;
  display: string;
  needsUsername?: boolean;
  wins: number;
  losses: number;
  exp?: number;
  botClears?: string[];
  credits: number;
  orange?: number;
  animated?: Record<string,number>;
  starterCards?: Record<string,number>;
  frames?:string[];
  effects?:string[];
  frame?:string;
  effect?:string;
  background?: string;
  avatar?: string | null; // preset avatar (card id)
  badge?: string | null;  // equipped badge key
  furniture?: string | null;
  sleeve?: string | null; // equipped card sleeve id ('default' when none)
  deck?: string[] | null; // 활성 덱 8장 카드 id (null = 기본덱)
  decks?: unknown | null; // 덱 프리셋 9슬롯 {sel, list:[{cards, watch}]} — 클라가 사용
}
