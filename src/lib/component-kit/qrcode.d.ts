declare module "qrcode" {
  export function toDataURL(text: string, options?: { margin?: number; width?: number }): Promise<string>;
  /** Synchronous: the QR symbol for `text`; `modules.data[row * size + col]` is 1 for a dark module. */
  export function create(text: string, options?: { errorCorrectionLevel?: "L" | "M" | "Q" | "H" }): {
    modules: { size: number; data: Uint8Array };
  };
}
