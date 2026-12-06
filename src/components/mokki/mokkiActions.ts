import {
  canDoAction,
  daysBetween,
  findOwned,
  getDogBreed,
  helsinkiParts,
  isFlagId,
  isPieceBuilt,
  type ActionCheck,
  type ActionContext,
  type FlagId,
  type MokkiActionDef,
} from "@/lib/mokki";
import type { MokkiData, MokkiOwnedPiece } from "@/hooks/useMokki";
import type { SceneDog } from "./scene/MokkiScene";

export const helsinkiMonth = () => helsinkiParts(new Date()).month;

const helsinkiToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Helsinki" }).format(new Date());

/** Days since the viewer last did this action anywhere (null = not this past week). */
function daysSinceLast(def: MokkiActionDef, data: MokkiData): number | null {
  const last = data.lastDone[def.id];
  return def.cooldownDays && last ? daysBetween(last, helsinkiToday()) : null;
}

/** Client-side preview of a chore on your own island (the server re-checks everything). */
export function choreCheck(def: MokkiActionDef, data: MokkiData, month = helsinkiMonth()): ActionCheck {
  const ctx: ActionContext = {
    actor: data.viewer,
    month,
    doneToday: data.doneToday.includes(def.id) ? 1 : 0,
    doneOnTargetToday: false,
    guestsToday: 0,
    effectActiveOnTarget: false,
    daysSinceLast: daysSinceLast(def, data),
  };
  return canDoAction(def, ctx);
}

/** Client-side preview of a prank or visit on the island on screen. */
export function neighborCheck(def: MokkiActionDef, data: MokkiData, month = helsinkiMonth()): ActionCheck {
  const ctx: ActionContext = {
    actor: data.viewer,
    target: { pieces: data.pieces, gamesPlayed: data.gamesPlayed, peaceful: data.peaceful, isTestUser: false },
    month,
    doneToday: data.doneCountToday[def.id] ?? 0,
    doneOnTargetToday: data.doneToday.includes(def.id),
    guestsToday: guestCount(def, data),
    effectActiveOnTarget: !!def.visibleEffect && data.effects.some((e) => e.actionId === def.id),
    targetEffects: data.effects.map((e) => e.actionId),
    daysSinceLast: daysSinceLast(def, data),
  };
  return canDoAction(def, ctx);
}

export function guestCount(def: MokkiActionDef, data: MokkiData): number {
  return data.guests.filter((g) => g.actionId === def.id).length;
}

/** The island's dog once the Koira is finished. */
export function sceneDog(pieces: MokkiOwnedPiece[], gamesPlayed: number): SceneDog | null {
  const record = findOwned(pieces, "koira");
  const breed = getDogBreed(record?.variant);
  if (!record || !breed || !isPieceBuilt(pieces, "koira", gamesPlayed)) return null;
  return { breed: breed.id, name: record.nickname || "Koira" };
}

export function sceneFlag(pieces: MokkiOwnedPiece[]): FlagId | undefined {
  const variant = findOwned(pieces, "lipputanko")?.variant;
  return isFlagId(variant) ? variant : undefined;
}

/** A neighbor's sauna raft moored at this island today, if any. */
export function visitingRaft(data: MokkiData): { ownerId: string; ownerName: string } | null {
  const raft = data.effects.find((e) => e.actionId === "lautta");
  return raft ? { ownerId: raft.fromUserId, ownerName: raft.fromName } : null;
}

export function paljuGuestNames(data: MokkiData): string[] {
  return data.guests.filter((g) => g.actionId === "paljubileet").map((g) => g.username);
}
