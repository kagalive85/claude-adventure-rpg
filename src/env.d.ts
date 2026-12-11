/// <reference types="vite/client" />
declare const __APP_VERSION__: string;

/** Compiled ink story JSON (tools/vite/inkPlugin.ts). */
declare module '*.ink' {
  const json: string;
  export default json;
}
