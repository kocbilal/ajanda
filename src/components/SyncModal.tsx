import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, Lock, LogOut, RefreshCw, Server, X } from 'lucide-react';
import { SyncConfig, SyncStatus } from '../types/agenda';
import { formatTimeFromISO } from '../utils/date';
import { getHostedBaseUrl } from '../utils/sync';

interface SyncModalProps {
  isHostedServer: boolean;
  syncConfig: SyncConfig | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  onConnect: (serverUrl: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onDisconnect: () => void;
  onSyncNow: () => Promise<boolean>;
  onClose: () => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  isHostedServer,
  syncConfig,
  syncStatus,
  lastSyncedAt,
  onConnect,
  onDisconnect,
  onSyncNow,
  onClose,
}) => {
  const [serverUrl, setServerUrl] = useState(
    syncConfig?.serverUrl || (isHostedServer ? getHostedBaseUrl() : '')
  );
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serverUrl.trim() || !password.trim() || loading) return;
    setLoading(true);
    setError(null);
    const res = await onConnect(serverUrl, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Sunucuya bağlanılamadı');
    } else {
      setPassword('');
    }
  };

  const handleManualSync = async () => {
    setLoading(true);
    await onSyncNow();
    setLoading(false);
  };

  const isConnected = Boolean(syncConfig) && syncStatus !== 'auth_required';
  const lastTime = formatTimeFromISO(lastSyncedAt);

  return (
    <div className="overlay-backdrop" onMouseDown={onClose}>
      <div
        className="sync-modal"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Sunucu Senkronizasyonu"
      >
        <div className="sync-modal-header">
          <div className="sync-modal-title-row">
            {syncStatus === 'offline' ? (
              <CloudOff size={15} className="c-overdue" />
            ) : (
              <Cloud size={15} className="c-pending" />
            )}
            <span>Sunucu Senkronizasyonu</span>
          </div>
          <button type="button" className="icon-btn-xs" onClick={onClose} aria-label="Kapat">
            <X size={14} />
          </button>
        </div>

        {isConnected && syncConfig ? (
          <div className="sync-connected-body">
            <div className="sync-status-card">
              <div className="sync-status-row">
                <span className="sync-status-label">Durum</span>
                <span className={`sync-pill is-${syncStatus}`}>
                  {syncStatus === 'syncing'
                    ? 'Eşitleniyor...'
                    : syncStatus === 'offline'
                      ? 'Çevrimdışı (yerel kayıt aktif)'
                      : 'Senkronize'}
                </span>
              </div>
              <div className="sync-status-row">
                <span className="sync-status-label">Sunucu</span>
                <span className="sync-url-val" title={syncConfig.serverUrl}>
                  {syncConfig.serverUrl.replace(/^https?:\/\//i, '')}
                </span>
              </div>
              {lastTime && (
                <div className="sync-status-row">
                  <span className="sync-status-label">Son eşitleme</span>
                  <span className="sync-time-val">{lastTime}</span>
                </div>
              )}
            </div>

            <div className="sync-connected-actions">
              <button
                type="button"
                className="sync-btn-primary"
                onClick={handleManualSync}
                disabled={loading || syncStatus === 'syncing'}
              >
                <RefreshCw
                  size={13}
                  className={loading || syncStatus === 'syncing' ? 'spin-icon' : ''}
                />
                <span>Şimdi Eşitle</span>
              </button>

              <button
                type="button"
                className="sync-btn-danger"
                onClick={() => {
                  onDisconnect();
                  onClose();
                }}
              >
                <LogOut size={13} />
                <span>{isHostedServer ? 'Çıkış Yap' : 'Bağlantıyı Kes'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form className="sync-form" onSubmit={handleConnect}>
            <p className="sync-hint">
              CyberPanel sunucuna yüklediğin Ajanda adresini ve <code>config.php</code> içindeki
              şifreni gir. Mevcut görevlerin sunucuyla otomatik birleştirilir.
            </p>

            <label className="sync-field">
              <span>Sunucu Adresi</span>
              <div className="sync-input-box">
                <Server size={13} className="sync-input-icon" />
                <input
                  type="url"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder="https://ajanda.senindomainin.com"
                  disabled={isHostedServer}
                  autoComplete="url"
                  required
                />
              </div>
            </label>

            <label className="sync-field">
              <span>Şifre</span>
              <div className="sync-input-box">
                <Lock size={13} className="sync-input-icon" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="config.php içindeki şifre"
                  autoComplete="current-password"
                  required
                />
              </div>
            </label>

            {error && <div className="login-error">{error}</div>}

            <button
              type="submit"
              className="sync-btn-primary is-full"
              disabled={loading || !serverUrl.trim() || !password.trim()}
            >
              <Cloud size={14} />
              <span>{loading ? 'Bağlanıyor...' : 'Bağlan ve Eşitle'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
