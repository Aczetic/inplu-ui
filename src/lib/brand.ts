// Product name and everything candidates type, in one place. Rename the product here.

export const PRODUCT_NAME = 'Inplu';
export const PRODUCT_TAGLINE = 'Hiring signal from the real work candidates do with AI';
export const CONTACT_EMAIL = 'contact@inplu.site';
export const LINKEDIN_URL = 'https://www.linkedin.com/company/inplu';

// The backend's public address (NEXT_PUBLIC_API_URL). It serves the plugin download.
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

// The Claude Code plugin candidates install. The backend serves it as a zip that unzips to a local
// marketplace folder (`inplu-plugin`), so no public repository is needed.
export const PLUGIN = {
  marketplace: './inplu-plugin',
  marketplaceName: 'inplu',
  name: 'inplu',
  shareCommand: '/inplu:share',
  downloadUrl: `${API_URL}/downloads/inplu-plugin.zip`,
};

export const installCommands = (inviteCode = 'INV-XXXX-XXXX') => [
  `claude plugin marketplace add ${PLUGIN.marketplace}`,
  `claude plugin install ${PLUGIN.name}@${PLUGIN.marketplaceName} --config invite_code=${inviteCode}`,
];

// The invite code is saved with the installed plugin, so a candidate who installed it for an earlier invite
// removes it (and the old download's marketplace) before installing again with the new code.
export const uninstallCommands = [
  `claude plugin uninstall ${PLUGIN.name}@${PLUGIN.marketplaceName}`,
  `claude plugin marketplace remove ${PLUGIN.marketplaceName}`,
];

// Coding agents a candidate can share sessions from. The start page lists them; only those with a
// `path` have a guide today, the rest show as coming soon. Add a guide page and a path to enable one.
export type Platform = { id: string; name: string; path?: string };

export const PLATFORMS: Platform[] = [
  { id: 'claude-code', name: 'Claude Code', path: '/start/claude-code' },
  { id: 'codex', name: 'Codex CLI' },
  { id: 'cursor', name: 'Cursor' },
  { id: 'gemini-cli', name: 'Gemini CLI' },
  { id: 'copilot', name: 'GitHub Copilot' },
];
