/**
 * RADARMe — local `framer` shim
 * =============================
 *
 * The Mochi figure is a Framer component. It imports four things from the
 * `framer` package: `addPropertyControls`, `ControlType`, `RenderTarget` and
 * `useIsStaticRenderer`.
 *
 * RADARMe is not a Framer site, so this module provides exactly those four
 * exports with the same shapes. Nothing else from Framer is needed — the
 * component's rendering, WebGL and interaction code is entirely its own.
 *
 * `addPropertyControls` is a no-op here: it only registers editor controls in
 * the Framer canvas. The component's defaults are already baked into its
 * destructured props, so it renders correctly without it.
 *
 * `RenderTarget.current()` returns `canvas` so the component takes its live
 * WebGL path rather than the static SVG fallback.
 */

export const ControlType = {
  Boolean: "boolean",
  Color: "color",
  Enum: "enum",
  Number: "number",
  Object: "object",
  String: "string",
  Array: "array",
  File: "file",
  Image: "image",
  ComponentInstance: "componentInstance",
  Transition: "transition",
  FusedNumber: "fusedNumber",
  Padding: "padding",
  BorderRadius: "borderRadius",
  BoxShadow: "boxShadow",
  Font: "font",
  Date: "date",
  Link: "link",
  RichText: "richText",
  ResponsiveImage: "responsiveImage",
  Cursor: "cursor",
  EventHandler: "eventHandler",
} as const;

export const RenderTarget = {
  canvas: "canvas",
  export: "export",
  preview: "preview",
  thumbnail: "thumbnail",
  current: () => "canvas" as const,
};

/** No-op: property controls only exist inside the Framer editor. */
export function addPropertyControls(_component: unknown, _controls?: unknown): void {
  /* no-op outside Framer */
}

/** RADARMe always renders live, never as a static export. */
export function useIsStaticRenderer(): boolean {
  return false;
}

export default { ControlType, RenderTarget, addPropertyControls, useIsStaticRenderer };
