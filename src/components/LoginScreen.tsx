import React, { useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { getHostedBaseUrl } from '../utils/sync';

interface LoginScreenProps {
  onLogin: (serverUrl: string, password: string) => Promise<{ ok: boolean; error?: string }>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || loading) return;
    setLoading(true);
    setError(null);
    const res = await onLogin(getHostedBaseUrl(), password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Giriş yapılamadı');
    }
  };

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-app-icon" aria-hidden="true">
          <Check size={24} strokeWidth={3} />
        </div>
        <h1 className="login-title">Ajanda</h1>
        <p className="login-subtitle">Devam etmek için şifreni gir</p>

        <div className="login-input-wrap">
          <Lock size={14} className="login-input-icon" />
          <input
            type="password"
            className="login-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Şifre"
            autoComplete="current-password"
            autoFocus
          />
        </div>

        {error && <div className="login-error">{error}</div>}

        <button
          type="submit"
          className="login-submit-btn"
          disabled={loading || !password.trim()}
        >
          {loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
        </button>
      </form>
    </div>
  );
};
