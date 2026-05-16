import { spawn, exec, execSync } from 'child_process';
import https from 'https';
import fs from 'fs';
import path from 'path';
import { app, shell } from 'electron';
import { SessionManager } from './sessionManager';
import { Logger } from '../utils/logger';
import { ROBLOX_PLAYER_PATHS } from '../utils/constants';

const logger = new Logger('RobloxLauncher');

export interface RunningInstance {
  pid: number;
  name: string;
}

export interface LaunchResult {
  success: boolean;
  pid?: number;
  error?: string;
}

// PowerShell script with inline C# to close Roblox singleton mutex handles
// This allows multiple Roblox instances to run simultaneously
const MUTEX_KILLER_SCRIPT = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.ComponentModel;

public class RobloxMutexKiller
{
    [StructLayout(LayoutKind.Sequential)]
    struct SYSTEM_HANDLE_TABLE_ENTRY_INFO
    {
        public ushort UniqueProcessId;
        public ushort CreatorBackTraceIndex;
        public byte ObjectTypeIndex;
        public byte HandleAttributes;
        public ushort HandleValue;
        public IntPtr Object;
        public uint GrantedAccess;
    }

    [DllImport("ntdll.dll")]
    static extern uint NtQuerySystemInformation(int InfoClass, IntPtr Info, int Size, out int Length);

    [DllImport("ntdll.dll")]
    static extern uint NtQueryObject(IntPtr Handle, int InfoClass, IntPtr Info, int Size, out int Length);

    [DllImport("kernel32.dll", SetLastError=true)]
    static extern IntPtr OpenProcess(uint access, bool inherit, int pid);

    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool DuplicateHandle(IntPtr srcProc, IntPtr srcHandle, IntPtr tgtProc, out IntPtr tgtHandle, uint access, bool inherit, uint options);

    [DllImport("kernel32.dll")]
    static extern IntPtr GetCurrentProcess();

    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr h);

    const uint PROCESS_DUP_HANDLE = 0x0040;
    const uint DUPLICATE_CLOSE_SOURCE = 0x1;
    const uint DUPLICATE_SAME_ACCESS = 0x2;
    const int SystemHandleInformation = 16;
    const int ObjectNameInformation = 1;

    public static int Kill()
    {
        int closed = 0;
        Process[] procs = Process.GetProcessesByName("RobloxPlayerBeta");
        if (procs.Length == 0) return 0;

        int size = 0x100000;
        IntPtr buf = Marshal.AllocHGlobal(size);
        try
        {
            int needed;
            uint status;
            while ((status = NtQuerySystemInformation(SystemHandleInformation, buf, size, out needed)) == 0xC0000004u)
            {
                size *= 2;
                Marshal.FreeHGlobal(buf);
                buf = Marshal.AllocHGlobal(size);
            }
            if (status != 0) return 0;

            long count = Marshal.ReadIntPtr(buf).ToInt64();
            int entrySize = Marshal.SizeOf(typeof(SYSTEM_HANDLE_TABLE_ENTRY_INFO));

            foreach (var proc in procs)
            {
                int pid = proc.Id;
                IntPtr procHandle = OpenProcess(PROCESS_DUP_HANDLE, false, pid);
                if (procHandle == IntPtr.Zero) continue;

                for (long i = 0; i < count; i++)
                {
                    IntPtr entryPtr = buf + IntPtr.Size + (int)(i * entrySize);
                    var entry = (SYSTEM_HANDLE_TABLE_ENTRY_INFO)Marshal.PtrToStructure(entryPtr, typeof(SYSTEM_HANDLE_TABLE_ENTRY_INFO));
                    if (entry.UniqueProcessId != pid) continue;

                    IntPtr dupHandle;
                    if (!DuplicateHandle(procHandle, (IntPtr)entry.HandleValue, GetCurrentProcess(), out dupHandle, 0, false, DUPLICATE_SAME_ACCESS))
                        continue;

                    IntPtr nameBuf = Marshal.AllocHGlobal(0x1000);
                    try
                    {
                        int len;
                        if (NtQueryObject(dupHandle, ObjectNameInformation, nameBuf, 0x1000, out len) == 0)
                        {
                            string name = Marshal.PtrToStringUni(nameBuf + 2 * IntPtr.Size) ?? "";
                            if (name.Contains("ROBLOX_singleton"))
                            {
                                IntPtr dummy;
                                DuplicateHandle(procHandle, (IntPtr)entry.HandleValue, IntPtr.Zero, out dummy, 0, false, DUPLICATE_CLOSE_SOURCE);
                                closed++;
                            }
                        }
                    }
                    finally
                    {
                        Marshal.FreeHGlobal(nameBuf);
                    }
                    CloseHandle(dupHandle);
                }
                CloseHandle(procHandle);
            }
        }
        finally
        {
            Marshal.FreeHGlobal(buf);
        }
        return closed;
    }
}
"@
$result = [RobloxMutexKiller]::Kill()
Write-Output "CLOSED:$result"
`.trim();

export class RobloxLauncher {
  private sessionManager = new SessionManager();

  /**
   * Close the Roblox singleton mutex to allow multiple instances
   */
  private closeSingletonMutex(): Promise<number> {
    return new Promise((resolve) => {
      // Write the PowerShell script to a temp file and execute it
      const tempDir = app?.isReady() ? path.join(app.getPath('userData'), 'data') : path.join(process.env.TEMP || '', 'roblox-acm');
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
      const scriptPath = path.join(tempDir, 'kill-mutex.ps1');
      fs.writeFileSync(scriptPath, MUTEX_KILLER_SCRIPT, 'utf8');

      exec(
        `powershell -NoProfile -ExecutionPolicy Bypass -File "${scriptPath}"`,
        { timeout: 15000 },
        (error, stdout) => {
          if (error) {
            logger.warn(`Mutex killer failed (may be normal if no Roblox running): ${error.message}`);
            resolve(0);
            return;
          }
          const match = stdout.match(/CLOSED:(\d+)/);
          const count = match ? parseInt(match[1], 10) : 0;
          if (count > 0) {
            logger.info(`Closed ${count} Roblox singleton mutex handle(s)`);
          } else {
            logger.info('No Roblox mutex found to close');
          }
          resolve(count);
        }
      );
    });
  }

  async launch(
    accountId: string,
    placeId?: number,
    serverId?: string
  ): Promise<LaunchResult> {
    const cookie = await this.sessionManager.getSessionCookie(accountId);
    if (!cookie) {
      return { success: false, error: 'No session found for this account' };
    }

    try {
      const robloxPath = this.findRobloxPlayer();
      if (!robloxPath) {
        return { success: false, error: 'Roblox Player not found' };
      }

      // Step 0: Close singleton handles in ALL running Roblox instances
      // This prevents the bootstrapper from detecting existing instances
      const closedBefore = await this.closeSingletonMutex();
      logger.info(`Pre-launch: closed ${closedBefore} singleton handle(s)`);

      logger.info(`Launching Roblox for account ${accountId} (placeId: ${placeId || 'none'})`);

      // Get auth ticket for this specific account's cookie
      logger.info(`Requesting auth ticket for account ${accountId}`);
      const authTicket = await this.getAuthTicket(cookie);
      if (!authTicket) {
        return { success: false, error: 'Failed to get auth ticket. Session may be expired.' };
      }
      logger.info(`Auth ticket obtained (length: ${authTicket.length})`);

      if (placeId) {
        // Build protocol URL — goes through bootstrapper which handles game joining correctly
        const browserTrackerId = String(Math.floor(Math.random() * 1e14));
        const launchTime = String(Date.now());

        const placeLauncherUrl = `https://assetgame.roblox.com/game/PlaceLauncher.ashx`
          + `?request=RequestGame`
          + `&browserTrackerId=${browserTrackerId}`
          + `&placeId=${placeId}`
          + `&isPlayTogetherGame=false`
          + (serverId ? `&linkCode=${serverId}` : '');

        const protocolUrl = `roblox-player:1`
          + `+launchmode:play`
          + `+gameinfo:${authTicket}`
          + `+launchtime:${launchTime}`
          + `+placelauncherurl:${encodeURIComponent(placeLauncherUrl)}`
          + `+browsertrackerid:${browserTrackerId}`
          + `+robloxLocale:en_us`
          + `+gameLocale:en_us`;

        logger.info(`Launching via protocol URL for account ${accountId}`);

        try {
          await shell.openExternal(protocolUrl);
          logger.info(`Protocol URL launched for account ${accountId}`);

          // Wait for Roblox to fully start and create its singleton handles
          await new Promise((r) => setTimeout(r, 6000));

          // Close singleton handles so the NEXT launch won't kill this instance
          const closedAfter = await this.closeSingletonMutex();
          logger.info(`Post-launch: closed ${closedAfter} singleton handle(s) for account ${accountId}`);

          return { success: true, pid: 0 };
        } catch (err) {
          logger.error('Failed to open protocol URL', err);
          return { success: false, error: 'Failed to launch via protocol URL' };
        }
      } else {
        // No placeId — spawn directly
        const robloxDir = path.dirname(robloxPath);
        return new Promise((resolve) => {
          const child = spawn(robloxPath, ['--app', '-a', 'https://auth.roblox.com', '-t', authTicket], {
            cwd: robloxDir,
            detached: true,
            stdio: 'ignore',
          });
          child.unref();
          child.on('error', (error) => {
            logger.error('Spawn error', error);
            resolve({ success: false, error: error.message });
          });
          setTimeout(async () => {
            await this.closeSingletonMutex();
            resolve({ success: true, pid: child.pid });
          }, 3000);
        });
      }
    } catch (err) {
      logger.error('Launch error', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      };
    }
  }

  /**
   * Request game join via gamejoin.roblox.com API — returns pre-authenticated join data
   * Each call uses the account's own cookie so different accounts get different sessions
   */
  private requestGameJoin(
    cookie: string,
    placeId: number,
    serverId?: string
  ): Promise<{ joinScriptUrl: string; authenticationUrl: string; authenticationTicket: string | null; status: number } | null> {
    return new Promise((resolve) => {
      // Step 1: Get CSRF token
      const baseHeaders: Record<string, string> = {
        'Cookie': `.ROBLOSECURITY=${cookie}`,
        'Content-Type': 'application/json',
        'Referer': 'https://www.roblox.com/',
        'User-Agent': 'Roblox/WinInet',
        'Origin': 'https://www.roblox.com',
      };

      const body = JSON.stringify({
        placeId: placeId,
        isTeleport: false,
        gameId: null,
        gameJoinAttemptId: this.generateUUID(),
        ...(serverId ? { linkCode: serverId } : {}),
      });

      const doRequest = (csrfToken?: string) => {
        const headers = { ...baseHeaders };
        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        const options = {
          hostname: 'gamejoin.roblox.com',
          path: '/v1/join-game',
          method: 'POST',
          headers,
        };

        const req = https.request(options, (res) => {
          let data = '';
          res.on('data', (chunk: Buffer) => { data += chunk.toString(); });
          res.on('end', () => {
            if (res.statusCode === 403 && !csrfToken) {
              // CSRF token needed — retry
              const token = res.headers['x-csrf-token'] as string | undefined;
              if (token) {
                logger.info('Got CSRF token, retrying game join request');
                doRequest(token);
              } else {
                logger.error('No CSRF token in 403 response');
                resolve(null);
              }
              return;
            }

            if (res.statusCode !== 200) {
              logger.error(`Game join API returned ${res.statusCode}: ${data.substring(0, 300)}`);
              resolve(null);
              return;
            }

            try {
              const json = JSON.parse(data);
              logger.info(`Game join API status: ${json.status}, jobId: ${json.jobId || 'none'}`);

              if (json.joinScriptUrl) {
                resolve({
                  joinScriptUrl: json.joinScriptUrl,
                  authenticationUrl: json.authenticationUrl || 'https://auth.roblox.com',
                  authenticationTicket: json.authenticationTicket || null,
                  status: json.status,
                });
              } else {
                logger.error(`Game join missing joinScriptUrl: ${JSON.stringify(json).substring(0, 500)}`);
                resolve(null);
              }
            } catch (e) {
              logger.error(`Failed to parse game join response: ${data.substring(0, 200)}`);
              resolve(null);
            }
          });
        });

        req.on('error', (err) => {
          logger.error('Game join request failed', err);
          resolve(null);
        });

        req.write(body);
        req.end();
      };

      doRequest();
    });
  }

  private generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  private getAuthTicket(cookie: string): Promise<string | null> {
    return new Promise((resolve) => {
      const options = {
        hostname: 'auth.roblox.com',
        path: '/v1/authentication-ticket',
        method: 'POST',
        headers: {
          'Cookie': `.ROBLOSECURITY=${cookie}`,
          'Content-Type': 'application/json',
          'Referer': 'https://www.roblox.com/',
        },
      };

      const req = https.request(options, (res) => {
        // First request returns 403 with x-csrf-token — retry with token
        if (res.statusCode === 403) {
          const csrfToken = res.headers['x-csrf-token'];
          if (!csrfToken) {
            logger.error('No CSRF token returned');
            resolve(null);
            return;
          }

          // Retry with CSRF token
          const retryOptions = {
            ...options,
            headers: {
              ...options.headers,
              'X-CSRF-TOKEN': csrfToken,
            },
          };

          const retryReq = https.request(retryOptions, (retryRes) => {
            const ticket = retryRes.headers['rbx-authentication-ticket'] as string | undefined;
            if (ticket) {
              logger.info('Auth ticket obtained successfully');
              resolve(ticket);
            } else {
              logger.error(`Auth ticket request failed with status ${retryRes.statusCode}`);
              resolve(null);
            }
            retryRes.resume();
          });

          retryReq.on('error', (err) => {
            logger.error('Auth ticket retry request failed', err);
            resolve(null);
          });

          retryReq.end();
        } else if (res.statusCode === 200 || res.statusCode === 201) {
          const ticket = res.headers['rbx-authentication-ticket'] as string | undefined;
          resolve(ticket || null);
        } else {
          logger.error(`Auth ticket request returned status ${res.statusCode}`);
          resolve(null);
        }
        res.resume();
      });

      req.on('error', (err) => {
        logger.error('Auth ticket request failed', err);
        resolve(null);
      });

      req.end();
    });
  }

  private findRobloxPlayer(): string | null {
    for (const basePath of ROBLOX_PLAYER_PATHS) {
      if (!fs.existsSync(basePath)) continue;

      try {
        const versions = fs.readdirSync(basePath);
        for (const version of versions) {
          const playerPath = path.join(basePath, version, 'RobloxPlayerBeta.exe');
          if (fs.existsSync(playerPath)) {
            return playerPath;
          }
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  /**
   * Launch multiple accounts sequentially with automatic mutex handling
   */
  async multiLaunch(
    accountIds: string[],
    placeId?: number,
    serverId?: string,
    onProgress?: (index: number, accountId: string, status: 'launching' | 'done' | 'error', error?: string) => void
  ): Promise<{ total: number; success: number; failed: string[] }> {
    let success = 0;
    const failed: string[] = [];

    for (let i = 0; i < accountIds.length; i++) {
      const accountId = accountIds[i];
      onProgress?.(i, accountId, 'launching');

      try {
        const result = await this.launch(accountId, placeId, serverId);
        if (result.success) {
          success++;
          onProgress?.(i, accountId, 'done');
        } else {
          failed.push(accountId);
          onProgress?.(i, accountId, 'error', result.error);
        }
      } catch (err) {
        failed.push(accountId);
        onProgress?.(i, accountId, 'error', err instanceof Error ? err.message : 'Unknown error');
      }

      // Wait between launches — launch() already waits 6s + closes mutex internally
      if (i < accountIds.length - 1) {
        logger.info(`Waiting 5s before next launch (${i + 1}/${accountIds.length})...`);
        await new Promise((r) => setTimeout(r, 5000));
      }
    }

    logger.info(`Multi-launch complete: ${success}/${accountIds.length} succeeded`);
    return { total: accountIds.length, success, failed };
  }

  async getRunningInstances(): Promise<RunningInstance[]> {
    return new Promise((resolve) => {
      try {
        const output = execSync(
          'tasklist /FI "IMAGENAME eq RobloxPlayerBeta.exe" /FO CSV /NH',
          { encoding: 'utf8' }
        );

        const instances: RunningInstance[] = [];
        const lines = output.trim().split('\n');

        for (const line of lines) {
          const match = line.match(/"([^"]+)","(\d+)"/);
          if (match) {
            instances.push({
              name: match[1],
              pid: parseInt(match[2], 10),
            });
          }
        }

        resolve(instances);
      } catch {
        resolve([]);
      }
    });
  }

  async killProcess(pid: number): Promise<void> {
    return new Promise((resolve, reject) => {
      exec(`taskkill /PID ${pid} /F`, (error) => {
        if (error) {
          logger.error(`Failed to kill process ${pid}`, error);
          reject(error);
        } else {
          logger.info(`Process ${pid} killed`);
          resolve();
        }
      });
    });
  }
}

// --- Placeholder: FPS Unlocker Integration ---
export class FpsUnlocker {
  // TODO: Implement FPS unlocker integration
  // This would detect and launch an FPS unlocker alongside Roblox
  async launch(): Promise<void> {
    logger.info('FPS Unlocker: placeholder - not implemented');
  }

  async isRunning(): Promise<boolean> {
    return false;
  }
}

// --- Placeholder: Auto-Join Private Server ---
export class PrivateServerJoiner {
  // TODO: Implement auto-join private server
  // This would parse private server links and join them
  async join(_privateServerLink: string): Promise<LaunchResult> {
    logger.info('Private Server Joiner: placeholder - not implemented');
    return { success: false, error: 'Not implemented' };
  }
}

// --- Placeholder: Plugin System ---
export interface Plugin {
  name: string;
  version: string;
  onBeforeLaunch?: (accountId: string) => Promise<void>;
  onAfterLaunch?: (accountId: string, pid: number) => Promise<void>;
}

export class PluginManager {
  private plugins: Plugin[] = [];

  registerPlugin(plugin: Plugin): void {
    this.plugins.push(plugin);
    logger.info(`Plugin registered: ${plugin.name} v${plugin.version}`);
  }

  async runBeforeLaunch(accountId: string): Promise<void> {
    for (const plugin of this.plugins) {
      if (plugin.onBeforeLaunch) {
        await plugin.onBeforeLaunch(accountId);
      }
    }
  }

  async runAfterLaunch(accountId: string, pid: number): Promise<void> {
    for (const plugin of this.plugins) {
      if (plugin.onAfterLaunch) {
        await plugin.onAfterLaunch(accountId, pid);
      }
    }
  }

  getPlugins(): Plugin[] {
    return [...this.plugins];
  }
}
