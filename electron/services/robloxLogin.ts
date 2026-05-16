import { BrowserWindow, session } from 'electron';
import { Logger } from '../utils/logger';

const logger = new Logger('RobloxLogin');

const ROBLOX_LOGIN_URL = 'https://www.roblox.com/login';
const ROBLOX_HOME_URL = 'https://www.roblox.com/home';
const COOKIE_NAME = '.ROBLOSECURITY';

interface LoginResult {
  success: boolean;
  cookie?: string;
  error?: string;
}

export function openRobloxLogin(parentWindow: BrowserWindow | null): Promise<LoginResult> {
  return new Promise((resolve) => {
    // Create a separate session partition so cookies don't leak between accounts
    const partition = `roblox-login-${Date.now()}`;
    const loginSession = session.fromPartition(partition);

    const loginWindow = new BrowserWindow({
      width: 480,
      height: 720,
      parent: parentWindow ?? undefined,
      modal: true,
      show: false,
      resizable: true,
      minimizable: false,
      maximizable: false,
      title: 'Login to Roblox',
      backgroundColor: '#1a1a2e',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        session: loginSession,
      },
    });

    let resolved = false;

    const finish = (result: LoginResult) => {
      if (resolved) return;
      resolved = true;
      loginWindow.close();
      resolve(result);
    };

    // Check cookies after each navigation to detect successful login
    const checkForLoginCookie = async () => {
      try {
        const cookies = await loginSession.cookies.get({ name: COOKIE_NAME });
        const roblosecurity = cookies.find((c) => c.name === COOKIE_NAME);
        if (roblosecurity && roblosecurity.value) {
          logger.info('Login successful — cookie captured');
          finish({ success: true, cookie: roblosecurity.value });
        }
      } catch (err) {
        logger.error('Failed to check cookies', err);
      }
    };

    // Listen for navigation events — user may be redirected to home after login
    loginWindow.webContents.on('did-navigate', (_event, url) => {
      logger.info(`Navigated to: ${url}`);
      // After login, Roblox redirects to /home or similar
      if (url.startsWith(ROBLOX_HOME_URL) || url.includes('roblox.com/home')) {
        checkForLoginCookie();
      }
    });

    loginWindow.webContents.on('did-navigate-in-page', (_event, url) => {
      if (url.startsWith(ROBLOX_HOME_URL) || url.includes('roblox.com/home')) {
        checkForLoginCookie();
      }
    });

    // Also poll cookies periodically in case redirect detection misses it
    const pollInterval = setInterval(() => {
      if (resolved || loginWindow.isDestroyed()) {
        clearInterval(pollInterval);
        return;
      }
      checkForLoginCookie();
    }, 2000);

    loginWindow.on('closed', () => {
      clearInterval(pollInterval);
      if (!resolved) {
        resolved = true;
        resolve({ success: false, error: 'Login window closed by user' });
      }
    });

    loginWindow.once('ready-to-show', () => {
      loginWindow.show();
    });

    loginWindow.loadURL(ROBLOX_LOGIN_URL);
    logger.info('Roblox login window opened');
  });
}
