const sharp = require('sharp');
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { prune, dedup, textureCompress, quantize, flatten, clearNodeTransform } = require('@gltf-transform/functions');

/**
 * Hậu xử lý GLB do Pixal3D/ComfyUI xuất: đặt vật đứng trên mặt phẳng y = 0, tâm ở trục y,
 * đổi tỉ lệ theo chiều cao thật (nếu có), nén texture sang WebP (≤ 2048 px) và lượng tử hóa đỉnh
 * (KHR_mesh_quantization) để tệp nhẹ cho web mà `<model-viewer>` vẫn đọc được không cần bộ giải mã ngoài.
 */

const MAX_TEXTURE_EDGE = 2048;

function postprocessError(message) {
  const err = new Error(message);
  err.userMessage = message;
  return err;
}

/**
 * @param {{ glbPath: string, heightCm?: number|null }} input
 * @returns {Promise<Buffer>} GLB tự chứa.
 */
async function postprocessScan({ glbPath, heightCm }) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ sharp });
  const doc = await io.read(glbPath);
  // Gộp phép biến đổi của node (ví dụ xoay Z-up → Y-up) vào đỉnh để đo khung bao trong hệ thế giới.
  await doc.transform(flatten());
  for (const node of doc.getRoot().listNodes()) {
    if (node.getMesh()) clearNodeTransform(node);
  }
  const prims = doc.getRoot().listMeshes().flatMap((mesh) => mesh.listPrimitives())
    .filter((prim) => prim.getAttribute('POSITION'));

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const prim of prims) {
    const pos = prim.getAttribute('POSITION').getArray();
    for (let i = 0; i < pos.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        if (pos[i + k] < min[k]) min[k] = pos[i + k];
        if (pos[i + k] > max[k]) max[k] = pos[i + k];
      }
    }
  }
  const height = max[1] - min[1];
  if (!(height > 0)) {
    throw postprocessError('Mô hình dựng ra không có hình học. Vui lòng chụp lại tác phẩm rõ nét hơn.');
  }

  const scale = heightCm ? (Number(heightCm) / 100) / height : 1;
  const cx = (min[0] + max[0]) / 2;
  const cz = (min[2] + max[2]) / 2;
  for (const prim of prims) {
    const accessor = prim.getAttribute('POSITION');
    const pos = accessor.getArray();
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = (pos[i] - cx) * scale;
      pos[i + 1] = (pos[i + 1] - min[1]) * scale;
      pos[i + 2] = (pos[i + 2] - cz) * scale;
    }
    accessor.setArray(pos);
  }

  await doc.transform(
    dedup(),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [MAX_TEXTURE_EDGE, MAX_TEXTURE_EDGE], quality: 88 }),
    quantize()
  );
  return Buffer.from(await io.writeBinary(doc));
}

module.exports = { postprocessScan };
