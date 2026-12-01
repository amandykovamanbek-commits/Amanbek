// See all configuration options: https://remotion.dev/docs/config
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
// Браузер из Playwright: Remotion не может скачать свой в этой среде.
Config.setBrowserExecutable("/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell");
// WebGL без видеокарты
Config.setChromiumOpenGlRenderer("angle");
