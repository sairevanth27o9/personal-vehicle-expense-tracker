const { app, BrowserWindow, dialog } = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const net = require("net");

let backendProcess;
let frontendProcess;
let quitting = false;

const projectRoot = path.resolve(__dirname, "../..");
const backendFolder = path.join(projectRoot, "backend");
const frontendFolder = path.join(projectRoot, "frontend");

function waitForPort(port, attempts = 60) {
  return new Promise((resolve, reject) => {
    let count = 0;

    function check() {
      const socket = net.createConnection({
        host: "127.0.0.1",
        port
      });

      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });

      socket.once("error", () => {
        socket.destroy();
        count++;

        if (count >= attempts) {
          reject(new Error("Server on port " + port + " did not start."));
        } else {
          setTimeout(check, 500);
        }
      });
    }

    check();
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 850,
    minWidth: 900,
    minHeight: 650,
    title: "My Expense Tracker",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadURL("http" + "://" + "127.0.0.1:5173");
}

app.whenReady().then(async () => {
  try {
    const python = path.join(backendFolder, ".venv", "bin", "python");
    const backendFile = path.join(backendFolder, "app.py");

    backendProcess = spawn(python, [backendFile], {
      cwd: backendFolder,
      env: { ...process.env, PYTHONUNBUFFERED: "1" },
      stdio: "inherit"
    });

    await waitForPort(5000);

    frontendProcess = spawn(
      "npm",
      ["run", "dev", "--", "--host", "127.0.0.1", "--strictPort"],
      {
        cwd: frontendFolder,
        env: process.env,
        stdio: "inherit"
      }
    );

    await waitForPort(5173);

    createWindow();
  } catch (error) {
    dialog.showErrorBox("Expense Tracker Startup Error", error.message);
    app.quit();
  }
});

app.on("before-quit", () => {
  quitting = true;

  if (backendProcess) backendProcess.kill();
  if (frontendProcess) frontendProcess.kill();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0 && !quitting) {
    createWindow();
  }
});
