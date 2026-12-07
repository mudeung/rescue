
"use strict";

const {
  app,
  BrowserWindow,
  ipcMain,
  dialog
} = require("electron");

const path = require("path");
const fs = require("fs");
const fsp = require("fs/promises");

// =====================================
// 무등산 안전산행 관리시스템
// Windows 설치형 EXE
// 단일 PC 데이터 관리
// =====================================

let mainWindow = null;

// 사용자 데이터 폴더
const DATA_DIR = path.join(
  app.getPath("userData"),
  "무등산_안전산행"
);

const BACKUP_DIR = path.join(DATA_DIR, "백업");
const EXCEL_DIR = path.join(DATA_DIR, "엑셀");

const DATA_FILE = path.join(DATA_DIR, "data.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

// 폴더 생성
async function createFolders() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
  await fsp.mkdir(EXCEL_DIR, { recursive: true });
}

// 설정 불러오기
async function readSettings() {
  try {
    return JSON.parse(
      await fsp.readFile(SETTINGS_FILE, "utf8")
    );
  } catch {
    return {};
  }
}

// 설정 저장
async function writeSettings(settings) {
  await fsp.writeFile(
    SETTINGS_FILE,
    JSON.stringify(settings, null, 2),
    "utf8"
  );
}

// 파일 안전 저장
async function atomicWrite(filePath, content) {
  const tempPath = filePath + ".tmp";

  await fsp.writeFile(tempPath, content);

  await fsp.rename(tempPath, filePath);
}

// =====================================
// 프로그램 창 생성
// =====================================

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 900,
    minHeight: 650,

    title: "무등산 안전산행 관리시스템",

    autoHideMenuBar: true,

    backgroundColor: "#f2f5f3",

    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(
    path.join(__dirname, "무등산_안전산행.html")
  );

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// =====================================
// 참가자 데이터 저장 및 불러오기
// =====================================

ipcMain.handle("data:load", async () => {
  try {
    const content = await fsp.readFile(
      DATA_FILE,
      "utf8"
    );

    return JSON.parse(content);
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
});

ipcMain.handle("data:save", async (event, data) => {
  if (!Array.isArray(data)) {
    throw new Error("잘못된 참가자 데이터입니다.");
  }

  await atomicWrite(
    DATA_FILE,
    JSON.stringify(data, null, 2)
  );

  return {
    success: true,
    message: "참가자 데이터 저장 완료"
  };
});

// =====================================
// 엑셀 파일 선택
// =====================================

ipcMain.handle("excel:choose", async () => {
  const result = await dialog.showOpenDialog(
    mainWindow,
    {
      title: "무등산 안전산행 엑셀 파일 선택",

      defaultPath: EXCEL_DIR,

      properties: ["openFile"],

      filters: [
        {
          name: "Excel 파일",
          extensions: ["xlsx"]
        }
      ]
    }
  );

  if (result.canceled || !result.filePaths.length) {
    return null;
  }

  const filePath = result.filePaths[0];

  const settings = await readSettings();

  settings.excelPath = filePath;

  await writeSettings(settings);

  return {
    name: path.basename(filePath),
    path: filePath
  };
});

// =====================================
// 연결된 엑셀 파일 불러오기
// =====================================

ipcMain.handle("excel:read", async () => {
  const settings = await readSettings();

  let filePath = settings.excelPath;

  if (!filePath) {
    const result = await dialog.showOpenDialog(
      mainWindow,
      {
        title: "엑셀 파일 가져오기",
        defaultPath: EXCEL_DIR,
        properties: ["openFile"],
        filters: [
          {
            name: "Excel 파일",
            extensions: ["xlsx"]
          }
        ]
      }
    );

    if (result.canceled || !result.filePaths.length) {
      return null;
    }

    filePath = result.filePaths[0];
  }

  try {
    const buffer = await fsp.readFile(filePath);

    return {
      name: path.basename(filePath),
      data: buffer
    };
  } catch (error) {
    throw new Error(
      "엑셀 파일 읽기 실패: " + error.message
    );
  }
});

// =====================================
// 엑셀 파일 저장
// =====================================

ipcMain.handle("excel:write", async (event, bytes) => {
  if (!(bytes instanceof Uint8Array)) {
    throw new Error("엑셀 데이터 형식이 올바르지 않습니다.");
  }

  const settings = await readSettings();

  let filePath = settings.excelPath;

  if (!filePath) {
    const result = await dialog.showSaveDialog(
      mainWindow,
      {
        title: "무등산 안전산행 엑셀 저장",
        defaultPath: path.join(
          EXCEL_DIR,
          "무등산_안전산행_참가현황.xlsx"
        ),
        filters: [
          {
            name: "Excel 파일",
            extensions: ["xlsx"]
          }
        ]
      }
    );

    if (result.canceled || !result.filePath) {
      return false;
    }

    filePath = result.filePath;
    settings.excelPath = filePath;

    await writeSettings(settings);
  }

  await atomicWrite(
    filePath,
    Buffer.from(bytes)
  );

  return {
    success: true,
    name: path.basename(filePath)
  };
});

// =====================================
// JSON 백업
// =====================================

ipcMain.handle("backup:save", async (event, data) => {
  if (!Array.isArray(data)) {
    throw new Error("백업 데이터가 올바르지 않습니다.");
  }

  const now = new Date();

  const timestamp = now
    .toISOString()
    .replace(/[:.]/g, "-");

  const filePath = path.join(
    BACKUP_DIR,
    `무등산_안전산행_백업_${timestamp}.json`
  );

  await fsp.writeFile(
    filePath,
    JSON.stringify(data, null, 2),
    "utf8"
  );

  return {
    success: true,
    path: filePath
  };
});

// =====================================
// CSV 파일 저장
// =====================================

ipcMain.handle("csv:save", async (event, csv) => {
  if (typeof csv !== "string") {
    throw new Error("CSV 데이터가 올바르지 않습니다.");
  }

  const result = await dialog.showSaveDialog(
    mainWindow,
    {
      title: "참가자 현황 CSV 저장",
      defaultPath: "무등산_안전산행_참가현황.csv",
      filters: [
        {
          name: "CSV 파일",
          extensions: ["csv"]
        }
      ]
    }
  );

  if (result.canceled || !result.filePath) {
    return false;
  }

  await fsp.writeFile(
    result.filePath,
    csv,
    "utf8"
  );

  return true;
});

// =====================================
// 프로그램 시작
// =====================================

app.whenReady().then(async () => {
  try {
    await createFolders();

    // IPC 데이터 저장 기능 준비 완료
    createWindow();

  } catch (error) {
    dialog.showErrorBox(
      "프로그램 실행 오류",
      error.message
    );

    app.quit();
  }
});

// macOS 대응
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// 모든 창 종료
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
