import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const words = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/cet4-core.json'), 'utf-8'));
const outDir = path.join(__dirname, '../android/app/src/main/assets/audio');
const tmpDir = path.join(__dirname, '../.tmp_audio');

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const YOUDAO = 'https://dict.youdao.com/dictvoice';

let done = 0;
let failed = 0;
const total = words.length;
console.log(`Generating audio for ${total} words (Youdao TTS via curl)...`);

for (let i = 0; i < words.length; i++) {
  const word = words[i].word;
  const usFile = path.join(outDir, `us_${word}.mp3`);
  const ukFile = path.join(outDir, `uk_${word}.mp3`);
  const usTmp = path.join(tmpDir, `us_${word}.mp3`);
  const ukTmp = path.join(tmpDir, `uk_${word}.mp3`);

  let ok = false;

  // US
  if (!fs.existsSync(usFile)) {
    try {
      execSync(`curl -s -o "${usTmp}" -w "%{http_code}" "${YOUDAO}?audio=${encodeURIComponent(word)}&type=0"`, { timeout: 10000 });
      if (fs.existsSync(usTmp) && fs.statSync(usTmp).size > 100) {
        fs.renameSync(usTmp, usFile);
        ok = true;
      }
    } catch {}
  } else {
    ok = true;
  }

  // UK
  if (!fs.existsSync(ukFile)) {
    try {
      execSync(`curl -s -o "${ukTmp}" -w "%{http_code}" "${YOUDAO}?audio=${encodeURIComponent(word)}&type=1"`, { timeout: 10000 });
      if (fs.existsSync(ukTmp) && fs.statSync(ukTmp).size > 100) {
        fs.renameSync(ukTmp, ukFile);
        ok = true;
      }
    } catch {}
  } else {
    ok = true;
  }

  if (!ok) failed++;
  done++;
  process.stdout.write(`\r  ${done}/${total} (failed: ${failed})`);
}

// cleanup
try { fs.rmSync(tmpDir, { recursive: true }); } catch {}

const totalFiles = fs.readdirSync(outDir).length;
console.log(`\nDone! ${totalFiles} audio files in ${outDir} (${failed} words had no audio)`);
