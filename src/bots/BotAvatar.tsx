import { useId } from "react";
import type { PluginSidebarThread } from "@get-bb/plugin-sdk/app";
import type { BotAvatar } from "./contract";
import { isBotThreadWorking } from "./conversations";

const ROUND_PATH = "M50 4A46 46 0 1 1 49.99 4Z";
const BLOB_PATH =
  "M50 4C69 2 89 13 94 32C99 51 91 76 74 89C58 101 32 96 17 82C2 68 3 43 12 25C20 9 34 6 50 4Z";
const SQUIRCLE_PATH =
  "M50 5C70 5 82 6 90 14C98 22 99 34 99 50C99 66 98 78 90 86C82 94 70 95 50 95C30 95 18 94 10 86C2 78 1 66 1 50C1 34 2 22 10 14C18 6 30 5 50 5Z";

function shapePath(shape: BotAvatar["shape"]): string {
  if (shape === "blob") return BLOB_PATH;
  if (shape === "squircle") return SQUIRCLE_PATH;
  if (shape === "capsule") return "M26 30H74A20 20 0 0 1 74 70H26A20 20 0 0 1 26 30Z";
  if (shape === "triangle") return "M50 10L90 86H10Z";
  if (shape === "hexagon") return "M50 8L86 29V71L50 92L14 71V29Z";
  if (shape === "cloud") {
    return "M18 58C10 58 8 46 18 42C16 28 32 22 42 30C48 16 72 16 80 30C94 28 98 46 88 52C96 62 88 74 74 70C66 80 38 80 28 68C16 72 12 64 18 58Z";
  }
  if (shape === "droplet") return "M50 8C76 32 80 48 80 66A30 30 0 1 1 20 66C20 48 24 32 50 8Z";
  return ROUND_PATH;
}

function eyeFitTransform(shape: BotAvatar["shape"]): string | undefined {
  if (shape === "capsule") return "translate(50 50) scale(0.82 0.92) translate(-50 -50)";
  if (shape === "triangle") return "translate(50 62) scale(0.66) translate(-50 -45)";
  if (shape === "hexagon") return "translate(50 50) scale(0.84) translate(-50 -50)";
  if (shape === "cloud") return "translate(50 56) scale(0.76) translate(-50 -45)";
  if (shape === "droplet") return "translate(50 60) scale(0.7) translate(-50 -45)";
  return undefined;
}

function Eyes({ expression }: { expression: BotAvatar["expression"] }) {
  if (expression === "happy") {
    return (
      <g className="btt-bot-eyes" fill="none" stroke="#000" strokeLinecap="round" strokeWidth="7">
        <path d="M25 46Q35 35 45 46" />
        <path d="M56 46Q66 35 76 46" />
      </g>
    );
  }
  if (expression === "focused") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <path d="M24 35L45 39L44 48L25 46Z" />
        <path d="M56 39L77 35L76 46L57 48Z" />
      </g>
    );
  }
  if (expression === "sleepy") {
    return (
      <g className="btt-bot-eyes" fill="none" stroke="#000" strokeLinecap="round" strokeWidth="6">
        <path d="M27 45H44" />
        <path d="M58 45H75" />
      </g>
    );
  }
  if (expression === "neutral") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <rect x="30" y="34" width="11" height="24" rx="5.5" />
        <rect x="59" y="34" width="11" height="24" rx="5.5" />
      </g>
    );
  }
  if (expression === "surprised") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <circle cx="35" cy="44" r="10" />
        <circle cx="65" cy="44" r="10" />
      </g>
    );
  }
  if (expression === "excited") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <ellipse cx="34" cy="40" rx="9" ry="12" transform="rotate(-8 34 40)" />
        <ellipse cx="66" cy="40" rx="9" ry="12" transform="rotate(8 66 40)" />
      </g>
    );
  }
  if (expression === "laughing") {
    return (
      <g className="btt-bot-eyes" fill="none" stroke="#000" strokeLinecap="round" strokeWidth="6">
        <path d="M24 50Q35 36 46 50" />
        <path d="M54 50Q65 36 76 50" />
      </g>
    );
  }
  if (expression === "angry") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <path d="M22 30L46 40L44 50L23 46Z" />
        <path d="M54 40L78 30L77 46L56 50Z" />
      </g>
    );
  }
  if (expression === "sad") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <path d="M24 42L45 32L44 46L25 50Z" />
        <path d="M55 32L76 42L75 50L56 46Z" />
      </g>
    );
  }
  if (expression === "scared") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <circle cx="34" cy="44" r="12" />
        <circle cx="66" cy="44" r="12" />
      </g>
    );
  }
  if (expression === "suspicious") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <rect x="28" y="34" width="12" height="22" rx="6" />
        <rect x="58" y="42" width="16" height="8" rx="4" />
      </g>
    );
  }
  if (expression === "confused") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <rect x="28" y="30" width="11" height="26" rx="5.5" transform="rotate(-18 33.5 43)" />
        <rect x="56" y="40" width="18" height="10" rx="5" transform="rotate(14 65 45)" />
      </g>
    );
  }
  if (expression === "proud") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <ellipse cx="34" cy="36" rx="8" ry="5" transform="rotate(14 34 36)" />
        <ellipse cx="66" cy="36" rx="8" ry="5" transform="rotate(-14 66 36)" />
      </g>
    );
  }
  if (expression === "shy") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <ellipse cx="30" cy="50" rx="6" ry="8" />
        <ellipse cx="58" cy="50" rx="6" ry="8" />
      </g>
    );
  }
  if (expression === "unimpressed") {
    return (
      <g className="btt-bot-eyes" fill="#000">
        <rect x="22" y="42" width="18" height="6" rx="3" />
        <rect x="52" y="42" width="18" height="6" rx="3" />
      </g>
    );
  }
  return (
    <g className="btt-bot-eyes" fill="#000">
      <rect x="29" y="31" width="13" height="28" rx="6.5" transform="rotate(-14 35.5 45)" />
      <rect x="58" y="29" width="12" height="25" rx="6" transform="rotate(8 64 41.5)" />
    </g>
  );
}

export function BotIcon({
  avatar,
  size = 24,
  label,
  working = false,
  selected = false,
}: {
  avatar: BotAvatar;
  size?: number;
  label?: string;
  working?: boolean;
  selected?: boolean;
}) {
  const id = useId().replaceAll(":", "");
  const path = shapePath(avatar.shape);
  const fit = eyeFitTransform(avatar.shape);
  const eyes = fit ? (
    <g transform={fit}>
      <Eyes expression={avatar.expression} />
    </g>
  ) : (
    <Eyes expression={avatar.expression} />
  );

  return (
    <svg
      className={`btt-bot-avatar btt-bot-motion-${avatar.motion} ${working ? "btt-bot-working" : ""}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle
        className="btt-bot-work-ring"
        cx="50"
        cy="50"
        r="47"
        fill="none"
        stroke={avatar.color}
        strokeWidth="3"
      />
      {selected ? (
        <>
          <path d={path} fill={avatar.color} stroke="#0a0a0c" strokeWidth="3.5" strokeLinejoin="round" />
          {eyes}
        </>
      ) : (
        <>
          <mask id={`btt-bot-eyes-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            <path d={path} fill="#fff" />
            {eyes}
          </mask>
          <path d={path} fill={avatar.color} mask={`url(#btt-bot-eyes-${id})`} />
        </>
      )}
    </svg>
  );
}

export function botConversationStatus(thread: PluginSidebarThread) {
  const state =
    thread.hasPendingInteraction ||
    thread.indicator === "waiting-for-input" ||
    thread.runtimeStatus === "waiting-for-host"
      ? "waiting"
      : isBotThreadWorking(thread)
        ? "working"
        : thread.indicator === "unread-error" || thread.indicator === "queued-failed"
          ? "error"
          : thread.indicator === "queued-waiting"
            ? "waiting"
            : thread.indicator === "draft"
              ? "draft"
              : thread.indicator === "none" || thread.indicator === "unread-success"
                ? "done"
                : "unknown";
  const label =
    {
      waiting: "Waiting for input",
      working: "Working",
      error: "Finished with an error",
      draft: "Draft",
      done: "Done",
      unknown: "Conversation status unavailable",
    }[state] + (thread.isUnread ? " — unread" : "");
  return { state, label };
}

export function BotConversationStatusIcon({ thread }: { thread: PluginSidebarThread }) {
  const { state, label } = botConversationStatus(thread);
  return (
    <svg
      className={`btt-conv-status btt-conv-status-${state}`}
      data-unread={thread.isUnread}
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
      {state === "working" ? (
        <>
          <circle cx="8" cy="8" r="5.5" opacity="0.2" />
          <path d="M8 2.5A5.5 5.5 0 0 1 13.5 8" />
        </>
      ) : null}
      {state === "done" ? <circle cx="8" cy="8" r={thread.isUnread ? 3 : 2} fill="currentColor" stroke="none" /> : null}
      {state === "error" ? (
        <>
          <circle cx="8" cy="8" r="5.5" />
          <path d="m6 6 4 4m0-4-4 4" />
        </>
      ) : null}
      {state === "waiting" ? (
        <>
          <circle cx="8" cy="8" r="5.5" />
          <path d="M6.3 6v4M9.7 6v4" />
        </>
      ) : null}
      {state === "draft" ? <path d="m3 10 7-7 3 3-7 7H3v-3Zm5-5 3 3" /> : null}
      {state === "unknown" ? <circle cx="8" cy="8" r="3" /> : null}
    </svg>
  );
}

function UnreadBadge({ error, alongsideActivity = false }: { error: boolean; alongsideActivity?: boolean }) {
  const label = error ? "Finished conversation has an unread error" : "Finished conversation is unread";
  return (
    <span
      className={`btt-bot-done-badge ${error ? "btt-bot-done-badge-error" : ""}`}
      data-with-activity={alongsideActivity}
      role="img"
      aria-label={label}
      title={label}
    >
      {error ? (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M6 2.5v4M6 9h.01" />
        </svg>
      ) : null}
    </span>
  );
}

export function BotActivityBadge({
  threads,
  mainThreadId,
}: {
  threads: readonly PluginSidebarThread[];
  mainThreadId: string | null;
}) {
  const visible = threads.filter((thread) => !thread.isArchived);
  const main = visible.find((thread) => thread.id === mainThreadId);
  const mainStatus = main ? botConversationStatus(main) : null;
  const otherWorking = visible.filter(
    (thread) => thread.id !== mainThreadId && botConversationStatus(thread).state === "working",
  );
  const unreadError = visible.some(
    (thread) => thread.isUnread && botConversationStatus(thread).state === "error",
  );
  const unreadDone = visible.some(
    (thread) => thread.isUnread && ["done", "error"].includes(botConversationStatus(thread).state),
  );
  const active =
    mainStatus?.state === "working" || mainStatus?.state === "waiting" || otherWorking.length > 0;
  if (!active) return unreadDone ? <UnreadBadge error={unreadError} /> : null;

  const mainLabel = mainStatus ? `First conversation: ${mainStatus.label}` : "First conversation unavailable";
  const otherLabel = otherWorking.length
    ? `${otherWorking.length} other conversation${otherWorking.length === 1 ? "" : "s"} working`
    : "";
  const label = [mainLabel, otherLabel].filter(Boolean).join("; ");
  const overflow = otherWorking.length > 3;
  const dotCount = overflow ? 2 : otherWorking.length;

  return (
    <>
      <span className="btt-bot-activity-badge" role="img" aria-label={label} title={label}>
        {Array.from({ length: dotCount }, (_, index) => (
          <span key={index} className="btt-bot-other-dot" aria-hidden="true" />
        ))}
        {overflow ? (
          <span className="btt-bot-other-overflow" aria-hidden="true">
            +
          </span>
        ) : null}
        {main ? (
          <span className="btt-bot-main-activity" data-state={mainStatus?.state} aria-hidden="true">
            <BotConversationStatusIcon thread={main} />
          </span>
        ) : null}
      </span>
      {unreadError && mainStatus?.state !== "error" ? <UnreadBadge error alongsideActivity /> : null}
    </>
  );
}
