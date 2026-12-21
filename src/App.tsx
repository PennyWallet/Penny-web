/**
 * Route table. One component per route (ARCHITECTURE.md §8.1).
 *
 * Roadmap: R5.01
 */
import type { ComponentType } from 'react';
import { Shell } from './components/Shell.js';
import { matchRoute, useLocation, type RoutePath } from './lib/router.js';
import { Approve } from './routes/Approve.js';
import { Devices } from './routes/Devices.js';
import { History } from './routes/History.js';
import { Home } from './routes/Home.js';
import { NotFound } from './routes/NotFound.js';
import { Onboard } from './routes/Onboard.js';
import { Pay } from './routes/Pay.js';
import { Settings } from './routes/Settings.js';

const SCREENS: Record<RoutePath, ComponentType> = {
  '/': Home,
  '/onboard': Onboard,
  '/pay': Pay,
  '/approve': Approve,
  '/devices': Devices,
  '/history': History,
  '/settings': Settings,
};

export function App() {
  const route = matchRoute(useLocation().pathname);
  const Screen = route === undefined ? NotFound : SCREENS[route];
  return (
    <Shell>
      <Screen />
    </Shell>
  );
}
