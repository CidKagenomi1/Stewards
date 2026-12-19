/**
 * Autonomous Driver Contract, Free Agent Pool, and Off-Season Silly Season Engine.
 * Guarantees every active racing team fields 2 drivers while reserve/market teams hold 0.
 */

import { evaluateAiDriverInterest } from './academyEngine.js';

function sortDriversByMarketValue(drivers = [], rng = Math.random, addJitter = false) {
  return [...drivers].sort((a, b) => {
    const scoreA = (a.skill || 75) + (addJitter ? (rng() * 4 - 2) : 0);
    const scoreB = (b.skill || 75) + (addJitter ? (rng() * 4 - 2) : 0);
    return scoreB - scoreA;
  });
}

/**
 * Sign top available Free Agents so an activated team always fields 2 drivers.
 */
export function ensureTeamHasTwoDrivers(team, freeAgents = [], rng = Math.random) {
  if (!team) {
    return { updatedTeam: team, remainingFreeAgents: freeAgents, signedDrivers: [] };
  }

  const currentDrivers = [...(team.drivers || [])];
  const pool = sortDriversByMarketValue(freeAgents, rng, false);
  const signedDrivers = [];

  while (currentDrivers.length < 2 && pool.length > 0) {
    const candidate = pool.shift();
    const contractSeasons = 1 + Math.floor(rng() * 3);
    const adjustedSalary = Math.max(
      candidate.salary || 2_000_000,
      Math.round(((team.budget || 60_000_000) * 0.06) / 100_000) * 100_000
    );
    const signed = {
      ...candidate,
      salary: adjustedSalary,
      contractSeasonsLeft: contractSeasons,
      formerTeamName: undefined,
    };
    delete signed.formerTeamName;
    currentDrivers.push(signed);
    signedDrivers.push(signed);
  }

  return {
    updatedTeam: {
      ...team,
      drivers: currentDrivers,
    },
    remainingFreeAgents: pool,
    signedDrivers,
  };
}

/**
 * Release all drivers from a deactivated/market team into the Free Agent pool.
 */
export function releaseTeamDriversToMarket(team, freeAgents = []) {
  if (!team) {
    return { updatedTeam: team, freeAgents, releasedDrivers: [] };
  }

  const existingIds = new Set(freeAgents.map((d) => d.id));
  const releasedDrivers = (team.drivers || []).map((d) => ({
    ...d,
    contractSeasonsLeft: 0,
    formerTeamName: team.name,
  }));

  const nextFreeAgents = [
    ...freeAgents,
    ...releasedDrivers.filter((d) => !existingIds.has(d.id)),
  ].sort((a, b) => (b.skill || 75) - (a.skill || 75));

  return {
    updatedTeam: {
      ...team,
      drivers: [],
    },
    freeAgents: nextFreeAgents,
    releasedDrivers,
  };
}

/**
 * Execute autonomous off-season contract expirations, Civil War breakups,
 * performance sackings, and Free Agent / cross-team signings.
 */
export function runOffSeasonDriverMarket({
  teams = [],
  freeAgents = [],
  driverStandings = [],
  constructorStandings = [],
  seasonCivilWars = {},
  season = 1,
  rng = Math.random,
} = {}) {
  const nextSeason = season + 1;
  const standingPosMap = new Map(
    driverStandings.map((d, idx) => [d.driverId, { pos: idx + 1, points: d.points || 0 }])
  );
  const ctorPosMap = new Map(
    constructorStandings.map((c, idx) => [c.teamId, idx + 1])
  );
  const totalRanked = driverStandings.length || 20;

  let marketPool = freeAgents.map((d) => ({
    ...d,
    contractSeasonsLeft: 0,
    releasedByTeamId: null,
    releaseReason: null,
  }));

  const civilWarBreakups = [];

  // Phase A: Contract ticks, Civil War breakups & underperformer releases on active teams
  const phaseATeams = teams.map((team) => {
    if (!team.licenseActive) {
      // Inactive teams hold 0 drivers; move any stray drivers to pool safely
      if ((team.drivers || []).length > 0) {
        team.drivers.forEach((d) => {
          marketPool.push({
            ...d,
            contractSeasonsLeft: 0,
            formerTeamName: team.name,
            releasedByTeamId: team.id,
            releaseReason: 'Tim ke Bursa',
          });
        });
      }
      return { ...team, drivers: [] };
    }

    let drivers = (team.drivers || []).map((d) => ({
      ...d,
      contractSeasonsLeft: Math.max(0, (d.contractSeasonsLeft ?? 1) - 1),
    }));

    const civilWarCount = seasonCivilWars[team.id] || 0;
    let civilWarExitId = null;

    if (civilWarCount >= 1 && drivers.length === 2) {
      const [dA, dB] = drivers;
      const rankA = standingPosMap.get(dA.id)?.pos ?? 99;
      const rankB = standingPosMap.get(dB.id)?.pos ?? 99;

      // Pick who leaves: prefer Hothead or lower championship finisher
      const scoreA = (dA.trait === 'Hothead' ? 15 : 0) + rankA;
      const scoreB = (dB.trait === 'Hothead' ? 15 : 0) + rankB;
      const exiting = scoreA >= scoreB ? dA : dB;
      const staying = exiting.id === dA.id ? dB : dA;

      civilWarExitId = exiting.id;
      // Set mutual rivalry after Civil War breakup
      const updatedStaying = { ...staying, rivalId: exiting.id };
      const updatedExiting = {
        ...exiting,
        rivalId: staying.id,
        contractSeasonsLeft: 0,
        formerTeamName: team.name,
        releasedByTeamId: team.id,
        releaseReason: 'Perang Saudara (Civil War)',
      };

      marketPool.push(updatedExiting);
      drivers = [updatedStaying];
      civilWarBreakups.push({
        teamName: team.name,
        exitingName: exiting.name,
        stayingName: staying.name,
      });
    }

    const bestFreeSkill = marketPool.reduce((mx, d) => Math.max(mx, d.skill || 75), 0);
    const retained = [];

    drivers.forEach((d) => {
      if (d.id === civilWarExitId) return;

      if ((d.contractSeasonsLeft ?? 0) <= 0) {
        marketPool.push({
          ...d,
          contractSeasonsLeft: 0,
          formerTeamName: team.name,
          releasedByTeamId: team.id,
          releaseReason: 'Kontrak Berakhir',
        });
        return;
      }

      const rank = standingPosMap.get(d.id)?.pos ?? 10;
      const isBottomFive = rank > Math.max(10, totalRanked - 5);
      if (isBottomFive && bestFreeSkill >= (d.skill || 75) + 3 && rng() < 0.45) {
        marketPool.push({
          ...d,
          contractSeasonsLeft: 0,
          formerTeamName: team.name,
          releasedByTeamId: team.id,
          releaseReason: 'Diputus Kontrak (Performa)',
        });
        return;
      }

      retained.push(d);
    });

    return {
      ...team,
      drivers: retained,
    };
  });

  // Phase B: Sort active teams needing drivers by championship strength + budget
  const teamsNeedingDrivers = phaseATeams
    .filter((t) => t.licenseActive && (t.drivers?.length || 0) < 2)
    .sort((a, b) => {
      const rankA = ctorPosMap.get(a.id) ?? 99;
      const rankB = ctorPosMap.get(b.id) ?? 99;
      if (rankA !== rankB) return rankA - rankB;
      return (b.budget || 0) - (a.budget || 0);
    });

  // Sort pool with small scouting jitter so Silly Season feels organic
  marketPool = sortDriversByMarketValue(marketPool, rng, true);

  const transfers = [];
  const signedMap = new Map();

  teamsNeedingDrivers.forEach((team) => {
    const seatsOpen = 2 - (team.drivers?.length || 0);
    const newSignings = [];

    for (let s = 0; s < seatsOpen; s += 1) {
      if (marketPool.length === 0) break;

      // Prefer a driver who wasn't just released by this same team (Civil War or performance sack)
      // and score candidates with multi-criteria AI interest (not just highest OVR)
      const isForbiddenRehire = (d) =>
        d.releasedByTeamId === team.id &&
        (d.releaseReason === 'Perang Saudara (Civil War)' ||
          d.releaseReason === 'Diputus Kontrak (Performa)');
      const ctorRank = ctorPosMap.get(team.id) ?? 99;
      let pickIdx = -1;
      let bestScore = -Infinity;
      marketPool.forEach((cand, idx) => {
        if (isForbiddenRehire(cand)) return;
        const score = evaluateAiDriverInterest(team, cand, { ctorRank, rng });
        if (score > bestScore) {
          bestScore = score;
          pickIdx = idx;
        }
      });
      if (pickIdx === -1) pickIdx = 0;

      const [picked] = marketPool.splice(pickIdx, 1);
      const fromTeamName = picked.formerTeamName || 'Bursa Free Agent';
      const isSameTeamRenewal =
        picked.releasedByTeamId === team.id && !isForbiddenRehire(picked);
      const contractSeasons = 1 + Math.floor(rng() * 3);

      const cleanDriver = {
        ...picked,
        contractSeasonsLeft: contractSeasons,
        salary: Math.max(
          picked.salary || 2_500_000,
          Math.round(((team.budget || 70_000_000) * 0.08) / 100_000) * 100_000
        ),
      };
      delete cleanDriver.formerTeamName;
      delete cleanDriver.releasedByTeamId;
      delete cleanDriver.releaseReason;

      newSignings.push(cleanDriver);

      const moveReason = isSameTeamRenewal
        ? 'Perpanjangan Kontrak'
        : picked.releaseReason === 'Perang Saudara (Civil War)'
        ? 'Pindah Usai Perang Saudara'
        : picked.formerTeamName
        ? 'Transfer Antar Tim'
        : 'Rekrutan Free Agent';

      transfers.push({
        id: `tr_${nextSeason}_${team.id}_${cleanDriver.id}`,
        season: nextSeason,
        driverId: cleanDriver.id,
        driverName: cleanDriver.name,
        driverSkill: cleanDriver.skill,
        fromTeamName,
        toTeamName: team.name,
        toTeamColor: team.color,
        contractSeasons,
        reason: moveReason,
        headline: isSameTeamRenewal
          ? `${cleanDriver.name} teken kontrak baru ${contractSeasons} musim bersama ${team.name}.`
          : `${cleanDriver.name} (${fromTeamName}) resmi merapat ke ${team.name} (${contractSeasons} musim)!`,
      });
    }

    signedMap.set(team.id, [...(team.drivers || []), ...newSignings]);
  });

  const updatedTeams = phaseATeams.map((t) =>
    signedMap.has(t.id) ? { ...t, drivers: signedMap.get(t.id) } : t
  );

  // Clean remaining marketPool metadata
  const updatedFreeAgents = marketPool
    .map((d) => {
      const cleaned = {
        ...d,
        contractSeasonsLeft: 0,
      };
      delete cleaned.releasedByTeamId;
      delete cleaned.releaseReason;
      return cleaned;
    })
    .sort((a, b) => (b.skill || 75) - (a.skill || 75));

  // Phase C: Generate Paddock Drama Headlines
  const newsItems = [];
  const stamp = Date.now();

  civilWarBreakups.slice(0, 2).forEach((cw, idx) => {
    newsItems.push({
      id: `news_cw_${nextSeason}_${idx}_${stamp}`,
      week: 1,
      headline: `PECAH KONGSI DI ${cw.teamName.toUpperCase()}: ${cw.exitingName} Angkat Kaki Usai Perang Saudara!`,
      category: 'Silly Season',
      content: `Konflik internal sepanjang musim membuat ${cw.teamName} memilih mempertahankan ${cw.stayingName} dan melepas ${cw.exitingName} ke bursa transfer.`,
    });
  });

  const nonRenewals = transfers.filter((t) => t.reason !== 'Perpanjangan Kontrak');
  if (nonRenewals.length > 0) {
    const topMove = [...nonRenewals].sort((a, b) => b.driverSkill - a.driverSkill)[0];
    newsItems.push({
      id: `news_tr_${nextSeason}_${stamp}`,
      week: 1,
      headline: `BOM TRANSFER MUSIM ${nextSeason}: ${topMove.driverName} Resmi Membela ${topMove.toTeamName}!`,
      category: 'Silly Season',
      content: `${topMove.headline} Total terjadi ${nonRenewals.length} perpindahan kursi pembalap dan ${transfers.length - nonRenewals.length} perpanjangan kontrak menjelang Musim ${nextSeason}.`,
    });
  } else if (transfers.length > 0) {
    newsItems.push({
      id: `news_tr_${nextSeason}_${stamp}`,
      week: 1,
      headline: `BURSA PEMBALAP MUSIM ${nextSeason}: ${transfers.length} Kontrak Resmi Disahkan`,
      category: 'Silly Season',
      content: transfers.slice(0, 3).map((t) => t.headline).join(' '),
    });
  }

  return {
    teams: updatedTeams,
    freeAgents: updatedFreeAgents,
    transfers,
    newsItems,
  };
}
