export const TEAM_HQ_TAB_IDS = [
  'overview',
  'contracts',
  'laboratory',
  'academy',
  'politics',
  'finance',
];

export function normalizeTeamHqTab(tabId) {
  if (tabId === 'drivers' || tabId === 'sponsors') return 'contracts';
  if (tabId === 'rd') return 'laboratory';
  return TEAM_HQ_TAB_IDS.includes(tabId) ? tabId : 'overview';
}

export function normalizeContractsSubTab(subTab, rawTab) {
  if (subTab === 'sponsors' || rawTab === 'sponsors') return 'sponsors';
  return 'drivers';
}

export function normalizeFinanceSubTab(subTab) {
  return subTab === 'portfolio' ? 'portfolio' : 'budget';
}

export function buildTeamHqTabs({
  academyDriverCount = 0,
  academyMaxSlots = 3,
  teamSponsorCount = 0,
  maxSponsors = 3,
  rdQueueCount = 0,
  rdMaxSlots = 1,
  pressPending = false,
} = {}) {
  return [
    {
      id: 'overview',
      icon: 'shield',
      label: 'Overview',
      shortLabel: 'Overview',
      badge: null,
      to: '/hq?hq=team&tab=overview',
    },
    {
      id: 'standings-specs',
      icon: 'trophy',
      label: 'Klasemen & Spek',
      shortLabel: 'Klasemen',
      badge: null,
      to: '/tp/standings-specs',
    },
    {
      id: 'contracts',
      icon: 'teams',
      label: 'Kontrak & Sponsor',
      shortLabel: 'Kontrak',
      badge: `${teamSponsorCount}/${maxSponsors}`,
      to: '/hq?hq=team&tab=contracts',
    },
    {
      id: 'laboratory',
      icon: 'car',
      label: 'Laboratory',
      shortLabel: 'Laboratory',
      badge: `${rdQueueCount}/${rdMaxSlots}`,
      to: '/hq?hq=team&tab=laboratory',
    },
    {
      id: 'academy',
      icon: 'user',
      label: 'Academy',
      shortLabel: 'Academy',
      badge: `${academyDriverCount}/${academyMaxSlots}`,
      to: '/hq?hq=team&tab=academy',
    },
    {
      id: 'politics',
      icon: 'scrutineering',
      label: 'Politik',
      shortLabel: 'Politik',
      badge: pressPending ? '!' : null,
      to: '/hq?hq=team&tab=politics',
    },
    {
      id: 'finance',
      icon: 'finance',
      label: 'Finansial',
      shortLabel: 'Finansial',
      badge: null,
      to: '/hq?hq=team&tab=finance',
    },
  ];
}
