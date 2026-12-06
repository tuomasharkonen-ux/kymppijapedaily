-- Mökki Rakennuspuu, the last ten nodes (era II–IV): guestbook lines on mailbox entries, and
-- get_mokki_island also returns the Aitta guestbook and the Lasikuisti trophy shelf.
-- Writes still happen only via the mokki-action edge function (service role).

-- What was written (a Vieraskirja line), shown in the owner's mailbox
ALTER TABLE public.mokki_effects ADD COLUMN IF NOT EXISTS label TEXT;

-- Weekly actions look up the actor's last turn
CREATE INDEX IF NOT EXISTS idx_mokki_actions_user_action_day ON public.mokki_actions (user_id, action_id, action_date DESC);

-- Visiting info that's private under RLS: peaceful mode, test users, today's palju/grill/raft guests,
-- the guestbook (Aitta), and the three rarest badges once the Lasikuisti is finished
CREATE OR REPLACE FUNCTION public.get_mokki_island(p_user_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'peaceful', COALESCE((SELECT us.peaceful_mokki FROM user_settings us WHERE us.user_id = p_user_id), false),
    'is_test_user', COALESCE((SELECT pr.is_test_user FROM profiles pr WHERE pr.user_id = p_user_id), false),
    'guests', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('action_id', a.action_id, 'user_id', a.user_id, 'username', COALESCE(pr.username, 'Player')) ORDER BY a.created_at)
      FROM mokki_actions a
      LEFT JOIN profiles pr ON pr.user_id = a.user_id
      WHERE a.target_user_id = p_user_id
        AND a.action_date = (now() AT TIME ZONE 'Europe/Helsinki')::date
        AND a.action_id IN ('paljubileet', 'grillibileet', 'lauttasauna')
    ), '[]'::jsonb),
    'guestbook', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('username', g.username, 'text', g.label, 'date', g.action_date) ORDER BY g.created_at DESC)
      FROM (
        SELECT COALESCE(pr.username, 'Player') AS username, a.label, a.action_date, a.created_at
        FROM mokki_actions a
        LEFT JOIN profiles pr ON pr.user_id = a.user_id
        WHERE a.target_user_id = p_user_id
          AND a.action_id = 'vieraskirja'
          AND a.label IS NOT NULL
        ORDER BY a.created_at DESC
        LIMIT 10
      ) g
    ), '[]'::jsonb),
    'trophies', CASE
      WHEN EXISTS (
        SELECT 1
        FROM mokki_pieces mp
        WHERE mp.user_id = p_user_id
          AND mp.piece_id = 'lasikuisti'
          AND (SELECT COUNT(*) FROM game_records gr WHERE gr.user_id = p_user_id) - mp.played_days_at_purchase >= mp.build_days
      ) THEN COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'rarity', t.rarity) ORDER BY t.rank DESC, t.earned_at)
        FROM (
          SELECT b.id, b.name, b.rarity, ub.earned_at,
            CASE lower(b.rarity) WHEN 'legendary' THEN 5 WHEN 'epic' THEN 4 WHEN 'rare' THEN 3 WHEN 'uncommon' THEN 2 ELSE 1 END AS rank
          FROM user_badges ub
          JOIN badges b ON b.id = ub.badge_id
          WHERE ub.user_id = p_user_id
          ORDER BY rank DESC, ub.earned_at
          LIMIT 3
        ) t
      ), '[]'::jsonb)
      ELSE '[]'::jsonb
    END
  );
$$;

REVOKE ALL ON FUNCTION public.get_mokki_island(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_mokki_island(UUID) TO authenticated;
