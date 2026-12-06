import React from 'react';
import { defineExtension, type ExtensionWindowProps } from '@grove/sdk';
import { SystemMonitorView } from './SystemMonitorView';

export default defineExtension({
  id: 'system-monitor',
  DashboardView: () => <SystemMonitorView onClose={() => {}} onMini={() => {}} standalone />,
  windows: {
    'system-monitor': ({ host }: ExtensionWindowProps) => (
      <SystemMonitorView onClose={() => void host.closeCurrentWindow()} onMini={() => {}} standalone />
    ),
  },
});
