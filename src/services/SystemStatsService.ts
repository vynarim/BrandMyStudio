import * as dns from 'dns';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { Metric, SystemStats } from '../protocol';

interface CpuSample {
  busy: number;
  total: number;
}

/** Sonde réseau : bien plus lente que le reste, elle a sa propre cadence. */
const NETWORK_INTERVAL_MS = 30_000;
const NETWORK_TIMEOUT_MS = 2_000;

/**
 * Statistiques système. **Valeurs mesurées uniquement** : toute métrique non
 * mesurable vaut `null` et le webview affiche « Non disponible ». Jamais de
 * zéro, jamais d'estimation (PLAN §2).
 */
export class SystemStatsService {
  private previousCpu: CpuSample | undefined;
  private network: { online: boolean } | null = null;
  private networkCheckedAt = 0;
  private networkInFlight = false;

  /**
   * Le CPU se mesure par **différence** entre deux relevés : au tout premier
   * appel il n'y a rien à comparer, et la tuile dit « Non disponible » plutôt
   * que d'afficher un pourcentage calculé depuis le démarrage de la machine.
   */
  sample(): SystemStats {
    return {
      cpu: this.cpu(),
      ram: ram(),
      disk: disk(),
      network: this.networkStatus(),
    };
  }

  private cpu(): Metric | null {
    const current = cpuSample();
    const previous = this.previousCpu;
    this.previousCpu = current;

    if (!previous) {
      return null;
    }

    const busy = current.busy - previous.busy;
    const total = current.total - previous.total;
    if (total <= 0) {
      return null;
    }

    const percent = (busy / total) * 100;
    return { percent, label: `${Math.round(percent)} %` };
  }

  /**
   * Connectivité seule, jamais de débit. La sonde est asynchrone et ne bloque
   * pas le relevé : on rend la dernière valeur connue et on rafraîchit en
   * arrière-plan.
   */
  private networkStatus(): { online: boolean } | null {
    const now = Date.now();
    if (!this.networkInFlight && now - this.networkCheckedAt > NETWORK_INTERVAL_MS) {
      this.networkInFlight = true;
      void probeNetwork().then((online) => {
        this.network = { online };
        this.networkCheckedAt = Date.now();
        this.networkInFlight = false;
      });
    }
    return this.network;
  }
}

function cpuSample(): CpuSample {
  let busy = 0;
  let total = 0;
  for (const core of os.cpus()) {
    const t = core.times;
    busy += t.user + t.nice + t.sys + t.irq;
    total += t.user + t.nice + t.sys + t.irq + t.idle;
  }
  return { busy, total };
}

function ram(): Metric | null {
  const total = os.totalmem();
  const free = os.freemem();
  if (!Number.isFinite(total) || total <= 0) {
    return null;
  }
  const used = total - free;
  return {
    percent: (used / total) * 100,
    label: `${gigabytes(used)} / ${gigabytes(total)} Go`,
  };
}

/**
 * `fs.statfs` derrière un feature-detect : absent des versions de Node
 * antérieures à 18.15. Indisponible → « Non disponible », **pas** de
 * shell-out PowerShell (PLAN §6).
 */
function disk(): Metric | null {
  const statfs = (fs as { statfsSync?: (p: string) => fs.StatsFs }).statfsSync;
  if (typeof statfs !== 'function') {
    return null;
  }

  try {
    const root = path.parse(os.homedir()).root;
    const stat = statfs(root);
    const total = Number(stat.blocks) * Number(stat.bsize);
    const free = Number(stat.bavail) * Number(stat.bsize);
    if (!Number.isFinite(total) || total <= 0) {
      return null;
    }
    const freeRatio = free / total;
    return {
      // La barre représente l'occupation, le libellé l'espace libre — comme
      // la maquette.
      percent: (1 - freeRatio) * 100,
      label: `${Math.round(freeRatio * 100)} % libre`,
    };
  } catch {
    return null;
  }
}

/**
 * Résolution DNS avec timeout court. `resolver.cancel()` est le seul moyen
 * d'interrompre : sans lui, une requête DNS peut pendre bien au-delà de nos
 * 2 secondes et empiler les sondes.
 */
function probeNetwork(): Promise<boolean> {
  return new Promise((resolve) => {
    const resolver = new dns.promises.Resolver({ timeout: NETWORK_TIMEOUT_MS, tries: 1 });
    const timer = setTimeout(() => {
      resolver.cancel();
      resolve(false);
    }, NETWORK_TIMEOUT_MS);

    resolver
      .resolve4('one.one.one.one')
      .then(() => resolve(true))
      .catch(() => resolve(false))
      .finally(() => clearTimeout(timer));
  });
}

function gigabytes(bytes: number): string {
  return (bytes / 1024 ** 3).toFixed(1);
}
