/**
 * The browser Platform and the validated config, handed to every route.
 *
 * Roadmap: R5.01
 */
import type { PennyConfig, Platform } from '@penny/core';
import { createContext, useContext } from 'react';

export interface AppDeps {
  platform: Platform;
  config: PennyConfig;
}

export const AppContext = createContext<AppDeps | null>(null);

export function useApp(): AppDeps {
  const deps = useContext(AppContext);
  if (deps === null) throw new Error('useApp() outside <AppContext>');
  return deps;
}
