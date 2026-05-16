import { execSync } from 'child_process';
import { Logger } from '../utils/logger';
import { RobloxLauncher } from './robloxLauncher';
import { AccountManager } from './accountManager';

const logger = new Logger('InstanceMonitor');

export interface MonitoredInstance {
  accountId: string;
  accountName: string;
  robloxUserId: string;
  pid: number;
  placeId?: number;
  serverId?: string;
  status: 'running' | 'disconnected' | 'relaunching' | 'dead';
  lastLog: string;
  startedAt: number;
  disconnectCount: number;
}

interface QueueItem {
  accountId: string;
  reason: string;
}

export class InstanceMonitor {
  private instances: Map<string, MonitoredInstance> = new Map();
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private launcher: RobloxLauncher;
  private accountManager: AccountManager;
  private autoRelaunch = true;
  private onUpdate?: () => void;

  // FIFO relaunch queue
  private relaunchQueue: QueueItem[] = [];
  private queueProcessing = false;

  constructor(launcher: RobloxLauncher) {
    this.launcher = launcher;
    this.accountManager = new AccountManager();
  }

  setOnUpdate(cb: () => void) {
    this.onUpdate = cb;
  }

  setAutoRelaunch(enabled: boolean) {
    this.autoRelaunch = enabled;
    logger.info(`Auto-relaunch ${enabled ? 'enabled' : 'disabled'}`);
  }

  getAutoRelaunch(): boolean {
    return this.autoRelaunch;
  }

  /**
   * Register a launched instance for monitoring.
   * Finds PID, then resolves.
   */
  async registerInstance(
    accountId: string,
    accountName: string,
    placeId?: number,
    serverId?: string
  ): Promise<void> {
    const account = await this.accountManager.getAccountById(accountId);
    const robloxUserId = account?.roblox_user_id || '';

    // Find the PID by scanning running Roblox processes
    const pid = this.findNewRobloxPid();

    const instance: MonitoredInstance = {
      accountId,
      accountName,
      robloxUserId,
      pid,
      placeId,
      serverId,
      status: 'running',
      lastLog: 'Running',
      startedAt: Date.now(),
      disconnectCount: 0,
    };

    this.instances.set(accountId, instance);
    logger.info(`Registered instance: ${accountName} (pid: ${pid}, userId: ${robloxUserId})`);
    this.notifyUpdate();
  }

  /**
   * Find the most recent Roblox PID that isn't already tracked
   */
  private findNewRobloxPid(): number {
    try {
      const output = execSync(
        'tasklist /FI "IMAGENAME eq RobloxPlayerBeta.exe" /FO CSV /NH',
        { encoding: 'utf8' }
      );
      const trackedPids = new Set(
        Array.from(this.instances.values()).map((i) => i.pid)
      );

      const lines = output.trim().split('\n');
      for (const line of lines.reverse()) {
        const match = line.match(/"[^"]+","(\d+)"/);
        if (match) {
          const pid = parseInt(match[1], 10);
          if (!trackedPids.has(pid)) return pid;
        }
      }
    } catch {
      // ignore
    }
    return 0;
  }

  /**
   * Check presence for a single user via Roblox API
   * Returns userPresenceType: 0=Offline, 1=Online, 2=InGame, 3=InStudio, 4=Invisible
   */
  private async checkPresence(robloxUserId: string): Promise<number> {
    try {
      const res = await fetch('https://presence.roblox.com/v1/presence/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIds: [parseInt(robloxUserId, 10)] }),
      });

      if (!res.ok) return -1;

      const data = await res.json() as { userPresences?: { userPresenceType: number }[] };
      return data?.userPresences?.[0]?.userPresenceType ?? -1;
    } catch {
      return -1;
    }
  }

  /**
   * Handle a disconnect — kill PID, enqueue relaunch
   */
  private async handleDisconnect(accountId: string, reason: string) {
    const instance = this.instances.get(accountId);
    if (!instance) return;
    if (instance.status === 'relaunching' || instance.status === 'dead')
      return;

    instance.status = 'disconnected';
    instance.lastLog = `Disconnected: ${reason}`;
    instance.disconnectCount++;
    this.notifyUpdate();

    logger.info(
      `Disconnect detected for ${instance.accountName}: ${reason} (count: ${instance.disconnectCount})`
    );

    // Force-kill old PID
    if (instance.pid > 0) {
      try {
        execSync(`taskkill /PID ${instance.pid} /F /T`, { encoding: 'utf8' });
        logger.info(`Force-killed PID ${instance.pid}`);
      } catch {
        logger.info(`PID ${instance.pid} already dead`);
      }
      instance.pid = 0;
    }

    // Auto-relaunch via queue
    if (this.autoRelaunch && instance.placeId) {
      instance.status = 'relaunching';
      instance.lastLog = 'Queued for relaunch...';
      this.notifyUpdate();
      this.enqueueRelaunch(accountId, reason);
    } else {
      instance.status = 'dead';
      this.notifyUpdate();
    }
  }

  /**
   * Add to FIFO relaunch queue
   */
  private enqueueRelaunch(accountId: string, reason: string) {
    if (this.relaunchQueue.some((q) => q.accountId === accountId)) return;
    this.relaunchQueue.push({ accountId, reason });
    logger.info(`Queued relaunch for ${accountId} (queue size: ${this.relaunchQueue.length})`);
    this.processQueue();
  }

  /**
   * Process the FIFO queue one at a time
   */
  private async processQueue() {
    if (this.queueProcessing) return;
    this.queueProcessing = true;

    while (this.relaunchQueue.length > 0) {
      const item = this.relaunchQueue.shift()!;
      const instance = this.instances.get(item.accountId);
      if (!instance || !instance.placeId) continue;

      // Check presence before joining — if already in game, skip
      if (instance.robloxUserId) {
        const presence = await this.checkPresence(instance.robloxUserId);
        if (presence === 2) {
          instance.status = 'running';
          instance.lastLog = 'Already in game — skipped relaunch';
          logger.info(`${instance.accountName} already in game, skipping relaunch`);
          this.notifyUpdate();
          continue;
        }
      }

      instance.lastLog = 'Waiting 30s before relaunch...';
      this.notifyUpdate();

      logger.info(`Processing relaunch: ${instance.accountName} → place ${instance.placeId}`);

      // Delay before relaunch
      await new Promise((r) => setTimeout(r, 30000));

      // Double-check presence right before launch
      if (instance.robloxUserId) {
        const presence2 = await this.checkPresence(instance.robloxUserId);
        const label2 = ['Offline', 'Online', 'InGame', 'InStudio', 'Invisible'][presence2] || 'Unknown';
        logger.info(`Pre-launch presence check for ${instance.accountName}: ${label2}`);
        if (presence2 === 2) {
          instance.status = 'running';
          instance.lastLog = 'Already in game — skipped relaunch';
          logger.info(`${instance.accountName} back in game, skipping relaunch`);
          this.notifyUpdate();
          continue;
        }
      }

      try {
        const result = await this.launcher.launch(
          item.accountId,
          instance.placeId,
          instance.serverId
        );

        if (result.success) {
          instance.pid = this.findNewRobloxPid();
          instance.status = 'running';
          instance.lastLog = 'Relaunched successfully';
          instance.startedAt = Date.now();
          logger.info(`${instance.accountName} relaunched: pid=${instance.pid}`);
        } else {
          instance.status = 'dead';
          instance.lastLog = `Relaunch failed: ${result.error}`;
          logger.error(`Relaunch failed for ${instance.accountName}: ${result.error}`);
        }
      } catch (err) {
        instance.status = 'dead';
        instance.lastLog = 'Relaunch error';
        logger.error('Relaunch error', err);
      }

      this.notifyUpdate();

      // Gap between queue items
      if (this.relaunchQueue.length > 0) {
        await new Promise((r) => setTimeout(r, 3000));
      }
    }

    this.queueProcessing = false;
  }

  /**
   * Start periodic presence polling for all monitored instances.
   * If userPresenceType != 2, trigger disconnect.
   */
  startMonitoring() {
    if (this.pollTimer) return;

    // Poll every 1 minute
    this.pollTimer = setInterval(() => this.pollPresences(), 60000);
    logger.info('Instance monitoring started (presence polling every 1 minute)');
  }

  private async pollPresences() {
    for (const [accountId, instance] of this.instances) {
      if (instance.status !== 'running') continue;
      if (!instance.robloxUserId) continue;

      const presence = await this.checkPresence(instance.robloxUserId);

      if (presence === -1) {
        // API error — skip this cycle
        logger.warn(`Presence check failed for ${instance.accountName}, skipping`);
        continue;
      }

      const label = ['Offline', 'Online', 'InGame', 'InStudio', 'Invisible'][presence] || 'Unknown';
      instance.lastLog = `Presence: ${label}`;
      this.notifyUpdate();

      if (presence !== 2) {
        logger.info(`${instance.accountName} is NOT in game (presence: ${label}) → waiting 15s to confirm...`);
        instance.lastLog = `Not in game (${label}) — confirming in 15s...`;
        this.notifyUpdate();

        // Wait 15s then check again to confirm
        await new Promise((r) => setTimeout(r, 15000));
        const presence2 = await this.checkPresence(instance.robloxUserId);
        const label2 = ['Offline', 'Online', 'InGame', 'InStudio', 'Invisible'][presence2] || 'Unknown';

        if (presence2 === 2) {
          logger.info(`${instance.accountName} is back in game after recheck — no action`);
          instance.lastLog = `Presence: InGame (confirmed)`;
          this.notifyUpdate();
          continue;
        }

        logger.info(`${instance.accountName} confirmed NOT in game (${label2}) → disconnect`);
        this.handleDisconnect(accountId, `Not in game (${label2})`);
      }
    }
  }

  stopMonitoring() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    logger.info('Instance monitoring stopped');
  }

  /**
   * Remove an instance from monitoring + kill its PID
   */
  removeInstance(accountId: string) {
    const instance = this.instances.get(accountId);
    if (instance && instance.pid > 0) {
      try {
        execSync(`taskkill /PID ${instance.pid} /F /T`, { encoding: 'utf8' });
        logger.info(`Killed PID ${instance.pid} (removed ${instance.accountName})`);
      } catch {
        logger.info(`PID ${instance.pid} already dead`);
      }
    }
    this.relaunchQueue = this.relaunchQueue.filter((q) => q.accountId !== accountId);
    this.instances.delete(accountId);
    this.notifyUpdate();
  }

  /**
   * Get all monitored instances
   */
  getInstances(): MonitoredInstance[] {
    return Array.from(this.instances.values());
  }

  /**
   * Manually trigger relaunch for a specific account
   */
  async manualRelaunch(accountId: string) {
    const instance = this.instances.get(accountId);
    if (!instance) return;

    if (instance.pid > 0) {
      try {
        execSync(`taskkill /PID ${instance.pid} /F /T`, { encoding: 'utf8' });
      } catch {
        // ignore
      }
    }

    await this.handleDisconnect(accountId, 'Manual relaunch');
  }

  private notifyUpdate() {
    this.onUpdate?.();
  }
}
