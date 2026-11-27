// Copies the face-api model weights into client/public/models so the app works offline.
// Run once after installing client dependencies: npm --prefix client run models
import { copyFile, mkdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const MODEL_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'models');
const SOURCE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '@vladmandic', 'face-api', 'model');

const files = [
  'tiny_face_detector_model-weights_manifest.json',
  'tiny_face_detector_model.bin',
  'face_landmark_68_model-weights_manifest.json',
  'face_landmark_68_model.bin',
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model.bin',
];

const run = async () => {
  await mkdir(MODEL_DIR, { recursive: true });
  for (const f of files) {
    await copyFile(join(SOURCE_DIR, f), join(MODEL_DIR, f));
    console.log(`✓ ${f}`);
  }
  console.log('Models downloaded to client/public/models');
};
run().catch((e) => { console.error(e.message); process.exit(1); });
