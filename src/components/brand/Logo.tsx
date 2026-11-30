import { cn } from "@/lib/utils";

type Props = {
  className?: string;
  size?: number;
  showWordmark?: boolean;
  animated?: boolean;
};

/**
 * Circular STAY AKTIV brand emblem replacing all previous RADARMe text & icon marks.
 */
export function Logo({ className, size = 44, animated = false }: Props) {
  return (
    <div className={cn("inline-flex items-center justify-center", className)}>
      <RadarMark size={size} animated={animated} />
    </div>
  );
}

export function RadarMark({ size = 44, animated = false }: { size?: number; animated?: boolean }) {
  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center select-none",
        animated && "studio-logo-float",
      )}
      style={{ width: size, height: size }}
    >
      <img
        src="/icons/stay-aktiv-logo.png"
        alt="STAY AKTIV"
        width={size}
        height={size}
        draggable={false}
        className="h-full w-full object-contain select-none"
      />
    </span>
  );
}
