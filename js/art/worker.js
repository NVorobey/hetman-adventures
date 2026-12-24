// Фоновий потік: малює клітинки й воду, щоб гра не гальмувала під час руху.
import { paintTile } from './tile.js';
import { paintWater } from './water.js';

self.onmessage = ({ data }) => {
  if (data.kind === 'water') {
    const { base, crest } = paintWater(data);
    const images = [base.transferToImageBitmap(), crest.transferToImageBitmap()];
    self.postMessage({ key: data.key, images }, images);
  } else {
    const image = paintTile(data).transferToImageBitmap();
    self.postMessage({ key: data.key, images: [image] }, [image]);
  }
};
