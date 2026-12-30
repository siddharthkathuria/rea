import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const appName = /^[\p{L}\p{N}][\p{L}\p{N} ._+&'-]{0,60}$/u;

export function safeUrl(source) {
  try {
    const url = new URL(source);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export async function openApp(
  name,
  { platform = process.platform, runner = run } = {},
) {
  if (!appName.test(name)) return false;
  const plans = {
    darwin: ["open", ["-a", name]],
    win32: [
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "Start-Process -FilePath $env:LADDOO_APP",
      ],
      { env: { ...process.env, LADDOO_APP: name } },
    ],
    linux: ["gtk-launch", [name.toLowerCase().replace(/ /g, "-")]],
  };
  const [file, args, options = {}] = plans[platform] ?? plans.linux;
  try {
    await runner(file, args, { timeout: 10000, windowsHide: true, ...options });
    return true;
  } catch {
    return false;
  }
}

export async function setDarkMode(
  on,
  { platform = process.platform, runner = run } = {},
) {
  if (platform !== "darwin") return false;
  try {
    await runner(
      "osascript",
      [
        "-e",
        `tell application "System Events" to tell appearance preferences to set dark mode to ${on ? "true" : "false"}`,
      ],
      { timeout: 30000 },
    );
    return true;
  } catch {
    return false;
  }
}
