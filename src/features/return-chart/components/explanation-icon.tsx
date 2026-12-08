import type { ControlIcon } from "@/features/return-chart/lib/explanation-view";

const paths = {
  spinner: "M21 12a9 9 0 1 1-9-9",
  check: "m5 12 4 4L19 6",
  warning: "M12 3 2 21h20L12 3Zm0 7v4m0 3v.01",
  stop: "M6 6h12v12H6Z",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6m0-10v.01",
  down: "M12 4v16m-5-5 5 5 5-5",
  sparkle: "M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z",
  retry: "M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6",
} satisfies Record<Exclude<ControlIcon, null> | "info" | "down" | "sparkle" | "retry", string>;

export function ExplanationIcon({ name, size = 16 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={name === "spinner" ? "shrink-0 motion-safe:animate-spin" : "shrink-0"}
    >
      <path d={paths[name]} />
    </svg>
  );
}
