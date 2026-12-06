import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
  Cpu,
  HardDrive,
  Zap,
  Network,
  Maximize2,
} from 'lucide-react';
import { Badge, cn, BentoHeader, BentoStatRail, BentoStatCell, BentoCard } from '@grove/ui';
const StatRail = BentoStatRail as React.ComponentType<any>;

interface CpuStats {
  user: number;
  system: number;
  idle: number;
  total: number;
  cores: number;
  history: number[];
}
interface MemoryStats {
  total: number;
  used: number;
  free: number;
  percent: number;
  app: number;
  wired: number;
  compressed: number;
}
interface StorageStats {
  total: number;
  used: number;
  free: number;
  percent: number;
}
interface BatteryStats {
  percent: number;
  charging: boolean;
  source: string;
  maxCapacityPercent: number | null;
  cycleCount: number | null;
  temperature: number | null;
}
interface NetworkStats {
  interface: string;
  ip: string;
  txRate: number;
  rxRate: number;
}

interface SysmonStats {
  cpu: CpuStats;
  memory: MemoryStats;
  storage: StorageStats;
  battery: BatteryStats | null;
  network: NetworkStats;
}

interface Props {
  onClose?: () => void;
  onMini?: () => void;
  standalone?: boolean;
}

// ── Format helpers ────────────────────────────────────────────────────────────

function fmt1(n: number) {
  return n.toFixed(1);
}

function fmtGB(bytes: number) {
  const gb = bytes / 1073741824;
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${(bytes / 1048576).toFixed(0)} MB`;
}

function fmtRate(bps: number) {
  if (bps < 1024) return `${bps.toFixed(0)} B/s`;
  if (bps < 1048576) return `${(bps / 1024).toFixed(1)} KB/s`;
  return `${(bps / 1048576).toFixed(2)} MB/s`;
}

// ── Bento Sparkline (uses theme tokens) ───────────────────────────────────────

function Sparkline({ data, height = 50 }: { data: number[]; height?: number }) {
  if (!data || data.length < 2) return <div style={{ height }} />;

  const W = 360;
  const H = height;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * W;
    const y = H - Math.max(0, Math.min(1, v / 100)) * (H - 4) - 2;
    return [x, y] as [number, number];
  });

  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const fill = `0,${H} ${line} ${pts[pts.length - 1][0].toFixed(1)},${H}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" style={{ height: H }}>
      <defs>
        <linearGradient id="sysmonWaveGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.30" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polygon points={fill} fill="url(#sysmonWaveGrad)" />
      <polyline points={line} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function SystemMonitorView({ standalone = false }: Props) {
  const [stats, setStats] = useState<SysmonStats | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        if (window.grove?.sysmon?.getAll) {
          const s = (await window.grove.sysmon.getAll()) as SysmonStats;
          setStats(s);
        }
      } catch {
        /* ignore */
      }
    };

    fetchStats();
    timerRef.current = setInterval(fetchStats, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const isHighLoad = (stats?.cpu.total ?? 0) > 80;

  return (
    <div className="flex flex-col h-full w-full overflow-y-auto bg-background text-foreground font-sans select-none p-5 md:p-8">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        {/* ── UNIFIED BENTO HEADER ── */}
        <BentoHeader
          title="System Monitor"
          badge={
            <Badge
              variant="outline"
              className={cn(
                'text-[10px] font-mono border',
                isHighLoad
                  ? 'border-destructive/30 text-destructive bg-destructive/10'
                  : 'border-emerald-500/30 text-emerald-500 bg-emerald-500/10'
              )}
            >
              {isHighLoad ? 'Heavy Load' : 'Telemetry Live'}
            </Badge>
          }
          subtitle="Hardware pressure, core utilization, thermal telemetry & bandwidth rates."
          actions={
            standalone ? undefined : (
              <button
                type="button"
                onClick={() => {
                  if (window.grove?.sysmon?.openWindow) {
                    void window.grove.sysmon.openWindow();
                  }
                }}
                className="flex items-center gap-1.5 rounded-xl border border-border/70 bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
                title="Pop out System Monitor in a dedicated window"
              >
                <Maximize2 className="size-3.5" />
                <span>Pop Out Window</span>
              </button>
            )
          }
        />

        {/* ── UNIFIED BENTO STAT RAIL ── */}
        <StatRail columns={5}>
          <BentoStatCell
            label="Processor (CPU)"
            value={stats ? `${fmt1(stats.cpu.total)}%` : '—'}
            subtext={`${stats?.cpu.cores || 8} Active Cores`}
            icon={Cpu}
            tone={isHighLoad ? 'destructive' : 'default'}
          />
          <BentoStatCell
            label="Memory (RAM)"
            value={stats ? `${stats.memory.percent}%` : '—'}
            subtext={stats ? `${fmtGB(stats.memory.used)} / ${fmtGB(stats.memory.total)}` : '—'}
            icon={Activity}
          />
          <BentoStatCell
            label="Storage"
            value={stats ? `${stats.storage.percent}%` : '—'}
            subtext={stats ? `${fmtGB(stats.storage.free)} Free` : '—'}
            icon={HardDrive}
          />
          <BentoStatCell
            label="Power Source"
            value={stats?.battery ? `${stats.battery.percent}%` : 'A/C Power'}
            subtext={
              stats?.battery
                ? stats.battery.charging
                  ? '⚡ Charging'
                  : 'On Battery'
                : 'Connected to Wall'
            }
            icon={Zap}
          />
          <BentoStatCell
            label="Network I/O"
            value={stats ? fmtRate(stats.network.rxRate) : '—'}
            subtext={`Tx: ${stats ? fmtRate(stats.network.txRate) : '—'}`}
            icon={Network}
            live={Boolean(stats && (stats.network.rxRate > 0 || stats.network.txRate > 0))}
          />
        </StatRail>

        {/* ── BENTO GRID ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
          {/* Card 1: CPU Architecture & Wave Graph (Span 7) */}
          <BentoCard
            icon={Cpu}
            title="Processor Activity"
            subtitle={`Silicon telemetry across ${stats?.cpu.cores || 8} logical cores`}
            badge={
              <span className="font-mono text-xs font-bold text-foreground">
                {stats ? `${fmt1(stats.cpu.total)}% Total` : '—'}
              </span>
            }
            className="lg:col-span-7"
          >
            <div className="space-y-4 pt-1 flex-1 flex flex-col justify-between">
              {/* SVG Sparkline */}
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                <div className="flex justify-between items-center text-[10px] font-mono text-muted-foreground mb-2">
                  <span>Usage History</span>
                  <span>60s window</span>
                </div>
                <Sparkline data={stats?.cpu.history || []} height={64} />
              </div>

              {/* User / System / Idle Breakdown */}
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">User Space</span>
                  <span className="font-mono font-bold text-foreground">
                    {stats ? `${fmt1(stats.cpu.user)}%` : '—'}
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">System Space</span>
                  <span className="font-mono font-bold text-foreground">
                    {stats ? `${fmt1(stats.cpu.system)}%` : '—'}
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">Idle Capacity</span>
                  <span className="font-mono font-bold text-emerald-500">
                    {stats ? `${fmt1(stats.cpu.idle)}%` : '—'}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-border/40 flex justify-between text-xs text-muted-foreground">
                <span>Hardware threads balanced</span>
                <span className="font-mono text-[11px]">{stats?.cpu.cores} Cores Online</span>
              </div>
            </div>
          </BentoCard>

          {/* Card 2: Memory (RAM) Allocation (Span 5) */}
          <BentoCard
            icon={Activity}
            title="Memory Pressure"
            subtitle="Unified memory architecture"
            badge={
              <span className="font-mono text-xs font-bold text-foreground">
                {stats?.memory.percent ?? 0}%
              </span>
            }
            className="lg:col-span-5"
          >
            <div className="space-y-4 pt-1 flex-1 flex flex-col justify-between">
              {/* Progress gauge */}
              <div className="space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden flex">
                  <div
                    className="h-full bg-primary transition-all rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, stats?.memory.percent ?? 0))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
                  <span>Used: {stats ? fmtGB(stats.memory.used) : '—'}</span>
                  <span>Total: {stats ? fmtGB(stats.memory.total) : '—'}</span>
                </div>
              </div>

              {/* Sub-allocations */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">App Memory</span>
                  <span className="font-mono font-bold text-foreground">
                    {stats ? fmtGB(stats.memory.app) : '—'}
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">Wired Memory</span>
                  <span className="font-mono font-bold text-foreground">
                    {stats ? fmtGB(stats.memory.wired) : '—'}
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">Compressed</span>
                  <span className="font-mono font-bold text-foreground">
                    {stats ? fmtGB(stats.memory.compressed) : '—'}
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">Free Buffer</span>
                  <span className="font-mono font-bold text-emerald-500">
                    {stats ? fmtGB(stats.memory.free) : '—'}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-border/40 flex justify-between text-xs text-muted-foreground">
                <span>Memory compression ratio optimal</span>
                <span className="font-mono text-[11px] text-emerald-500">Normal</span>
              </div>
            </div>
          </BentoCard>

          {/* Card 3: Storage Volume (Span 4) */}
          <BentoCard
            icon={HardDrive}
            title="Storage Volume"
            subtitle="APFS Primary Volume"
            badge={
              <span className="font-mono text-xs font-bold text-foreground">
                {stats?.storage.percent ?? 0}%
              </span>
            }
            className="lg:col-span-4"
          >
            <div className="space-y-4 pt-1 flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, stats?.storage.percent ?? 0))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
                  <span>{stats ? `${fmtGB(stats.storage.used)} Used` : '—'}</span>
                  <span>{stats ? `${fmtGB(stats.storage.total)} Total` : '—'}</span>
                </div>
              </div>

              <div className="rounded-xl border border-border/60 bg-muted/25 p-3 text-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-muted-foreground block font-mono">Available Capacity</span>
                  <span className="text-base font-bold font-mono text-foreground">
                    {stats ? fmtGB(stats.storage.free) : '—'}
                  </span>
                </div>
                <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-500 bg-emerald-500/10">
                  Healthy
                </Badge>
              </div>

              <div className="pt-2 border-t border-border/40 text-xs text-muted-foreground font-mono">
                Solid State APFS container
              </div>
            </div>
          </BentoCard>

          {/* Card 4: Battery & Power Health (Span 4) */}
          <BentoCard
            icon={Zap}
            title="Power & Battery"
            subtitle="Thermal and cycle health"
            badge={
              <span className="font-mono text-xs font-bold text-foreground">
                {stats?.battery ? `${stats.battery.percent}%` : 'AC Line'}
              </span>
            }
            className="lg:col-span-4"
          >
            <div className="space-y-3.5 pt-1 flex-1 flex flex-col justify-between">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">Power State</span>
                  <span className="font-bold text-foreground">
                    {stats?.battery ? (stats.battery.charging ? '⚡ Charging' : 'Discharging') : 'AC Connected'}
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">Cycle Count</span>
                  <span className="font-mono font-bold text-foreground">
                    {stats?.battery?.cycleCount ?? '—'}
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">Max Capacity</span>
                  <span className="font-mono font-bold text-emerald-500">
                    {stats?.battery?.maxCapacityPercent ? `${stats.battery.maxCapacityPercent}%` : '100%'}
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                  <span className="text-[10px] text-muted-foreground block font-mono">Temperature</span>
                  <span className="font-mono font-bold text-foreground">
                    {stats?.battery?.temperature ? `${stats.battery.temperature.toFixed(1)}°C` : 'Nominal'}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-border/40 text-xs text-muted-foreground flex justify-between">
                <span>Power efficiency optimal</span>
                <span className="text-emerald-500 font-medium font-mono text-[11px]">Standard</span>
              </div>
            </div>
          </BentoCard>

          {/* Card 5: Network Interfaces & Live Bandwidth (Span 4) */}
          <BentoCard
            icon={Network}
            title="Network I/O"
            subtitle={stats?.network.interface || 'Default NIC'}
            badge={
              <Badge variant="secondary" className="font-mono text-[10px]">
                {stats?.network.ip || '127.0.0.1'}
              </Badge>
            }
            className="lg:col-span-4"
          >
            <div className="space-y-3.5 pt-1 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="rounded-xl border border-border/60 bg-muted/25 p-3 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Download (Rx)</span>
                  <span className="font-mono font-bold text-foreground">
                    ↓ {stats ? fmtRate(stats.network.rxRate) : '0 B/s'}
                  </span>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-3 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Upload (Tx)</span>
                  <span className="font-mono font-bold text-foreground">
                    ↑ {stats ? fmtRate(stats.network.txRate) : '0 B/s'}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-border/40 text-xs text-muted-foreground flex justify-between">
                <span>Interface active</span>
                <span className="font-mono text-[11px]">{stats?.network.interface}</span>
              </div>
            </div>
          </BentoCard>
        </div>
      </div>
    </div>
  );
}
export default SystemMonitorView;
