import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { helsinkiDate } from "../_shared/kymppijape.ts";
import {
  canDoAction,
  daysBetween,
  findOwned,
  getActionDef,
  getDogBreed,
  getGuestbookPhrase,
  helsinkiParts,
  isFlagId,
  isPieceBuilt,
  MOKKI_ACTIONS,
  PRANK_EFFECT_HOURS,
  REWARDS,
  rollAction,
  SAVUSAUNA_MAX_NEIGHBORS,
  validateDogName,
  type ActionContext,
  type MokkiActionDef,
  type OwnedPieceRecord,
} from "../_shared/mokki.ts";

const PRANK_IDS = MOKKI_ACTIONS.filter((a) => a.kind === "prank").map((a) => a.id);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

interface Island {
  ownsPlot: boolean;
  pieces: OwnedPieceRecord[];
  gamesPlayed: number;
  playedToday: boolean;
  peaceful: boolean;
  isTestUser: boolean;
}

async function loadIsland(db: SupabaseClient, userId: string, today: string): Promise<Island> {
  const [plot, pieces, games, playedToday, settings, profile] = await Promise.all([
    db.from("user_purchases").select("id").eq("user_id", userId).eq("item_id", "mokki_plot").maybeSingle(),
    db.from("mokki_pieces").select("piece_id, build_days, played_days_at_purchase, variant, nickname").eq("user_id", userId),
    db.from("game_records").select("id", { count: "exact", head: true }).eq("user_id", userId),
    db.from("game_records").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("played_date", today),
    db.from("user_settings").select("peaceful_mokki").eq("user_id", userId).maybeSingle(),
    db.from("profiles").select("is_test_user").eq("user_id", userId).maybeSingle(),
  ]);
  const failed = [plot, pieces, games, playedToday, settings, profile].find((r) => r.error);
  if (failed) throw failed.error;
  return {
    ownsPlot: !!plot.data,
    pieces: pieces.data ?? [],
    gamesPlayed: games.count ?? 0,
    playedToday: (playedToday.count ?? 0) > 0,
    peaceful: !!settings.data?.peaceful_mokki,
    isTestUser: !!profile.data?.is_test_user,
  };
}

/**
 * Savusauna löyly: a mailbox line, a day of steam over the island and a few credits for every
 * other mökki on the lake (test users excluded). Returns how many islands it reached.
 */
async function broadcastToLake(db: SupabaseClient, def: MokkiActionDef, fromUserId: string, ref: string): Promise<number> {
  const [plots, testUsers] = await Promise.all([
    db.from("user_purchases").select("user_id").eq("item_id", "mokki_plot").neq("user_id", fromUserId),
    db.from("profiles").select("user_id").eq("is_test_user", true),
  ]);
  if (plots.error || testUsers.error) {
    console.error("Listing mökki owners failed:", plots.error ?? testUsers.error);
    return 0;
  }
  const hidden = new Set((testUsers.data ?? []).map((p) => p.user_id));
  const neighbors = [...new Set((plots.data ?? []).map((p) => p.user_id))].filter((id) => !hidden.has(id)).slice(0, SAVUSAUNA_MAX_NEIGHBORS);
  if (neighbors.length === 0) return 0;
  const visibleUntil = new Date(Date.now() + PRANK_EFFECT_HOURS * 3600 * 1000).toISOString();
  const { error: effectError } = await db.from("mokki_effects").insert(
    neighbors.map((id) => ({
      target_user_id: id,
      from_user_id: fromUserId,
      action_id: def.id,
      target_reward: REWARDS.savusaunaNeighbor,
      visible_until: visibleUntil,
    })),
  );
  if (effectError) console.error("Recording savusauna steam failed:", effectError);
  for (let i = 0; i < neighbors.length; i += 10) {
    await Promise.all(neighbors.slice(i, i + 10).map((id) => credit(db, id, REWARDS.savusaunaNeighbor, `mokki_${def.id}`, ref)));
  }
  return neighbors.length;
}

/** Credits a player and writes the credit_ledger row. Returns the new balance. */
async function credit(db: SupabaseClient, userId: string, amount: number, reason: string, ref: string) {
  if (amount <= 0) return null;
  const { data, error } = await db.rpc("vedot_apply_credit", { p_user_id: userId, p_delta: amount, p_reason: reason, p_ref: ref });
  if (error) console.error(`Crediting ${userId} failed:`, error);
  return (data as number | null) ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, supabaseAnonKey);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);
    if (authError || !user) {
      console.log("Failed to verify JWT:", authError?.message);
      return json({ error: "Unauthorized" }, 401);
    }
    const userId = user.id;

    const body = await req.json();
    const actionId = body?.actionId;
    if (!actionId || typeof actionId !== "string") {
      return json({ error: "Invalid request: actionId is required" }, 400);
    }

    const db = createClient(supabaseUrl, supabaseServiceKey);
    const today = helsinkiDate();
    const actor = await loadIsland(db, userId, today);
    if (!actor.ownsPlot) return json({ error: "Buy a Mökkitontti first" }, 400);

    // ---- Settings: flag, dog ------------------------------------------------
    if (actionId === "set_flag") {
      if (!isFlagId(body?.flag)) return json({ error: "Unknown flag" }, 400);
      if (!isPieceBuilt(actor.pieces, "lipputanko", actor.gamesPlayed)) return json({ error: "Build the Lipputanko first" }, 400);
      const { error } = await db.from("mokki_pieces").update({ variant: body.flag }).eq("user_id", userId).eq("piece_id", "lipputanko");
      if (error) throw error;
      return json({ success: true });
    }

    if (actionId === "set_dog") {
      if (!findOwned(actor.pieces, "koira")) return json({ error: "You don't have a dog yet" }, 400);
      const breed = getDogBreed(body?.breed);
      if (!breed) return json({ error: "Pick a breed" }, 400);
      const name = validateDogName(body?.name);
      if (name.ok === false) return json({ error: name.reason }, 400);
      const { error } = await db
        .from("mokki_pieces")
        .update({ variant: breed.id, nickname: name.name })
        .eq("user_id", userId)
        .eq("piece_id", "koira");
      if (error) throw error;
      return json({ success: true });
    }

    // ---- Clean up a prank on your own island --------------------------------
    if (actionId === "cleanup") {
      const effectId = body?.effectId;
      if (!effectId || typeof effectId !== "string") return json({ error: "Nothing to clean" }, 400);
      const { data: cleared, error } = await db
        .from("mokki_effects")
        .update({ cleared_at: new Date().toISOString(), seen_at: new Date().toISOString() })
        .eq("id", effectId)
        .eq("target_user_id", userId)
        .in("action_id", PRANK_IDS)
        .eq("foiled", false)
        .is("cleared_at", null)
        .gt("visible_until", new Date().toISOString())
        .select("id");
      if (error) throw error;
      if (!cleared || cleared.length === 0) return json({ error: "Already cleaned up" }, 400);
      const newBalance = await credit(db, userId, REWARDS.cleanup, "mokki_cleanup", effectId);
      return json({ success: true, outcome: { reward: REWARDS.cleanup, targetReward: 0, foiled: false, label: "🧹 All clean" }, newBalance });
    }

    // ---- Chores, pranks and visits -----------------------------------------
    const def = getActionDef(actionId);
    if (!def) return json({ error: "Unknown action" }, 400);

    let target: Island | undefined;
    const targetUserId: string | null = def.kind === "chore" ? null : body?.targetUserId ?? null;
    if (def.kind !== "chore") {
      if (!targetUserId || typeof targetUserId !== "string") return json({ error: "Pick a neighbor" }, 400);
      if (targetUserId === userId) return json({ error: "That's your own mökki" }, 400);
      target = await loadIsland(db, targetUserId, today);
      if (!target.ownsPlot) return json({ error: "That player has no mökki" }, 400);
    }

    // Vieraskirja lines come from a preset list only
    const phrase = def.id === "vieraskirja" ? getGuestbookPhrase(body?.phraseId) : undefined;
    if (def.id === "vieraskirja" && !phrase) return json({ error: "Pick a line for the guestbook" }, 400);

    const now = new Date().toISOString();
    const [done, doneOnTarget, guests, targetMarks, lastTurn] = await Promise.all([
      db.from("mokki_actions").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("action_id", def.id).eq("action_date", today),
      targetUserId
        ? db.from("mokki_actions").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("action_id", def.id).eq("target_user_id", targetUserId).eq("action_date", today)
        : Promise.resolve({ count: 0, error: null }),
      targetUserId && def.maxGuestsPerDay
        ? db.from("mokki_actions").select("id", { count: "exact", head: true }).eq("target_user_id", targetUserId).eq("action_id", def.id).eq("action_date", today)
        : Promise.resolve({ count: 0, error: null }),
      targetUserId
        ? db.from("mokki_effects").select("action_id, from_user_id").eq("target_user_id", targetUserId).eq("foiled", false).is("cleared_at", null).gt("visible_until", now)
        : Promise.resolve({ data: [] as { action_id: string; from_user_id: string }[], error: null }),
      def.cooldownDays
        ? db.from("mokki_actions").select("action_date").eq("user_id", userId).eq("action_id", def.id).order("action_date", { ascending: false }).limit(1).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);
    const countFailed = [done, doneOnTarget, guests, targetMarks, lastTurn].find((r) => r.error);
    if (countFailed) throw countFailed.error;
    const marks = targetMarks.data ?? [];

    // Lauttasauna: the host's share goes to whoever moored the raft here
    const effectOwner = def.targetRequiresEffect ? marks.find((m) => m.action_id === def.targetRequiresEffect)?.from_user_id : undefined;
    if (def.paysEffectOwner && effectOwner === userId) return json({ error: "That's your own raft" }, 400);

    const ctx: ActionContext = {
      actor: { pieces: actor.pieces, gamesPlayed: actor.gamesPlayed, playedToday: actor.playedToday, peaceful: actor.peaceful },
      target: target && { pieces: target.pieces, gamesPlayed: target.gamesPlayed, peaceful: target.peaceful, isTestUser: target.isTestUser },
      month: helsinkiParts(new Date()).month,
      doneToday: done.count ?? 0,
      doneOnTargetToday: (doneOnTarget.count ?? 0) > 0,
      guestsToday: guests.count ?? 0,
      effectActiveOnTarget: !!def.visibleEffect && marks.some((m) => m.action_id === def.id),
      targetEffects: marks.map((m) => m.action_id),
      daysSinceLast: lastTurn.data ? daysBetween(lastTurn.data.action_date, today) : null,
      phraseId: phrase?.id,
    };
    const check = canDoAction(def, ctx);
    if (check.ok === false) return json({ error: check.reason }, 400);

    // Every roll happens here, never on the client
    const outcome = rollAction(def, ctx, Math.random);

    const { data: row, error: insertError } = await db
      .from("mokki_actions")
      .insert({
        user_id: userId,
        action_id: def.id,
        target_user_id: targetUserId,
        action_date: today,
        reward: outcome.reward,
        target_reward: outcome.targetReward,
        foiled: outcome.foiled,
        label: outcome.label,
      })
      .select("id")
      .single();
    if (insertError) {
      // Double tap racing the daily limit
      if (insertError.code === "23505") return json({ error: def.kind === "chore" ? "Done for today" : "Already done here today" }, 400);
      throw insertError;
    }

    // Who gets the host's share and the mailbox line: the island's owner, or the raft's
    const hostId = def.paysEffectOwner ? effectOwner ?? null : targetUserId;
    if (hostId) {
      const visibleUntil = def.visibleEffect && !outcome.foiled ? new Date(Date.now() + PRANK_EFFECT_HOURS * 3600 * 1000).toISOString() : null;
      const { error: effectError } = await db.from("mokki_effects").insert({
        target_user_id: hostId,
        from_user_id: userId,
        action_id: def.id,
        foiled: outcome.foiled,
        target_reward: outcome.targetReward,
        visible_until: visibleUntil,
        label: phrase?.text ?? null,
      });
      if (effectError) console.error("Error recording mökki effect:", effectError);
    }

    const newBalance = await credit(db, userId, outcome.reward, `mokki_${def.id}`, row.id);
    if (hostId) await credit(db, hostId, outcome.targetReward, `mokki_${def.id}`, row.id);
    if (def.broadcast) {
      const reached = await broadcastToLake(db, def, userId, row.id);
      outcome.label = reached > 0 ? `${outcome.label} over ${reached} ${reached === 1 ? "mökki" : "mökkis"}` : `${outcome.label}. The lake is all yours`;
    }

    console.log(`User ${userId} did ${def.id}${targetUserId ? ` on ${targetUserId}` : ""}: ${outcome.label}`);
    return json({ success: true, outcome, newBalance });
  } catch (error) {
    console.error("Unexpected error:", error);
    return json({ error: "Internal server error" }, 500);
  }
});
