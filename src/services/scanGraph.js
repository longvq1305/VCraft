/**
 * Đồ thị ComfyUI (định dạng API) dựng mô hình 3D bằng Pixal3D đa góc nhìn (TencentARC/Pixal3D, MIT,
 * chạy bằng node có sẵn trong ComfyUI ≥ 0.47). Chuyển từ mẫu chính thức `3d_pixal3d_multi_views.json`
 * của Comfy-Org/workflow_templates: bỏ các node xem trước, nối thẳng ảnh từng góc vào bước tách nền.
 */

/** Thứ tự góc nhìn theo quy ước của Pixal3DMultiViewConditioning (phương vị 0/90/180/270°). */
const VIEW_NAMES = ['front', 'left', 'back', 'right'];

/** Tên tệp trọng số đặt trong ComfyUI/models. */
const MODEL_FILES = {
  diffusion: 'pixal3d_multiview_int8_convrot.safetensors',
  shapeVae: 'trellis_2_shape_vae_bf16.safetensors',
  textureVae: 'trellis_2_texture_vae_bf16.safetensors',
  clipVision: 'dino_v3_L_naf_fp32.safetensors',
  backgroundRemoval: 'birefnet.safetensors'
};

/** Thư mục con của ComfyUI/models chứa từng tệp trọng số. */
const MODEL_DIRS = {
  diffusion: 'diffusion_models',
  shapeVae: 'vae',
  textureVae: 'vae',
  clipVision: 'clip_vision',
  backgroundRemoval: 'background_removal'
};

/**
 * Giai đoạn và thời gian ước lượng (giây, đo trên Quadro RTX 5000 16 GB, Turing: Pixal3D tính fp32 vì
 * GPU này không có bf16) của từng node. Dùng để quy tiến độ job theo thời gian thực tế; KSampler còn báo
 * tiến độ từng bước. Node không có trong bảng (bộ nạp mô hình, node phụ) tính 1 giây vào giai đoạn hiện tại.
 * ComfyUI chạy nhánh lưới (remesh…bake AO) TRƯỚC nhánh lấy mẫu màu, nên thứ tự giai đoạn là
 * segment → structure → shape → mesh → texture.
 */
const NODE_PLAN = {
  load: ['segment', 0.5],
  segment: ['segment', 4],
  crop: ['segment', 0.6],
  conditioning: ['segment', 70],
  structure: ['structure', 140],
  structure_voxel: ['structure', 4],
  shape_stage: ['shape', 2],
  shape: ['shape', 68],
  upsample: ['shape', 6],
  shape_hr: ['shape', 384],
  shape_decode: ['shape', 8],
  remesh: ['mesh', 15],
  decimate: ['mesh', 3],
  smooth: ['mesh', 1],
  unwrap: ['mesh', 10],
  bake_normal: ['mesh', 15],
  bake_ao: ['mesh', 5],
  texture_stage: ['texture', 5],
  texture: ['texture', 217],
  texture_decode: ['texture', 8],
  bake_color: ['texture', 20],
  glb: ['texture', 3]
};
/** Lấy mẫu màu ở độ phân giải 512 (chế độ standard) nhanh hơn ~7 lần so với 1024. */
const STANDARD_TEXTURE_COST = 31;

/**
 * @param {{
 *   views: Partial<Record<'front'|'left'|'back'|'right', string>>,
 *   detail?: 'high'|'standard',
 *   seed?: number,
 *   fov?: number,
 *   faces?: number,
 *   textureSize?: number,
 *   prefix?: string
 * }} options `views`: tên tệp ảnh trong thư mục input của ComfyUI; cần ít nhất ảnh mặt trước.
 *   `detail`: 'high' nâng lưới lên voxel 1024 trước khi tạo màu (chi tiết và chữ rõ hơn, chậm ~2,5 lần);
 *   'standard' dựng và tạo màu ở 512.
 * @returns {Record<string, { class_type: string, inputs: Object }>}
 */
function buildGraph({ views, detail = 'high', seed = 42, fov = 20, faces = 150000, textureSize = 2048, prefix = 'vcraft/model' }) {
  const names = VIEW_NAMES.filter((name) => views[name]);
  if (!views.front) throw new Error('Pixal3D cần ảnh mặt trước');

  const graph = {
    unet: { class_type: 'UNETLoader', inputs: { unet_name: MODEL_FILES.diffusion, weight_dtype: 'default' } },
    shape_vae: { class_type: 'VAELoader', inputs: { vae_name: MODEL_FILES.shapeVae } },
    texture_vae: { class_type: 'VAELoader', inputs: { vae_name: MODEL_FILES.textureVae } },
    dino: { class_type: 'CLIPVisionLoader', inputs: { clip_name: MODEL_FILES.clipVision } },
    birefnet: { class_type: 'LoadBackgroundRemovalModel', inputs: { bg_removal_name: MODEL_FILES.backgroundRemoval } },

    // Mô hình cho bước cấu trúc và bước hình dạng (CFG giống pipeline gốc của Pixal3D).
    cfg_structure: { class_type: 'CFGOverride', inputs: { model: ['unet', 0], cfg: 1, start_percent: 0.667, end_percent: 1 } },
    rescale_structure: { class_type: 'RescaleCFG', inputs: { model: ['cfg_structure', 0], multiplier: 0.7 } },
    sampling_structure: { class_type: 'ModelSamplingSD3', inputs: { model: ['rescale_structure', 0], shift: 5 } },
    cfg_shape: { class_type: 'CFGOverride', inputs: { model: ['unet', 0], cfg: 1, start_percent: 0.769, end_percent: 1 } },
    rescale_shape: { class_type: 'RescaleCFG', inputs: { model: ['cfg_shape', 0], multiplier: 0.5 } },

    conditioning: { class_type: 'Pixal3DMultiViewConditioning', inputs: { clip_vision_model: ['dino', 0], fov } },

    empty_structure: { class_type: 'EmptyTrellis2LatentStructure', inputs: { batch_size: 1 } },
    structure: {
      class_type: 'KSampler',
      inputs: {
        model: ['sampling_structure', 0], positive: ['conditioning', 0], negative: ['conditioning', 1],
        latent_image: ['empty_structure', 0], seed, steps: 12, cfg: 7.5, sampler_name: 'euler', scheduler: 'normal', denoise: 1
      }
    },
    structure_voxel: { class_type: 'VaeDecodeStructureTrellis2', inputs: { samples: ['structure', 0], vae: ['shape_vae', 0], resolution: '32' } },
    shape_stage: { class_type: 'Trellis2ShapeStage', inputs: { positive: ['conditioning', 0], negative: ['conditioning', 1], voxel: ['structure_voxel', 0] } },
    shape: {
      class_type: 'KSampler',
      inputs: {
        model: ['rescale_shape', 0], positive: ['shape_stage', 0], negative: ['shape_stage', 1],
        latent_image: ['shape_stage', 2], seed, steps: 20, cfg: 7.5, sampler_name: 'euler', scheduler: 'normal', denoise: 1
      }
    },
    upsample: {
      class_type: 'Trellis2UpsampleStage',
      inputs: { positive: ['shape_stage', 0], negative: ['shape_stage', 1], shape_latent: ['shape', 0], vae: ['shape_vae', 0], target_resolution: 1024 }
    },
    shape_hr: {
      class_type: 'KSampler',
      inputs: {
        model: ['rescale_shape', 0], positive: ['upsample', 0], negative: ['upsample', 1],
        latent_image: ['upsample', 2], seed, steps: 12, cfg: 7.5, sampler_name: 'euler', scheduler: 'simple', denoise: 1
      }
    },
    shape_decode: { class_type: 'VaeDecodeShapeTrellis', inputs: { samples: ['shape_hr', 0], vae: ['shape_vae', 0] } },
    texture_stage: { class_type: 'Trellis2TextureStage', inputs: { positive: ['upsample', 0], negative: ['upsample', 1], shape_latent: ['shape_hr', 0] } },
    texture: {
      class_type: 'KSampler',
      inputs: {
        model: ['unet', 0], positive: ['texture_stage', 0], negative: ['texture_stage', 1],
        latent_image: ['texture_stage', 2], seed: seed + 1, steps: 12, cfg: 1, sampler_name: 'euler', scheduler: 'normal', denoise: 1
      }
    },
    texture_decode: {
      class_type: 'VaeDecodeTextureTrellis',
      inputs: { samples: ['texture', 0], vae: ['texture_vae', 0], shape_subdivides: ['shape_decode', 1] }
    },

    // Lưới: dựng lại bề mặt kín, giảm số mặt cho web, trải UV rồi nướng màu, pháp tuyến và AO.
    remesh: {
      class_type: 'RemeshMesh',
      inputs: {
        mesh: ['shape_decode', 0], resolution: 768, sign_mode: 'solid', 'sign_mode.fill': 20, 'sign_mode.qef': false,
        band: 1, project_back: 0, fix_poles: false, smooth_iters: 20, drop_small_components: 0.01, precluster_max_verts: 20000000
      }
    },
    decimate: { class_type: 'DecimateMesh', inputs: { mesh: ['remesh', 0], target_face_count: faces, placement_mode: 'midpoint' } },
    smooth: { class_type: 'MeshSmoothNormals', inputs: { mesh: ['decimate', 0], crease_angle: 180 } },
    unwrap: { class_type: 'UnwrapMesh', inputs: { mesh: ['smooth', 0], segmenter: 'pec', resolution: textureSize, padding: 1, weld_distance: 0.0002 } },
    bake_color: {
      class_type: 'BakeTextureFromVoxel',
      inputs: { mesh: ['unwrap', 0], voxel_colors: ['texture_decode', 0], texture_size: textureSize, reference_mesh: ['shape_decode', 0] }
    },
    bake_normal: {
      class_type: 'BakeNormalMapFromMesh',
      inputs: { low_poly: ['unwrap', 0], high_poly: ['remesh', 0], resolution: textureSize, cage_distance: 0.05, ignore_backfaces: true }
    },
    bake_ao: {
      class_type: 'BakeAmbientOcclusion',
      inputs: { low_poly: ['unwrap', 0], high_poly: ['remesh', 0], resolution: 1024, samples: 64, max_distance: 0.71, strength: 1, bias: 0.01 }
    },
    textured: {
      class_type: 'ApplyTextureToMesh',
      inputs: {
        mesh: ['unwrap', 0], base_color: ['bake_color', 0], metallic: ['bake_color', 1], roughness: ['bake_color', 2],
        occlusion: ['bake_ao', 0], normal_map: ['bake_normal', 0]
      }
    },
    final_normals: { class_type: 'MeshSmoothNormals', inputs: { mesh: ['textured', 0], crease_angle: 180 } },
    glb: { class_type: 'MeshToFile3D', inputs: { mesh: ['final_normals', 0] } },
    save: { class_type: 'SaveGLB', inputs: { mesh: ['glb', 0], filename_prefix: prefix } }
  };

  // Mỗi góc: nạp ảnh → tách nền (BiRefNet) → cắt vuông quanh vật, lề 1.1 như giàn chụp của Pixal3D.
  for (const name of names) {
    graph[`load_${name}`] = { class_type: 'LoadImage', inputs: { image: views[name] } };
    graph[`segment_${name}`] = { class_type: 'RemoveBackground', inputs: { bg_removal_model: ['birefnet', 0], image: [`load_${name}`, 0] } };
    graph[`crop_${name}`] = {
      class_type: 'ImageCropToMask',
      inputs: {
        images: [`load_${name}`, 0], masks: [`segment_${name}`, 0],
        width: 1024, height: 1024, pad_factor: 1.1, grow_mask: 0, background: '#000000'
      }
    };
    graph.conditioning.inputs[name] = [`crop_${name}`, 0];
  }

  if (detail === 'standard') {
    delete graph.upsample;
    delete graph.shape_hr;
    graph.shape_decode.inputs.samples = ['shape', 0];
    Object.assign(graph.texture_stage.inputs, { positive: ['shape_stage', 0], negative: ['shape_stage', 1], shape_latent: ['shape', 0] });
  }
  return graph;
}

/**
 * Giai đoạn và thời gian ước lượng của từng node trong đồ thị.
 * @param {Record<string, Object>} graph Kết quả buildGraph.
 * @returns {Map<string, { stage: string|null, cost: number }>}
 */
function planGraph(graph) {
  const standard = !graph.shape_hr;
  const plan = new Map();
  for (const id of Object.keys(graph)) {
    const base = id.replace(/_(front|left|back|right)$/, '');
    const [stage, cost] = NODE_PLAN[base] || [null, 1];
    plan.set(id, { stage, cost: standard && base === 'texture' ? STANDARD_TEXTURE_COST : cost });
  }
  return plan;
}

module.exports = { VIEW_NAMES, MODEL_FILES, MODEL_DIRS, buildGraph, planGraph };
