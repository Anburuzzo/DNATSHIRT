import type { ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";

/**
 * Shared app background: soft peach-orange at the top fading through
 * light pink to light purple at the bottom. Wrap a screen's content
 * with this so future screens can reuse the same look.
 */
export const GRADIENT_COLORS = ["#FFE8D6", "#FFD6E8", "#E3D7FF"] as const;

export default function GradientBackground({ children }: { children: ReactNode }) {
  return (
    <LinearGradient
      colors={[...GRADIENT_COLORS]}
      locations={[0, 0.5, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      {children}
    </LinearGradient>
  );
}

