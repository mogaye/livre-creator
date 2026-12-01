/// <reference types="vite/client" />

declare module '*.css' {
  const src: Record<string, string>;
  export default src;
}
