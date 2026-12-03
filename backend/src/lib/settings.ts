import { prisma } from './prisma.js';

/**
 * Platform-wide commission settings (singleton row).
 *
 * Money rule (product decision): the agent percentage is paid OUT of the
 * platform share, never added to the guest price. Example with a ₦1,000,000
 * payment, platform 30% and agent 10%:
 *   platform gross = 300,000 → agent earns 100,000 → platform nets 200,000.
 */
export type PlatformSettings = {
  platformCommissionPct: number;
  agentCommissionPct: number;
};

export async function getSettings(): Promise<PlatformSettings> {
  const row = await prisma.platformSettings.upsert({
    where: { id: 'global' },
    update: {},
    create: { id: 'global' },
  });
  return {
    platformCommissionPct: row.platformCommissionPct,
    agentCommissionPct: row.agentCommissionPct,
  };
}

/** Commission split for a base amount (kobo). Agent cut comes from the platform share. */
export function commissionSplit(base: number, s: PlatformSettings) {
  const platformGross = Math.round((base * s.platformCommissionPct) / 100);
  const agent = Math.round((base * s.agentCommissionPct) / 100);
  return { platformGross, agent, platformNet: platformGross - agent };
}
