declare module 'libheif-js/libheif-wasm/libheif-bundle.mjs' {
  export interface LibHeifImage {
    get_width(): number;
    get_height(): number;
    display(
      imageData: { data: Uint8ClampedArray; width: number; height: number },
      callback: (displayData: { data: Uint8ClampedArray; width: number; height: number } | null) => void,
    ): void;
    free?: () => void;
  }

  export interface LibHeifDecoder {
    decode(data: Uint8Array | ArrayBuffer): LibHeifImage[];
  }

  export interface LibHeifModule {
    HeifDecoder: new () => LibHeifDecoder;
  }

  const factory: () => LibHeifModule;
  export default factory;
}
