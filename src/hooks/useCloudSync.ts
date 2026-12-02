import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudConfig, FinanceState } from '../types/finance';
import {
  getSupabaseClient,
  isCloudConfigured,
  loadCloudConfig,
  normalizeFinanceState,
  pullFromCloud,
  pushToCloud,
  saveCloudConfig,
} from '../services/storage';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

/**
 * Gerencia sincronização bidirecional + Realtime com Supabase.
 */
export function useCloudSync(
  state: FinanceState,
  setState: React.Dispatch<React.SetStateAction<FinanceState>>
) {
  const [cloudConfig, setCloudConfig] = useState<CloudConfig>(() => loadCloudConfig());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncMessage, setSyncMessage] = useState('');
  const skipNextAutoPushRef = useRef(false);

  const cloudReady = isCloudConfigured(cloudConfig);

  const syncWithCloud = useCallback(
    async (cfg: CloudConfig, currentState: FinanceState) => {
      if (!isCloudConfigured(cfg)) return;
      setSyncStatus('syncing');
      setSyncMessage('Sincronizando...');

      const pulled = await pullFromCloud(cfg);
      if (pulled.error) {
        setSyncStatus('error');
        setSyncMessage(`Erro: ${pulled.error}`);
        return;
      }

      if (pulled.state) {
        const cloudTime = new Date(pulled.state.updatedAt || 0).getTime();
        const localTime = new Date(currentState.updatedAt || 0).getTime();

        if (cloudTime > localTime) {
          skipNextAutoPushRef.current = true;
          setState(pulled.state);
          setSyncStatus('synced');
          setSyncMessage('Atualizado da nuvem');
          return;
        }
      }

      const pushed = await pushToCloud(cfg, currentState);
      if (!pushed.ok) {
        setSyncStatus('error');
        setSyncMessage(`Erro ao enviar: ${pushed.error}`);
      } else {
        setSyncStatus('synced');
        setSyncMessage('Sincronizado na nuvem');
      }
    },
    [setState]
  );

  // Pull inicial + listener Realtime
  useEffect(() => {
    if (!cloudReady) return;
    syncWithCloud(cloudConfig, state);

    const client = getSupabaseClient(cloudConfig);
    if (!client) return;

    const channel = client
      .channel(`workspace-${cloudConfig.workspaceKey}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'finance_workspaces',
          filter: `workspace_key=eq.${cloudConfig.workspaceKey.trim()}`,
        },
        (payload) => {
          const row = payload.new as { data?: unknown } | undefined;
          const normalized = row?.data ? normalizeFinanceState(row.data) : null;
          if (normalized && normalized.updatedAt) {
            setState((prev) => {
              if (new Date(normalized.updatedAt).getTime() > new Date(prev.updatedAt).getTime()) {
                skipNextAutoPushRef.current = true;
                return normalized;
              }
              return prev;
            });
          }
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudConfig.supabaseUrl, cloudConfig.supabaseAnonKey, cloudConfig.workspaceKey]);

  // Auto-push com debounce ao alterar estado local
  useEffect(() => {
    if (!cloudReady || !cloudConfig.autoSync) return;
    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      return;
    }

    const timer = window.setTimeout(async () => {
      setSyncStatus('syncing');
      const res = await pushToCloud(cloudConfig, state);
      if (res.ok) {
        setSyncStatus('synced');
        setSyncMessage('Sincronizado agora');
      } else {
        setSyncStatus('error');
        setSyncMessage(res.error || 'Erro ao sincronizar');
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [state, cloudConfig, cloudReady]);

  const updateCloudConfig = useCallback(
    (cfg: CloudConfig) => {
      saveCloudConfig(cfg);
      setCloudConfig(cfg);
      if (isCloudConfigured(cfg)) {
        syncWithCloud(cfg, state);
      }
    },
    [state, syncWithCloud]
  );

  const syncNow = useCallback(() => {
    syncWithCloud(cloudConfig, state);
  }, [cloudConfig, state, syncWithCloud]);

  return {
    cloudConfig,
    cloudReady,
    syncStatus,
    syncMessage,
    updateCloudConfig,
    syncNow,
  };
}
