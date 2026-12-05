// Which data the app runs on, decided once. NEXT_PUBLIC_DATA_SOURCE=live uses the real backend
// (through /api/admin) behind the password gate; anything else uses the in-memory mock, open to all.
// NEXT_PUBLIC_ values are fixed at build time, so changing it on Vercel needs a redeploy.
export const LIVE_DATA = process.env.NEXT_PUBLIC_DATA_SOURCE === 'live';
