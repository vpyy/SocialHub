// Kiểm tra quy tắc giao diện SocialHub. Chạy: node scripts/ui-check.mjs [thư_mục_src]
// Thoát với mã 1 nếu có ERROR. WARN chỉ cảnh báo.
import fs from "node:fs";
import path from "node:path";

const SRC = path.resolve(process.argv[2] || "src");
if (!fs.existsSync(SRC)) {
  console.error(`Không thấy thư mục ${SRC}. Chạy trong socialhub-frontend hoặc truyền đường dẫn src.`);
  process.exit(2);
}

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      if (name === "node_modules" || name === "dist") continue;
      walk(p, out);
    } else if (/\.(jsx?|tsx?)$/.test(name)) out.push(p);
  }
  return out;
}

function loadJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
}

function hasKey(obj, key) {
  let cur = obj;
  for (const part of key.split(".")) {
    if (cur && typeof cur === "object" && part in cur) cur = cur[part];
    else return false;
  }
  return typeof cur === "string";
}

const vi = loadJson(path.join(SRC, "i18n", "vi.json"));
const en = loadJson(path.join(SRC, "i18n", "en.json"));
if (!vi || !en) console.warn("WARN  Không đọc được src/i18n/vi.json hoặc en.json, bỏ qua kiểm tra key.\n");

const problems = [];
const add = (level, file, line, msg) => problems.push({ level, file: path.relative(SRC, file), line, msg });

const EMOJI = /[\p{Extended_Pictographic}\u2713\u2714\u2715\u2716\u2717\u2718]/u;

for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file).replace(/\\/g, "/");
  const isI18nFile = rel.startsWith("i18n/");
  const isPage = rel.startsWith("pages/");
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);

  lines.forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trim();
    if (line.startsWith("//") || line.startsWith("*") || line.startsWith("/*")) return;

    if (!isI18nFile && EMOJI.test(raw) && !/console\./.test(raw)) {
      add("ERROR", file, n, "Emoji hoặc ký tự dùng như icon. Dùng lucide-react.");
    }
    if (/\bfetch\s*\(/.test(raw)) add("ERROR", file, n, "Dùng fetch trực tiếp. Dùng service qua api.js.");
    if (/localhost:8080/.test(raw)) add("ERROR", file, n, "Hard-code localhost:8080.");
    if (/imgur/i.test(raw)) add("ERROR", file, n, "Còn code Imgur. Dùng /api/media/upload.");
    if (/via\.placeholder\.com/.test(raw)) add("ERROR", file, n, "Ảnh placeholder bên ngoài đã ngừng. Dùng Avatar chữ cái đầu.");
    if (/\bt\(\s*['"`][^'"`]+['"`]\s*\)\s*\|\|/.test(raw)) {
      add("ERROR", file, n, "t('key') || 'dự phòng' không hoạt động. Dùng t('key', { defaultValue: '...' }).");
    }
    if (isPage && /\b(h-screen|min-h-screen)\b/.test(raw)) add("ERROR", file, n, "Trang dùng h-screen. Dùng h-full min-h-0 trong MainLayout.");
    if (isPage && /\bborder-x\b/.test(raw)) add("WARN", file, n, "border-x làm trang trông như một cột phẳng.");
    if (/sticky[^"'`]*top-\[\d+px\]/.test(raw)) add("ERROR", file, n, "Sticky với offset px cố định (dễ trôi lệch khi cuộn). Dùng top-0 hoặc top-3.");
    if (/\bdivide-y\b/.test(raw)) add("WARN", file, n, "divide-y. Dùng gap-4 và mỗi item là một card.");
    if (/\b(alert|confirm)\s*\(/.test(raw)) add("WARN", file, n, "alert/confirm. Dùng toast hoặc modal glass.");
    if (isPage && /\bbg-(white|gray-950|gray-900|slate-950|slate-900)(?![\w/\-])/.test(raw) && /(<section|<main)/.test(raw)) {
      add("WARN", file, n, "Khung trang dùng nền đặc, che mất nền gradient.");
    }
  });

  if (vi && en && !isI18nFile) {
    const text = lines.join("\n");
    const re = /\bt\(\s*(['"])([A-Za-z0-9_.\-]+)\1/g;
    const seen = new Set();
    let m;
    while ((m = re.exec(text))) {
      const key = m[2];
      if (seen.has(key) || !key.includes(".")) continue;
      seen.add(key);
      const lineNo = text.slice(0, m.index).split("\n").length;
      const missing = [];
      if (!hasKey(vi, key)) missing.push("vi.json");
      if (!hasKey(en, key)) missing.push("en.json");
      if (missing.length) add("ERROR", file, lineNo, `Thiếu key "${key}" trong ${missing.join(" và ")}.`);
    }
  }
}

const errors = problems.filter((p) => p.level === "ERROR");
const warns = problems.filter((p) => p.level === "WARN");
for (const p of [...errors, ...warns]) console.log(`${p.level.padEnd(5)} ${p.file}:${p.line}  ${p.msg}`);
console.log(`\nTổng: ${errors.length} ERROR, ${warns.length} WARN.`);
process.exit(errors.length ? 1 : 0);