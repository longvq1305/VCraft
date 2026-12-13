const path = require('path');
const fs = require('fs');
const net = require('net');
const crypto = require('crypto');
const { spawn } = require('child_process');
const sharp = require('sharp');
const { VIEW_NAMES, MODEL_FILES, MODEL_DIRS, buildGraph, planGraph } = require('./scanGraph');
const { postprocessScan } = require('./scanPostprocess');

/**
 * Dựng 3D từ 1–4 ảnh chụp (trước, trái, sau, phải) bằng Pixal3D (TencentARC/Pixal3D, SIGGRAPH 2026, MIT)
 * chạy trong ComfyUI bản portable trên GPU của máy chủ. Mỗi job khởi động một tiến trình ComfyUI riêng
 * (thư mục input/output nằm trong thư mục job), gửi đồ thị qua HTTP, theo dõi tiến độ qua WebSocket,
 * rồi tắt hẳn để trả lại VRAM. Đầu ra stdout/stderr của ComfyUI ghi vào pipeline.log trong thư mục job.
 */

/** Thời gian ước lượng (giây) của các bước ngoài đồ thị: khởi động ComfyUI + nạp BiRefNet, hậu xử lý GLB. */
const START_COST = 45;
const POSTPROCESS_COST = 6;

/** Cạnh dài nhất của ảnh gửi vào ComfyUI (ImageCropToMask cắt về 1024×1024 quanh vật). */
const MAX_INPUT_EDGE = 2048;
/** Thời hạn một lời gọi HTTP/WebSocket tới ComfyUI (ms). */
const HTTP_TIMEOUT_MS = 30 * 1000;
const POLL_MS = 1000;

/**
 * Thư mục công cụ: VCRAFT_TOOLS_DIR hoặc ../tools cạnh repo (đọc lúc gọi).
 * @returns {string}
 */
function toolsDir() {
  return process.env.VCRAFT_TOOLS_DIR
    ? path.resolve(process.env.VCRAFT_TOOLS_DIR)
    : path.resolve(__dirname, '../../../tools');
}

/**
 * Đường dẫn ComfyUI portable: VCRAFT_COMFYUI_DIR hoặc <tools>/ComfyUI_windows_portable.
 * @returns {{ root: string, python: string, main: string, models: string }}
 */
function comfyPaths() {
  const root = process.env.VCRAFT_COMFYUI_DIR
    ? path.resolve(process.env.VCRAFT_COMFYUI_DIR)
    : path.join(toolsDir(), 'ComfyUI_windows_portable');
  const python = process.env.VCRAFT_COMFYUI_PYTHON
    ? path.resolve(process.env.VCRAFT_COMFYUI_PYTHON)
    : path.join(root, 'python_embeded', process.platform === 'win32' ? 'python.exe' : 'python');
  return { root, python, main: path.join(root, 'ComfyUI', 'main.py'), models: path.join(root, 'ComfyUI', 'models') };
}

/**
 * Các tệp bắt buộc: Python, ComfyUI và trọng số Pixal3D/TRELLIS.2/BiRefNet.
 * @returns {string[]}
 */
function requiredFiles() {
  const paths = comfyPaths();
  return [
    paths.python,
    paths.main,
    ...Object.entries(MODEL_FILES).map(([key, file]) => path.join(paths.models, MODEL_DIRS[key], file))
  ];
}

/**
 * Đủ ComfyUI và trọng số để chạy pipeline thật.
 * @returns {boolean}
 */
function isToolchainAvailable() {
  return requiredFiles().every((file) => {
    try {
      return fs.statSync(file).isFile();
    } catch (err) {
      return false;
    }
  });
}

/**
 * Thời hạn cả job (ms) từ VCRAFT_SCAN_STEP_TIMEOUT_MIN, mặc định 60 phút.
 * @returns {number}
 */
function stepTimeoutMs() {
  const minutes = Number(process.env.VCRAFT_SCAN_STEP_TIMEOUT_MIN);
  return (Number.isFinite(minutes) && minutes > 0 ? minutes : 60) * 60 * 1000;
}

/**
 * Tạo lỗi pipeline: `userMessage` hiển thị cho nghệ nhân, `message` dành cho nhật ký.
 * @param {string} message
 * @param {string} userMessage
 * @param {string} [code]
 * @returns {Error}
 */
function pipelineError(message, userMessage, code) {
  const err = new Error(message);
  err.userMessage = userMessage;
  if (code) err.code = code;
  return err;
}

const abortedError = () => pipelineError('Đã hủy', 'Đã hủy dựng 3D.', 'SCAN_ABORTED');

/**
 * Giết cả cây tiến trình con. Windows: taskkill /T /F; nền khác: kill nhóm tiến trình
 * (tiến trình được spawn với detached) rồi kill thẳng nếu không còn nhóm.
 * @param {import('child_process').ChildProcess} child
 * @returns {void}
 */
function killProcessTree(child) {
  if (!child || !child.pid || child.exitCode !== null || child.signalCode) return;
  if (process.platform === 'win32') {
    try {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      killer.on('error', () => child.kill());
    } catch (err) {
      child.kill();
    }
    return;
  }
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch (err) {
    try {
      process.kill(child.pid, 'SIGKILL');
    } catch (ignored) {
      // Tiến trình đã thoát.
    }
  }
}

/** @returns {Promise<number>} Cổng TCP trống trên 127.0.0.1. */
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/** Chờ `ms` mili giây, dừng sớm khi bị hủy. */
function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortedError());
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortedError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Chuẩn hóa ảnh từng góc: xoay theo EXIF, bỏ kênh trong suốt (nền trắng), thu về tối đa 2048 px, ghi JPEG.
 * @param {string} viewsDir Thư mục chứa `<góc>.<đuôi>` (front bắt buộc).
 * @param {string} inputDir Thư mục input của ComfyUI.
 * @returns {Promise<Partial<Record<string, string>>>} Tên tệp theo góc.
 */
async function prepareViews(viewsDir, inputDir, { signal } = {}) {
  const entries = await fs.promises.readdir(viewsDir);
  await fs.promises.mkdir(inputDir, { recursive: true });
  const views = {};
  for (const name of VIEW_NAMES) {
    const file = entries.find((entry) => path.parse(entry).name === name);
    if (!file) continue;
    signal?.throwIfAborted();
    try {
      await sharp(path.join(viewsDir, file))
        .rotate()
        .flatten({ background: '#ffffff' })
        .resize(MAX_INPUT_EDGE, MAX_INPUT_EDGE, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 95 })
        .toFile(path.join(inputDir, `${name}.jpg`));
    } catch (err) {
      throw pipelineError(`Ảnh ${file}: ${err.message}`, 'Không đọc được một ảnh đã tải lên. Vui lòng chọn lại ảnh JPG, PNG hoặc WebP hợp lệ.');
    }
    views[name] = `${name}.jpg`;
  }
  if (!views.front) {
    throw pipelineError('Thiếu ảnh mặt trước', 'Thiếu ảnh mặt trước của tác phẩm. Vui lòng tải lại ảnh.');
  }
  return views;
}

/** Tiến trình ComfyUI đang sống của process này; bị kill khi Node thoát (kể cả do lỗi không bắt). */
const liveChildren = new Set();
let exitHookInstalled = false;

function trackChild(child) {
  if (!exitHookInstalled) {
    exitHookInstalled = true;
    process.once('exit', () => {
      for (const running of liveChildren) running.kill();
    });
  }
  liveChildren.add(child);
  child.once('close', () => liveChildren.delete(child));
}

/** Thoát ký tự đặc biệt để dùng chuỗi trong biểu thức chính quy. */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Kill các ComfyUI do vCraft khởi động còn sót lại (Node bị kill cứng giữa job): tiến trình chạy `main.py`
 * của bộ cài này với thư mục input nằm trong thư mục gốc các job. Worker chỉ chạy một job mỗi lúc nên
 * mọi tiến trình như vậy lúc bắt đầu job đều là rác, nhưng vẫn chiếm VRAM.
 * @param {string} scanRoot Thư mục cha của các thư mục job.
 * @returns {Promise<void>}
 */
function killStaleComfy(scanRoot) {
  const main = comfyPaths().main;
  const [command, args] = process.platform === 'win32'
    ? ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine.Contains('${main.replace(/'/g, "''")}')`
      + ` -and $_.CommandLine.Contains('${scanRoot.replace(/'/g, "''")}') }`
      + ' | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }']]
    : ['pkill', ['-9', '-f', `${escapeRegExp(main)}.*${escapeRegExp(scanRoot)}`]];
  return new Promise((resolve) => {
    const killer = spawn(command, args, { windowsHide: true, stdio: 'ignore', timeout: 30000 });
    killer.once('error', resolve);
    killer.once('close', resolve);
  });
}

/**
 * Khởi động ComfyUI riêng cho job và chờ API sẵn sàng.
 * @returns {Promise<{ child: import('child_process').ChildProcess, baseUrl: string, exited: Promise<void>, exitInfo: () => string|null }>}
 */
async function startComfy({ workDir, log, signal, deadline }) {
  const paths = comfyPaths();
  await killStaleComfy(path.dirname(workDir));
  const port = await freePort();
  const args = [
    '-s', paths.main,
    '--listen', '127.0.0.1', '--port', String(port),
    '--disable-auto-launch', '--disable-all-custom-nodes',
    // Mỗi tiến trình chỉ chạy một đồ thị nên không cần cache kết quả node; bộ nhớ ghim (pinned)
    // chiếm nhiều GB commit trên Windows và làm hết bộ nhớ khi nạp trọng số.
    '--cache-none', '--disable-pinned-memory',
    '--input-directory', path.join(workDir, 'input'),
    '--output-directory', path.join(workDir, 'output'),
    '--temp-directory', path.join(workDir, 'temp')
  ];
  log.write(`\n=== ${new Date().toISOString()} start: ${path.basename(paths.python)} ${args.join(' ')} ===\n`);
  const child = spawn(paths.python, args, {
    cwd: path.dirname(paths.main),
    windowsHide: true,
    shell: false,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8' }
  });
  trackChild(child);
  child.stdout.on('data', (chunk) => log.write(chunk));
  child.stderr.on('data', (chunk) => log.write(chunk));
  let exitInfo = null;
  const exited = new Promise((resolve) => {
    child.once('error', (err) => {
      exitInfo = err.message;
      resolve();
    });
    child.once('close', (code, sig) => {
      exitInfo = exitInfo || `mã ${code ?? sig}`;
      resolve();
    });
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const comfy = { child, baseUrl, exited, exitInfo: () => exitInfo };
  try {
    for (;;) {
      if (exitInfo) {
        throw pipelineError(`ComfyUI thoát khi khởi động (${exitInfo})`, 'Không khởi động được bộ dựng 3D trên máy chủ.');
      }
      if (Date.now() > deadline) throw timeoutError();
      try {
        const res = await fetch(`${baseUrl}/system_stats`, { signal: AbortSignal.timeout(2000) });
        if (res.ok) return comfy;
      } catch (err) {
        // Chưa mở cổng.
      }
      await delay(POLL_MS, signal);
    }
  } catch (err) {
    killProcessTree(child);
    await exited;
    throw err;
  }
}

function timeoutError() {
  return pipelineError(
    `Dựng 3D quá thời hạn ${Math.round(stepTimeoutMs() / 60000)} phút`,
    'Dựng 3D chạy quá lâu nên đã bị dừng. Vui lòng thử lại sau.',
    'SCAN_TIMEOUT'
  );
}

/**
 * Lỗi ComfyUI → thông báo cho nghệ nhân.
 * @param {{ exception_message?: string, exception_type?: string, node_id?: string, node_type?: string }} data
 * @returns {Error}
 */
function executionError(data) {
  const detail = `${data.exception_type || 'Lỗi'}: ${data.exception_message || ''}`.trim();
  const message = `ComfyUI lỗi ở node ${data.node_id} (${data.node_type}): ${detail}`;
  if (/out of memory|OutOfMemory|CUDA error: out of memory/i.test(detail)) {
    return pipelineError(message, 'Máy chủ thiếu bộ nhớ GPU khi dựng 3D. Hãy thử lại khi máy chủ rảnh.');
  }
  if (data.node_type === 'ImageCropToMask' || data.node_type === 'RemoveBackground') {
    return pipelineError(message, 'Không tách được tác phẩm khỏi nền ảnh. Hãy chụp trên nền trơn, tác phẩm nằm trọn trong khung.');
  }
  return pipelineError(message, 'Bộ dựng 3D gặp lỗi khi xử lý ảnh. Vui lòng thử lại hoặc chụp bộ ảnh khác.');
}

/**
 * Gửi đồ thị và theo dõi đến khi xong. Tiến độ từng bước lấy mẫu đến qua WebSocket; kết thúc xác nhận bằng /history.
 * @returns {Promise<void>}
 */
async function runGraph(comfy, graph, { onNode, signal, deadline }) {
  const clientId = crypto.randomUUID();
  // Lời gọi HTTP tới ComfyUI không được treo quá lâu và phải dừng ngay khi job bị hủy.
  const requestSignal = () => AbortSignal.any([AbortSignal.timeout(HTTP_TIMEOUT_MS), ...(signal ? [signal] : [])]);
  const ws = new WebSocket(`${comfy.baseUrl.replace('http', 'ws')}/ws?clientId=${clientId}`);
  try {
    await new Promise((resolve, reject) => {
      const fail = () => reject(pipelineError('Không mở được WebSocket của ComfyUI', 'Không kết nối được bộ dựng 3D trên máy chủ.'));
      const timer = setTimeout(fail, HTTP_TIMEOUT_MS);
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      ws.addEventListener('error', fail, { once: true });
    });
  } catch (err) {
    ws.close();
    throw err;
  }

  let promptId = null;
  let failure = null;
  let finished = false;
  ws.addEventListener('message', (event) => {
    if (typeof event.data !== 'string') return; // Ảnh xem trước dạng nhị phân.
    let message;
    try {
      message = JSON.parse(event.data);
    } catch (err) {
      return;
    }
    const data = message.data || {};
    if (promptId && data.prompt_id && data.prompt_id !== promptId) return;
    if (message.type === 'executing') {
      if (data.node === null) finished = true;
      else onNode(String(data.node), null);
    } else if (message.type === 'progress') {
      onNode(String(data.node), data.max ? data.value / data.max : null);
    } else if (message.type === 'execution_error') {
      failure = executionError(data);
    } else if (message.type === 'execution_success') {
      finished = true;
    }
  });

  try {
    const res = await fetch(`${comfy.baseUrl}/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: graph, client_id: clientId }),
      signal: requestSignal()
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.prompt_id) {
      throw pipelineError(`ComfyUI từ chối đồ thị: ${JSON.stringify(body).slice(0, 2000)}`, 'Bộ dựng 3D trên máy chủ chưa cài đủ mô hình.');
    }
    promptId = body.prompt_id;

    for (;;) {
      if (failure) throw failure;
      if (signal?.aborted) throw abortedError();
      if (comfy.exitInfo()) {
        throw pipelineError(`ComfyUI thoát giữa chừng (${comfy.exitInfo()})`, 'Bộ dựng 3D dừng đột ngột. Vui lòng thử lại.');
      }
      if (Date.now() > deadline) throw timeoutError();
      if (finished || ws.readyState !== WebSocket.OPEN) {
        const history = await fetch(`${comfy.baseUrl}/history/${promptId}`, { signal: requestSignal() })
          .then((r) => r.json()).catch(() => ({}));
        const entry = history[promptId];
        if (entry?.status?.completed) return;
        if (entry?.status?.status_str === 'error') {
          const error = (entry.status.messages || []).find(([type]) => type === 'execution_error');
          throw executionError(error ? error[1] : {});
        }
      }
      await delay(POLL_MS, signal);
    }
  } finally {
    ws.close();
  }
}

/**
 * Tìm tệp .glb do SaveGLB ghi trong thư mục output.
 * @param {string} dir
 * @returns {string|null}
 */
function findGlb(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.glb')) return path.join(entry.parentPath || entry.path, entry.name);
  }
  return null;
}

/** @returns {'high'|'standard'} Mức chi tiết từ VCRAFT_SCAN_DETAIL (mặc định high), đọc lúc gọi. */
function detailLevel() {
  return process.env.VCRAFT_SCAN_DETAIL === 'standard' ? 'standard' : 'high';
}

/**
 * Chạy toàn bộ chuỗi dựng 3D.
 * @param {{
 *   job: { id: number, height_cm?: number|null },
 *   workDir: string,
 *   viewsDir: string,
 *   onStage?: (stage: string, progress: number, extra?: { frameCount?: number }) => void,
 *   signal?: AbortSignal
 * }} context
 * @returns {Promise<Buffer>} GLB tự chứa (chưa qua normalizeGlb).
 */
async function runPipeline({ job, workDir: rawWorkDir, viewsDir, onStage = () => {}, signal }) {
  // Đường dẫn chuẩn hóa (dấu \ trên Windows): dòng lệnh ComfyUI phải khớp khi dọn tiến trình sót.
  const workDir = path.resolve(rawWorkDir);
  const log = fs.createWriteStream(path.join(workDir, 'pipeline.log'), { flags: 'a' });
  const deadline = Date.now() + stepTimeoutMs();
  let total = 1;
  let done = 0;
  let reported = -1;
  let stage = null;
  let reportedStage = null;
  // Tiến độ theo thời gian ước lượng: phần đã xong / tổng; không bao giờ lùi.
  const report = (name, spent, extra) => {
    stage = name || stage;
    const progress = Math.min(99, Math.floor((100 * spent) / total));
    if (progress <= reported && stage === reportedStage && !extra) return;
    reported = Math.max(reported, progress);
    reportedStage = stage;
    onStage(stage, reported, extra);
  };
  let comfy = null;

  try {
    report('prepare', 0);
    log.write(`\n=== ${new Date().toISOString()} prepare: chuẩn hóa ảnh ===\n`);
    const views = await prepareViews(viewsDir, path.join(workDir, 'input'), { signal });
    const graph = buildGraph({ views, detail: detailLevel(), seed: 42 + (job.id % 1000) });
    const plan = planGraph(graph);
    total = START_COST + POSTPROCESS_COST + [...plan.values()].reduce((sum, node) => sum + node.cost, 0);
    report('prepare', 0, { frameCount: Object.keys(views).length });

    report('start', 0);
    comfy = await startComfy({ workDir, log, signal, deadline });
    done = START_COST;

    let current = null;
    await runGraph(comfy, graph, {
      signal,
      deadline,
      // KSampler báo phần trăm từng bước; node khác chỉ báo lúc bắt đầu.
      onNode: (nodeId, fraction) => {
        const node = plan.get(nodeId);
        if (!node) return;
        if (nodeId !== current) {
          if (current) done += plan.get(current).cost;
          current = nodeId;
        }
        report(node.stage, done + node.cost * (fraction ?? 0));
      }
    });

    report('postprocess', total - POSTPROCESS_COST);
    const glbPath = findGlb(path.join(workDir, 'output'));
    if (!glbPath) {
      throw pipelineError('ComfyUI không ghi tệp GLB', 'Bộ dựng 3D không tạo được mô hình. Vui lòng thử lại.');
    }
    log.write(`\n=== ${new Date().toISOString()} postprocess: ${glbPath} ===\n`);
    return await postprocessScan({ glbPath, heightCm: job.height_cm });
  } catch (err) {
    log.write(`\n!!! ${new Date().toISOString()} ${err.stack || err.message}\n`);
    throw signal?.aborted && err.code !== 'SCAN_ABORTED' ? abortedError() : err;
  } finally {
    if (comfy) {
      killProcessTree(comfy.child);
      await comfy.exited;
    }
    await new Promise((resolve) => log.end(resolve));
  }
}

module.exports = {
  detailLevel,
  toolsDir,
  comfyPaths,
  requiredFiles,
  isToolchainAvailable,
  stepTimeoutMs,
  killProcessTree,
  prepareViews,
  runPipeline
};
