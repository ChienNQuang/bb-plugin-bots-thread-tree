// Tailwind v4 class safelist for UI imported from `bb-plugin-thread-tree/ui`.
// `bb plugin build` does not scan `node_modules/` for Tailwind classes; this
// unimported file ensures every utility used by ThreadTreeList is emitted into
// `dist/app.css` scoped to `[data-bb-plugin=bots-thread-tree]` with 0 JS overhead.
/*
  -m-1 -mb-1 -mb-2 -ml-1 -translate-y-1/2 [&_*]:animate-none! [&_svg]:size-3 [--row-base:color-mix(in_oklab,var(--attention)_14%,var(--sidebar))]
  [--row-fade:color-mix(in_oklab,var(--sidebar-accent)_60%,var(--row-base,var(--sidebar)))] [--row-fade:var(--sidebar-accent)] [@media(hover:none)]:bg-none [@media(hover:none)]:opacity-100 [@media(hover:none)]:opacity-60 [@media(hover:none)]:p-0 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:static
  [background:linear-gradient(to_right,transparent,var(--row-base,var(--sidebar))_20px)] [background:linear-gradient(to_right,transparent,var(--row-fade))] [fill-opacity:0.14] [fill-opacity:0.3] [transform-box:view-box] [transform:skewX(-20deg)_scaleY(0.62)] [transform:skewX(4deg)] [transform:translateY(4px)]
  [transition:opacity_75ms_ease-out,rotate_150ms_cubic-bezier(0.4,0,0.2,1)] absolute animate-none! animate-spin bg-[var(--row-base)] bg-[var(--row-fade)] bg-amber-500/15 bg-attention
  bg-blue-500 bg-blue-500/40 bg-border bg-border/40 bg-current/10 bg-destructive bg-destructive/10 bg-green-500/15
  bg-muted-foreground/40 bg-orange-500/15 bg-popover bg-red-500/15 bg-sidebar bg-sidebar-accent bg-sidebar-accent/60 bg-sidebar-foreground/10
  bg-sidebar-foreground/20 bg-subtle-foreground bg-success bg-transparent block blur border border-[color-mix(in_oklab,var(--attention)_25%,transparent)]
  border-b border-border border-dashed border-destructive/40 border-l border-sidebar-border border-sidebar-foreground/20 border-sidebar-foreground/25
  border-sidebar-ring border-t collapse container contents cursor-default cursor-pointer dark:text-amber-400
  dark:text-blue-400 dark:text-green-400 dark:text-orange-400 dark:text-red-400 dark:text-red-400/90 data-[disabled]:opacity-50 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground
  data-[keyboard-focus]:bg-sidebar-accent/60 data-[menu-open]:[&>*]:pointer-events-auto data-[menu-open]:bg-sidebar-accent/60 data-[menu-open]:opacity-100 data-[state=open]:bg-sidebar-accent data-[state=open]:opacity-100 disabled:opacity-50 disabled:opacity-60
  duration-200 duration-75 ease-[cubic-bezier(0.3,1.35,0.6,1)] ease-out empty:hidden fill-current filter fixed
  flex flex-1 flex-col flow-root focus-visible:bg-accent focus-visible:bg-sidebar-accent focus-visible:border-sidebar-ring focus-visible:opacity-100
  focus-visible:ring-1 focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-sidebar-ring/30 focus-visible:underline focus-within:[&>*]:pointer-events-auto focus-within:opacity-100 font-medium
  font-normal font-sans font-semibold gap-0.5 gap-1 gap-1.5 gap-2 gap-3
  gap-[7px] group-data-[keyboard-focus]/row:invisible group-data-[keyboard-focus]/row:opacity-100 group-data-[keyboard-focus]/row:visible group-data-[menu-open]/actions:opacity-100 group-data-[menu-open]/row:opacity-100 group-data-[menu-open]/row:visible group-disabled/stop:flex
  group-disabled/stop:hidden group-focus-visible/stop:block group-focus-visible/stop:hidden group-focus-visible/toggle:block group-focus-visible/toggle:hidden group-focus-within/actions:opacity-100 group-hover/header:[&>*]:pointer-events-auto group-hover/header:opacity-100
  group-hover/row:block group-hover/row:hidden group-hover/row:invisible group-hover/row:opacity-100 group-hover/row:visible group-hover/stop:block group-hover/stop:hidden h-1
  h-5 h-6 h-7 h-8 h-[26px] h-full h-px hidden
  hover:bg-accent hover:bg-destructive/10 hover:bg-destructive/20 hover:bg-sidebar-accent hover:bg-sidebar-accent/60 hover:bg-sidebar-foreground/10 hover:border-sidebar-ring/60 hover:brightness-125
  hover:text-popover-foreground hover:text-sidebar-foreground hover:text-sidebar-foreground/80 hover:underline inline inline-block inline-flex inset-y-0
  inset-y-2 invisible items-center items-end items-start justify-between justify-center leading-3.5
  leading-4 leading-none left-0 max-h-80 max-h-[var(--radix-hover-card-content-available-height)] max-h-[var(--radix-popover-content-available-height)] max-w-56 max-w-[30%]
  max-w-[var(--radix-hover-card-content-available-width)] max-w-[var(--radix-popover-content-available-width)] max-w-fit min-h-0 min-w-0 min-w-36 min-w-44 min-w-5
  min-w-56 min-w-8 ml-[26px] ml-auto motion-reduce:[&_*]:animate-none! motion-reduce:animate-none! motion-reduce:transition-none motion-safe:animate-pulse
  motion-safe:animate-spin mt-0.5 mt-1.5 mx-1.5 my-1 opacity-0 opacity-40 opacity-60
  origin-[2px_20px] outline-none overflow-hidden overflow-visible overflow-y-auto p-0.5 p-1 p-2
  p-[3px] paused pb-1 pb-1.5 pb-3 pl-1 pl-1.5 pl-2
  pl-6 pl-7 placeholder:text-sidebar-foreground/60 pointer-events-auto pointer-events-none pr-0.5 pr-1.5 pr-2
  pt-0.5 pt-1 px-1 px-1.5 px-2 px-2.5 px-3 py-0.5
  py-1 py-1.5 py-2 relative resize right-0 right-full ring-2
  ring-sidebar-ring/30 rotate-90 rounded rounded-[5px] rounded-[9px] rounded-bl-md rounded-full rounded-lg
  rounded-md rounded-r-md running select-none self-start self-stretch shadow-md shadow-sm
  shrink shrink-0 size-1 size-1.5 size-2 size-3 size-3.5 size-4
  size-5 size-6 size-8 size-[18px] size-[7px] sr-only tabular-nums text-2xs
  text-[10px] text-[11px] text-amber-600 text-blue-600 text-center text-destructive text-green-600 text-left
  text-muted-foreground text-orange-600 text-popover-foreground text-red-600 text-red-600/90 text-sidebar-accent-foreground text-sidebar-foreground text-sidebar-foreground/35
  text-sidebar-foreground/40 text-sidebar-foreground/45 text-sidebar-foreground/50 text-sidebar-foreground/55 text-sidebar-foreground/60 text-sidebar-foreground/70 text-sidebar-foreground/80 text-sidebar-foreground/90
  text-sm text-xs top-0 top-1/2 transform transition-[opacity,visibility] transition-[transform,fill-opacity] transition-colors
  transition-none transition-opacity transition-transform truncate underline-offset-2 visible w-0.5 w-10
  w-3.5 w-6 w-80 w-fit w-full whitespace-nowrap z-10 z-50
  z-[1]
*/
export {};
