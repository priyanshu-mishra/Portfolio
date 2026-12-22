'use client';

import { useEffect } from 'react';
import { emit, live, type RoomShape, type World } from '@/components/stage/bridge';

/**
 * An inner route's scene intent: which world's colours apply and which shape the stage
 * holds in the quiet strip. Writes to the bridge only; no three.js here.
 */
export function RoomIntent({ world, shape, proj = -1 }: { world: World; shape: RoomShape; proj?: number }) {
  useEffect(() => {
    document.body.dataset.world = world;
    live.world = world;
    live.roomShape = shape;
    live.proj = proj;
    if (world === 'side') { live.goalP = 3; live.sideT = 0.6; live.seen = 1; }
    if (proj >= 0) document.body.dataset.proj = String(proj);
    emit('hud');
    return () => { live.proj = -1; delete document.body.dataset.proj; };
  }, [world, shape, proj]);
  return null;
}
