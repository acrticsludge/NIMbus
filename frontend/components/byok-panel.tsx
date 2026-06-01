'use client';

import { useState, useCallback, useEffect } from 'react';

interface ByokPanelProps {
  open: boolean;
  onClose: () => void;
}

export function ByokPanel({ open, onClose }: ByokPanelProps) {
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem('nimbus_nvapi_key');
    if (stored) setApiKey(stored);
  }, []);

  const handleSave = useCallback(() => {
    setError('');
    const trimmed = apiKey.trim();

    if (!trimmed) {
      setError('Please enter an API key.');
      return;
    }

    if (!trimmed.startsWith('nvapi-')) {
      setError("That key didn't work — make sure it starts with nvapi-.");
      return;
    }

    setSaving(true);
    setTimeout(() => {
      localStorage.setItem('nimbus_nvapi_key', trimmed);
      setSaving(false);
      setSaved(true);
      setTimeout(() => {
        onClose();
        setSaved(false);
      }, 800);
    }, 600);
  }, [apiKey, onClose]);

  const handleClose = useCallback(() => {
    setApiKey('');
    setError('');
    setSaved(false);
    onClose();
  }, [onClose]);

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ${
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={handleClose}
      />

      {/* Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full sm:w-[380px] bg-surface border-l border-border-subtle z-50 transform transition-transform duration-300 ease-in-out shadow-[-10px_0_30px_rgba(0,0,0,0.5)] ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="p-6 border-b border-border-subtle flex justify-between items-center">
          <h2 className="text-headline-lg-mobile font-headline-lg-mobile font-semibold text-text-primary">
            Your API Key
          </h2>
          <button
            onClick={handleClose}
            className="text-text-dim hover:text-text-primary transition-colors p-1 rounded hover:bg-surface-hover"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="p-6 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label className="text-label-sm font-label-sm text-text-secondary uppercase">
              NVIDIA API Key
            </label>
            <div className="relative">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setError('');
                }}
                placeholder="nvapi-xxxxxxxxxxxxxxxxxxxx"
                className="w-full bg-transparent border-0 border-b border-border-subtle text-text-primary font-code-md text-code-md focus:ring-0 focus:border-primary transition-colors py-2 px-0 placeholder:text-text-dim outline-none"
              />
              <div className="absolute bottom-0 left-0 w-full h-[1px] bg-primary scale-x-0 origin-left transition-transform duration-300 has-[:focus]:scale-x-100" />
            </div>
            <div className="flex justify-between items-center mt-2">
              <a
                href="https://build.nvidia.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-label-sm font-label-sm text-primary hover:underline underline-offset-2 flex items-center gap-1"
              >
                Get a free key
                <span className="material-symbols-outlined text-[12px]">
                  open_in_new
                </span>
              </a>
            </div>
          </div>

          {error && (
            <p className="text-error-red text-sm">{error}</p>
          )}

          {saved ? (
            <div className="w-full py-3 bg-primary/20 text-primary text-label-sm font-label-sm font-bold rounded flex justify-center items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">
                check_circle
              </span>
              Saved
            </div>
          ) : (
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full py-3 bg-primary text-on-primary text-label-sm font-label-sm font-bold rounded flex justify-center items-center gap-2 hover:bg-primary-fixed-dim transition-colors relative overflow-hidden disabled:opacity-50"
            >
              <div className="absolute top-0 left-0 w-full h-[1px] bg-white opacity-10" />
              {saving ? (
                <span className="material-symbols-outlined text-[16px] animate-spin">
                  progress_activity
                </span>
              ) : (
                <span className="material-symbols-outlined text-[16px]">
                  save
                </span>
              )}
              {saving ? 'Validating...' : 'Save Configuration'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
