import { experimental_ThreadStatusGlyph as ThreadStatusGlyph, type PluginSidebarThreadIndicator, type PluginSidebarThreadRowStatus } from "@get-bb/plugin-sdk/app";
import { cn } from "@/lib/utils";
import { useStill } from "./motion";
import { statusLook } from "./statusLook";
import { glyphMotionClass, type RowGlyph } from "./statusGlyph";
import type { FoldState } from "./tree";

/** Quiet, not empty: a blank glyph slot reads as a hole between the tree guide and the title. */
function IdleDot({ className }: { className?: string }) {
  return (
    <span aria-hidden data-status-glyph="idle" className={cn("flex items-center justify-center", className)}>
      <span className="size-1 rounded-full bg-subtle-foreground" />
    </span>
  );
}

const marks = {
  running: <><circle cx="12" cy="12" r="8" opacity=".23" /><path d="M12 4a8 8 0 0 1 8 8" /></>,
  input: <path strokeWidth="3" d="M6.8 7.5a5.2 4.7 0 1 1 8.1 3.9C13 12.6 12 13 12 15m0 5v.1" />,
  done: <circle cx="12" cy="12" r="5" fill="currentColor" stroke="none" />,
  unread: (
    <>
      <circle cx="12" cy="12" r="9.25" strokeWidth="2.5" />
      <circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none" />
    </>
  ),
  waiting: <circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none" />,
  error: <circle cx="12" cy="12" r="6" fill="currentColor" stroke="none" />,
} satisfies Record<FoldState, React.ReactNode>;

/** Use one symbol per state in the tree, filters and folded summaries. */
export function RollupGlyph({ state, className, live = false, muted = false }: {
  state: FoldState;
  className?: string;
  live?: boolean;
  muted?: boolean;
}) {
  const still = useStill();
  return (
    <svg
      aria-hidden
      data-thread-state={state}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-3.5 shrink-0", live && state === "running" && !still && "motion-safe:animate-spin", className)}
      style={{ color: muted ? undefined : statusLook[state].color }}
    >
      {marks[state]}
    </svg>
  );
}

/** Preserve bb's specialised draft, goal and extension glyphs. */
export function RowStatusGlyph({ glyph, state, symbol, tint }: {
  glyph: RowGlyph<PluginSidebarThreadRowStatus>;
  state: FoldState;
  symbol?: string;
  tint: string;
}) {
  const still = useStill();
  if (!glyph.rowStatus && !["draft", "working-draft", "goal"].includes(glyph.indicator)) {
    if (state === "done" && symbol) {
      return (
        <svg aria-hidden data-thread-state="done" className="size-4 shrink-0" viewBox="0 0 24 24">
          <path
            d={symbol}
            fillRule="evenodd"
            style={{ fill: `color-mix(in oklab, ${tint} 60%, var(--muted-foreground))` }}
          />
          <circle cx="17.75" cy="17.75" r="5.25" stroke="var(--sidebar)" strokeWidth="2" fill={statusLook.done.color} />
        </svg>
      );
    }
    return <RollupGlyph state={state} live className="size-4" />;
  }
  return (
    <span aria-hidden data-status-glyph={glyph.indicator} className={cn("flex size-4 items-center justify-center", glyphMotionClass(still))}>
      <ThreadStatusGlyph indicator={glyph.indicator} rowStatus={glyph.rowStatus} size="compact" />
    </span>
  );
}

/** bb's glyph for `indicator` at count size, held still. */
export function StillGlyph({ indicator, className }: { indicator: PluginSidebarThreadIndicator; className?: string }) {
  if (indicator === "none") return <IdleDot className={cn("size-3.5 shrink-0", className)} />;
  return (
    <span aria-hidden className={cn("flex size-3.5 shrink-0 items-center justify-center [&_svg]:size-3", glyphMotionClass(true), className)}>
      <ThreadStatusGlyph indicator={indicator} size="compact" />
    </span>
  );
}
