import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dumbbell, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Card, CardTitle, FieldLabel, PageHeader, Skeleton } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PtCalendar } from "@/features/pt/PtCalendar";
import { SessionDetails } from "@/features/pt/SessionDetails";
import { MuscleBalance } from "@/features/pt/MuscleBalance";
import { PersonalRecords } from "@/features/pt/PersonalRecords";
import {
  createSession,
  deleteSession,
  fetchExercises,
  fetchPtSettings,
  fetchSessionsBetween,
  savePeriodStartDay,
  type PtSession,
} from "@/features/pt/api";
import { currentPeriod, DEFAULT_PERIOD_START_DAY, DEFAULT_SESSIONS_PER_PERIOD } from "@/lib/pt";
import { daysLeft, formatDateShort, parseISODate, todayISO } from "@/lib/dates";

export const Route = createFileRoute("/pt")({
  head: () => ({
    meta: [
      { title: "Training | Character Development" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        name: "description",
        content: "Mark the days you trained with your PT and record what you lifted each session.",
      },
      { property: "og:title", content: "Training" },
      {
        property: "og:description",
        content: "Mark the days you trained with your PT and record what you lifted.",
      },
    ],
  }),
  component: PtPage,
});

function PtPage() {
  const queryClient = useQueryClient();
  const today = todayISO();
  const [view, setView] = useState(() => {
    const d = parseISODate(today);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<PtSession | null>(null);
  const [editingStartDay, setEditingStartDay] = useState(false);
  const [startDayDraft, setStartDayDraft] = useState("");

  const settingsQuery = useQuery({ queryKey: ["pt-settings"], queryFn: fetchPtSettings });
  const startDay = settingsQuery.data?.period_start_day ?? DEFAULT_PERIOD_START_DAY;
  const perPeriod = settingsQuery.data?.sessions_per_period ?? DEFAULT_SESSIONS_PER_PERIOD;
  const period = useMemo(() => currentPeriod(startDay), [startDay]);

  const startDayMutation = useMutation({
    mutationFn: savePeriodStartDay,
    onSuccess: (settings) => {
      queryClient.setQueryData(["pt-settings"], settings);
      queryClient.invalidateQueries({ queryKey: ["pt-settings"] });
      setEditingStartDay(false);
      toast.success("Period start day saved");
    },
    onError: () => toast.error("Couldn't save the start day. Please try again."),
  });

  // Range that covers both the visible calendar grid and the current period.
  const range = useMemo(() => {
    const gridStart = new Date(view.year, view.month - 1, 1);
    const gridEnd = new Date(view.year, view.month + 2, 0);
    const startISO = [
      `${gridStart.getFullYear()}-${String(gridStart.getMonth() + 1).padStart(2, "0")}-01`,
      period.startISO,
    ].sort()[0] as string;
    const endISO = [
      `${gridEnd.getFullYear()}-${String(gridEnd.getMonth() + 1).padStart(2, "0")}-${String(gridEnd.getDate()).padStart(2, "0")}`,
      period.endISO,
    ].sort()[1] as string;
    return { startISO, endISO };
  }, [view, period]);

  const sessionsQuery = useQuery({
    queryKey: ["pt-sessions", range.startISO, range.endISO],
    queryFn: () => fetchSessionsBetween(range.startISO, range.endISO),
  });

  const sessions = sessionsQuery.data ?? [];
  const trainedDates = useMemo(() => new Set(sessions.map((s) => s.session_date)), [sessions]);
  const selectedSession = sessions.find((s) => s.session_date === selectedDate) ?? null;

  const periodCount = sessions.filter(
    (s) => s.session_date >= period.startISO && s.session_date <= period.endISO,
  ).length;
  const remaining = perPeriod - periodCount;
  const progress = Math.min(100, Math.round((periodCount / perPeriod) * 100));

  const createMutation = useMutation({
    mutationFn: createSession,
    onSuccess: (created) => {
      setSelectedDate(created.session_date);
      queryClient.invalidateQueries({ queryKey: ["pt-sessions"] });
    },
    onError: () => toast.error("Couldn't save this PT day. Please try again."),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSession,
    onSuccess: () => {
      setSelectedDate(null);
      setPendingRemove(null);
      queryClient.invalidateQueries({ queryKey: ["pt-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["pt-exercise-history"] });
      queryClient.invalidateQueries({ queryKey: ["pt-muscle-balance"] });
    },
    onError: () => toast.error("Couldn't remove this PT session. Please try again."),
  });

  async function requestRemove(session: PtSession) {
    const exercises = await fetchExercises(session.id);
    const hasDetails =
      exercises.length > 0 || !!session.session_note?.trim() || !!session.session_type;
    if (hasDetails) {
      setPendingRemove(session);
    } else {
      deleteMutation.mutate(session.id);
    }
  }

  function onSelectDate(dateISO: string) {
    const existing = sessions.find((s) => s.session_date === dateISO);
    if (!existing) {
      setSelectedDate(dateISO);
      createMutation.mutate(dateISO);
      return;
    }
    if (selectedDate === dateISO) {
      void requestRemove(existing);
      return;
    }
    setSelectedDate(dateISO);
  }

  return (
    <>
      <PageHeader
        icon={<Dumbbell className="size-5" />}
        title="Workout diary"
        subtitle="paid to suffer..."
      />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-3.5">
        <div className="space-y-3">
          <Card>
            <CardTitle action={
              !editingStartDay && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!settingsQuery.data}
                  onClick={() => {
                    setStartDayDraft(String(startDay));
                    setEditingStartDay(true);
                  }}
                >
                  <Pencil /> Edit start day
                </Button>
              )
            }>Current period</CardTitle>
            {editingStartDay && (
              <form
                className="mb-3 rounded-xl bg-lavender-faint p-2.5"
                onSubmit={(event) => {
                  event.preventDefault();
                  startDayMutation.mutate(Number(startDayDraft));
                }}
              >
                <FieldLabel htmlFor="cycle-start-day">Period start day</FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="cycle-start-day"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={28}
                    step={1}
                    required
                    className="w-20"
                    value={startDayDraft}
                    onChange={(event) => setStartDayDraft(event.target.value)}
                    disabled={startDayMutation.isPending}
                    autoFocus
                  />
                  <Button type="submit" size="sm" disabled={startDayMutation.isPending}>
                    {startDayMutation.isPending ? "Saving…" : "Save"}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" disabled={startDayMutation.isPending} onClick={() => setEditingStartDay(false)}>
                    Cancel
                  </Button>
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Day of each month (1–28). Updates this cycle and future cycles; saved workouts stay unchanged.
                </p>
              </form>
            )}
            {settingsQuery.isLoading || sessionsQuery.isLoading ? (
              <Skeleton className="h-24" />
            ) : (
              <>
                <p className="text-base font-semibold sm:text-lg">
                  {formatDateShort(period.startISO)} – {formatDateShort(period.endISO)}
                </p>
                <p className="mt-1 text-xl font-semibold text-primary">
                  {periodCount} / {perPeriod}
                  <span className="ml-2 text-sm font-semibold text-muted-foreground">sessions</span>
                </p>
                <div
                  className="mt-3 h-2 w-full overflow-hidden rounded-full bg-lavender-soft"
                  role="progressbar"
                  aria-valuenow={periodCount}
                  aria-valuemin={0}
                  aria-valuemax={perPeriod}
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-muted-foreground">
                    {remaining >= 0
                      ? `${remaining} session${remaining === 1 ? "" : "s"} remaining`
                      : `${Math.abs(remaining)} session${Math.abs(remaining) === 1 ? "" : "s"} over package`}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {daysLeft(period.endISO)} days left
                  </span>
                </div>
              </>
            )}
          </Card>

          <Card>
            <PtCalendar
              year={view.year}
              month={view.month}
              onMonthChange={(year, month) => setView({ year, month })}
              trainedDates={trainedDates}
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
              periodStartISO={period.startISO}
              periodEndISO={period.endISO}
              busyDate={createMutation.isPending ? createMutation.variables ?? null : null}
            />
          </Card>

        </div>

        <MuscleBalance cycle={period} className="lg:col-span-2 lg:row-start-2" />

        <PersonalRecords className="lg:col-span-2 lg:row-start-3" />

        <Card className="lg:col-start-2 lg:row-start-1 lg:self-start">
          <CardTitle>Session details</CardTitle>
          {selectedSession ? (
            <SessionDetails
              session={selectedSession}
              onRemoveSession={() => void requestRemove(selectedSession)}
            />
          ) : (
            <p className="rounded-2xl border border-dashed border-border bg-lavender-faint/40 px-4 py-8 text-center text-sm text-muted-foreground">
              Select a completed training day to view or add workout details.
            </p>
          )}
        </Card>
      </div>

      <AlertDialog open={!!pendingRemove} onOpenChange={(open) => !open && setPendingRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this PT session?</AlertDialogTitle>
            <AlertDialogDescription>
              The workout details saved for{" "}
              {pendingRemove ? formatDateShort(pendingRemove.session_date) : ""} will also be
              deleted. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => pendingRemove && deleteMutation.mutate(pendingRemove.id)}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
