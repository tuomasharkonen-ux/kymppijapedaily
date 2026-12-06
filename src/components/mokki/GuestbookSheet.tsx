import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { GUESTBOOK_PHRASES, REWARDS } from "@/lib/mokki";
import type { MokkiGuestbookLine } from "@/hooks/useMokki";

interface GuestbookSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ownerName: string | null;
  lines: MokkiGuestbookLine[];
  /** Visits: sign with a preset line. Leave out on your own island (read only). */
  onSign?: (phraseId: string) => Promise<boolean>;
  /** Why signing isn't possible right now (already signed today, play first…). */
  lockedReason?: string;
}

const dateLabel = (date: string) => new Intl.DateTimeFormat("fi-FI", { day: "numeric", month: "numeric" }).format(new Date(`${date}T12:00:00Z`));

/** The Aitta's vieraskirja: visitors sign with a preset line, and everyone sees the latest ten. */
export const GuestbookSheet = ({ open, onOpenChange, ownerName, lines, onSign, lockedReason }: GuestbookSheetProps) => {
  const [busy, setBusy] = useState<string | null>(null);

  const sign = async (phraseId: string) => {
    if (!onSign) return;
    setBusy(phraseId);
    const ok = await onSign(phraseId);
    setBusy(null);
    if (ok) onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-lg overflow-y-auto rounded-t-2xl">
        <SheetHeader className="text-left">
          <SheetTitle>📖 Vieraskirja</SheetTitle>
          <SheetDescription>
            {onSign
              ? `Leave a line in ${ownerName ?? "their"}'s guestbook: +${REWARDS.vieraskirjaGuest} cr for you, +${REWARDS.vieraskirjaHost} for them.`
              : "Who's been by, and what they wrote."}
          </SheetDescription>
        </SheetHeader>

        {onSign && (
          <div className="mt-4">
            {lockedReason ? (
              <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">🔒 {lockedReason}</p>
            ) : (
              <ul className="grid grid-cols-2 gap-2" aria-label="Pick a line">
                {GUESTBOOK_PHRASES.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => sign(p.id)}
                      className="flex h-full w-full items-center justify-center rounded-xl border bg-amber-50 px-3 py-2 text-center text-sm text-amber-950 transition hover:bg-amber-100 active:scale-95 disabled:opacity-60"
                    >
                      {busy === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : `“${p.text}”`}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <h3 className="mt-5 text-sm font-semibold text-foreground">Latest entries</h3>
        {lines.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">The guestbook is still empty.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {lines.map((line, i) => (
              <li key={`${line.date}-${line.username}-${i}`} className="rounded-xl border bg-[#fffaf0] p-3">
                <p className="font-serif text-sm italic text-foreground">“{line.text}”</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {line.username} · {dateLabel(line.date)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  );
};
