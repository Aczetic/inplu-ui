// Product name and everything candidates type, in one place. Rename the product here.

export const PRODUCT_NAME = 'Inplu';
export const PRODUCT_TAGLINE = 'Hiring signal from how engineers work with coding agents';
export const SUPPORT_EMAIL = 'support@inplu.example';

// The Claude Code plugin candidates install. `example-org` is a placeholder until the marketplace is published.
export const PLUGIN = {
  marketplace: 'example-org/claude-plugins',
  marketplaceName: 'example-org',
  name: 'inplu',
  shareCommand: '/inplu:share',
  downloadUrl: '/downloads/inplu-plugin.zip', // placeholder until publishing
};

export const installCommands = (inviteCode = 'INV-XXXX-XXXX') => [
  `claude plugin marketplace add ${PLUGIN.marketplace}`,
  `claude plugin install ${PLUGIN.name}@${PLUGIN.marketplaceName} --config invite_code=${inviteCode}`,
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
