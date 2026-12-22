import type { FoldState } from "./tree.ts";

/** Shared by rows, the filter counts and collapsed subthread summaries. */
export const statusLook = {
  input:   { label: "Cần trả lời", color: "light-dark(#8a4800, #fcd34d)" },
  error:   { label: "Lỗi",        color: "light-dark(#b91c1c, #ff8585)" },
  running: { label: "Đang chạy",  color: "light-dark(#995d00, #f1bc59)" },
  waiting: { label: "Đang chờ",   color: "var(--muted-foreground)" },
  unread:  { label: "Chưa đọc",   color: "light-dark(#008562, #34d399)" },
  done:    { label: "Đã xong",    color: "light-dark(#478363, #63ae8d)" },
} satisfies Record<FoldState, { label: string; color: string }>;
