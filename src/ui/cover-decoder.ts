import { isHeicFile } from '../engine/heic';

// AVIF can advertise the generic HEIF brand mif1. Prefer the browser's native
// AVIF decoder so the first offline preview never needs the lazy HEIC bundle.
export function needsHeicDecoder(file: Pick<File, 'name' | 'type'>, header?: Uint8Array): boolean {
  if (header && header.length >= 12) {
    const fourCC = (start: number) => String.fromCharCode(...header.subarray(start, start + 4));
    if (fourCC(4) === 'ftyp') {
      const size = new DataView(header.buffer, header.byteOffset, header.byteLength).getUint32(0);
      const end = Math.min(size || header.length, header.length);
      for (let offset = 8; offset + 4 <= end; offset += 4) {
        if (offset === 12) continue; // minor version
        const brand = fourCC(offset);
        if (brand === 'avif' || brand === 'avis') return false;
      }
    }
  }
  return isHeicFile(file, header);
}
