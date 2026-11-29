// Screenshot scenes: ?shot=cover|collapse|vehicle|toolbar stages a deterministic scene
// from the real game code, steps the physics forward a fixed number of steps, and freezes
// it — so each screenshot is a real render of the game, not a mock-up.
import { buildBridgeScene, buildCollapseScene, buildVehicleScene, buildToolbarScene } from './levels.js';

const STEPS = { cover: 200, collapse: 60, vehicle: 45, toolbar: 120 };

export function stageShot(game, name) {
  const scene = name in STEPS ? name : 'cover';
  let refs;
  if (scene === 'cover') refs = buildBridgeScene(game.world);
  else if (scene === 'collapse') refs = buildCollapseScene(game.world);
  else if (scene === 'vehicle') refs = buildVehicleScene(game.world);
  else refs = buildToolbarScene(game.world);
  game.refs = refs;
  game.challengeId = scene === 'cover' ? 'bridge' : scene === 'collapse' ? 'topple' : 'sandbox';
  game.challengeIndex = scene === 'cover' ? 0 : scene === 'collapse' ? 1 : 3;
  game.setTool(scene === 'toolbar' ? 'beam' : 'grab');
  game.paused = false;
  game.shotMode = true;
  const steps = STEPS[scene];
  for (let i = 0; i < steps; i++) game.world.step();
  game.elapsed = steps / 60;
  game.paused = true;
  game.updateHud();
  return scene;
}
