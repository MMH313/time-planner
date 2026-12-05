const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const defaultData = () => ({
  activities: [
    { id: 'work', name: 'کار', color: '#4f8ef7' },
    { id: 'study', name: 'مطالعه', color: '#9b59b6' },
    { id: 'rest', name: 'استراحت', color: '#2ecc71' },
    { id: 'sport', name: 'ورزش', color: '#e67e22' }
  ],
  days: {},
  templates: {}
});

function dataFile() {
  return path.join(app.getPath('userData'), 'timeplanner-data.json');
}

function loadData() {
  try {
    const raw = fs.readFileSync(dataFile(), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
      templates: parsed.templates && typeof parsed.templates === 'object' ? parsed.templates : {}
    };
  } catch {
    return defaultData();
  }
}

function saveData(data) {
  fs.mkdirSync(path.dirname(dataFile()), { recursive: true });
  fs.writeFileSync(dataFile(), JSON.stringify(data, null, 2), 'utf8');
  return true;
}

ipcMain.handle('load-data', () => loadData());
ipcMain.handle('save-data', (_event, data) => saveData(data));

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 900,
    minHeight: 620,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
