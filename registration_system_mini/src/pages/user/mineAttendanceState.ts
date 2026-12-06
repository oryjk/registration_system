import type { BackendTeamAttendanceSummary } from "@/types/backend";
import { avatarParticipationLevel } from "@/components/ui/avatarParticipationLevel";
import { avatarParticipationTier } from "@/components/ui/avatarParticipationTier";
import { buildRecordSummary } from "@/pages/teams/teamStatsState";

export type MineAttendanceTab = "records" | "ranking" | "history";

export interface MineAttendanceTierBadge {
  title: string;
  level: number;
  tone: "bronze" | "silver" | "gold" | "platinum" | "diamond" | "star" | "king";
  label: string;
}

export interface MineAttendanceSummaryViewModel {
  hasTeam: boolean;
  yearAttendedLabel: string;
  cumulativeStarsLabel: string;
  annualRankLabel: string;
  tierBadge: MineAttendanceTierBadge | null;
}

export function createEmptyMineAttendanceSummary(hasTeam = false): MineAttendanceSummaryViewModel {
  return {
    hasTeam,
    yearAttendedLabel: hasTeam ? "0" : "--",
    cumulativeStarsLabel: hasTeam ? "0" : "--",
    annualRankLabel: "--",
    tierBadge: null,
  };
}

function formatStars(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function buildMineAttendanceSummary(
  allTimeSummary: BackendTeamAttendanceSummary | null,
  yearSummary: BackendTeamAttendanceSummary | null,
  userId: number | undefined,
  hasTeam: boolean,
): MineAttendanceSummaryViewModel {
  if (!hasTeam || !userId) {
    return createEmptyMineAttendanceSummary(false);
  }

  const yearRecordSummary = yearSummary ? buildRecordSummary(yearSummary.my_records) : null;
  const yearAttendedLabel = yearRecordSummary ? String(yearRecordSummary.attended) : "--";

  const cumulativeEntry = allTimeSummary?.ranking.find((item) => item.user_id === userId);
  const cumulativeStars = cumulativeEntry?.participation_points;
  const hasValidCumulativeStars = typeof cumulativeStars === "number" && Number.isFinite(cumulativeStars) && cumulativeStars >= 0;
  const cumulativeStarsLabel = hasValidCumulativeStars ? formatStars(cumulativeStars) : "--";

  const annualEntry = yearSummary?.ranking.find((item) => item.user_id === userId);
  const annualPoints = annualEntry?.participation_points ?? 0;
  const annualRank = annualEntry?.participation_rank ?? 0;
  const annualRankLabel = annualPoints > 0 && annualRank > 0 ? `No.${annualRank}` : "--";

  const tier = hasValidCumulativeStars ? avatarParticipationTier(cumulativeStars) : null;
  const level = hasValidCumulativeStars ? avatarParticipationLevel(cumulativeStars) : null;
  const tierBadge: MineAttendanceTierBadge | null = tier && level !== null
    ? {
        title: tier.title,
        level,
        tone: tier.tone,
        label: `${tier.title} · ${level}级`,
      }
    : null;

  return {
    hasTeam: true,
    yearAttendedLabel,
    cumulativeStarsLabel,
    annualRankLabel,
    tierBadge,
  };
}
