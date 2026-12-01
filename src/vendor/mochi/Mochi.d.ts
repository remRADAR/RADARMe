/**
 * Type surface for the vendored Mochi figure.
 *
 * The component is a compiled Framer module; this declares only the props we
 * actually pass, so the wrapper stays type-checked without pretending to model
 * the whole component.
 */

import type { ComponentType } from "react";

export interface MochiMotionProps {
  follow?: number;
  bounce?: number;
  range?: number;
  sleep?: number;
  blink?: boolean;
  glances?: boolean;
  tap?: boolean;
  scroll?: boolean;
  entrance?: "off" | "hop" | "wake";
}

export interface MochiStylingProps {
  shadow?: boolean;
  align?: "center" | "left" | "right";
  eyeColor?: string;
}

export interface MochiOutfitProps {
  season?: "off" | "auto" | "christmas";
  color?: string;
  accent?: string;
  snow?: boolean;
}

export interface MochiLabelsProps {
  altText?: string;
}

export interface MochiProps {
  shape?: "cube" | "pill" | "hex" | "sphere";
  eyes?: "capsule" | "slant" | "dot" | "square";
  material?: "matte" | "satin" | "gloss";
  fill?: string;
  mood?: "auto" | "watching" | "asleep" | "happy" | "wobbling";
  hold?: number;
  zzz?: boolean;
  showControls?: boolean;
  motion?: MochiMotionProps;
  styling?: MochiStylingProps;
  outfit?: MochiOutfitProps;
  labels?: MochiLabelsProps;
  style?: React.CSSProperties;
}

declare const Mochi: ComponentType<MochiProps>;
export default Mochi;

/**
 * Runtime loader for the figure. The module is fetched from its CDN URL in the
 * browser, so the resolved value is typed loosely on purpose: we only ever hand
 * it to `createElement`.
 */
export declare const MOCHI_URL: string;
export declare function loadMochi(): Promise<ComponentType<Record<string, unknown>>>;
