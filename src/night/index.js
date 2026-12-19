import { structureDetail } from './batch.js';
import { arcade } from './arcade.js';
import { district } from './district.js';
import { transport } from './transport.js';
import { oncoming } from './headlights.js';

export function createNight(parent, ctx = {}) {
  const lights=oncoming();
  arcade(parent, ctx, lights);
  const wind = district(parent,lights);
  const drive = transport(parent,lights);
  const detail=structureDetail(parent);
  return {
    update(t, quality, pose) {
      detail(quality);
      drive(t,quality,pose);
      wind(t);
    }
  };
}