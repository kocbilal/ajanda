import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const serverDir = path.join(root, 'server');
const outDir = path.join(root, 'cyberpanel-paket');

if (!fs.existsSync(distDir)) {
  console.error('dist/ bulunamadi. Once `pnpm build` calistirin.');
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.cpSync(distDir, outDir, { recursive: true });

fs.copyFileSync(path.join(serverDir, 'api.php'), path.join(outDir, 'api.php'));
fs.copyFileSync(path.join(serverDir, '.htaccess'), path.join(outDir, '.htaccess'));

const localConfig = path.join(serverDir, 'config.php');
const exampleConfig = path.join(serverDir, 'config.example.php');
fs.copyFileSync(
  fs.existsSync(localConfig) ? localConfig : exampleConfig,
  path.join(outDir, 'config.php')
);

console.log('Self-hosted paket hazir:', outDir);
console.log('Not: Sunucuya yukledikten sonra config.php icindeki AJANDA_PASSWORD degerini degistirmeyi unutmayin.');
