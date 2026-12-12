import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const staticDir = path.join(__dirname, 'apps', 'qengine-prompt-studio');

app.disable('x-powered-by');

app.use(express.static(staticDir));

app.use((req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`QEngine Prompt Studio listening on http://0.0.0.0:${PORT}`);
});
