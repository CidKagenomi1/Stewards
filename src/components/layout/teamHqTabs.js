export const TEAM_HQ_TAB_IDS = [
  'overview',
  'drivers',
  'academy',
  'sponsors',
  'rd',
  'politics',
  'finance',
];

export function normalizeTeamHqTab(tabId) {
  return TEAM_HQ_TAB_IDS.includes(tabId) ? tabId : 'overview';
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
      label: 'Overview & Integritas',
      shortLabel: 'Overview',
      badge: null,
    },
    {
      id: 'drivers',
      icon: 'teams',
      label: 'Pembalap & Kontrak',
      shortLabel: 'Pembalap',
      badge: null,
    },
    {
      id: 'academy',
      icon: 'user',
      label: 'Akademi Tim',
      shortLabel: 'Akademi',
      badge: `${academyDriverCount}/${academyMaxSlots}`,
    },
    {
      id: 'sponsors',
      icon: 'dollar',
      label: 'Sponsor Tim',
      shortLabel: 'Sponsor',
      badge: `${teamSponsorCount}/${maxSponsors}`,
    },
    {
      id: 'rd',
      icon: 'car',
      label: 'Pengembangan R&D',
      shortLabel: 'R&D',
      badge: `${rdQueueCount}/${rdMaxSlots}`,
    },
    {
      id: 'politics',
      icon: 'scrutineering',
      label: 'Politik & Kepatuhan',
      shortLabel: 'Politik',
      badge: pressPending ? '!' : null,
    },
    {
      id: 'finance',
      icon: 'finance',
      label: 'Kas & Mutasi Tim',
      shortLabel: 'Kas Tim',
      badge: null,
    },
  ];
}
