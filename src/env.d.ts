/// <reference types="vite/client" />

declare module '@grove/ui' {
  import type { ComponentType, ReactNode } from 'react';
  export const WindowFrame: ComponentType<Record<string, unknown>>;
  export const Badge: ComponentType<Record<string, unknown>>;
  export const BentoHeader: ComponentType<Record<string, unknown>>;
  export const BentoStatRail: ComponentType<{ children?: ReactNode; className?: string }>;
  export const BentoStatCell: ComponentType<Record<string, unknown>>;
  export const BentoPanel: ComponentType<Record<string, unknown>>;
  export const BentoCard: ComponentType<Record<string, unknown>>;
  export function cn(...inputs: unknown[]): string;
}

interface Window {
  grove?: any;
}
