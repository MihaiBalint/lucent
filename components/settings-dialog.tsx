"use client";

import { useState } from "react";
import { DialogFrame } from "@/components/dialog-frame";
import { formatShortcut, useModLabel } from "@/components/use-mod-label";
import { ACCENTS, type Profile, type Settings, type ThemeSetting } from "@/lib/types";
import { uid } from "@/lib/ids";

export function SettingsDialog({
  settings,
  profiles,
  onClose,
  onSettings,
  onProfiles,
  onImport,
  onExportAll,
  onRestore,
}: {
  settings: Settings;
  profiles: Profile[];
  onClose: () => void;
  onSettings: (patch: Partial<Settings>) => void;
  onProfiles: (profiles: Profile[]) => void;
  onImport: (data: unknown) => Promise<boolean>;
  onExportAll: () => void;
  onRestore: () => void;
}) {
  const [importError, setImportError] = useState("");
  const mod = useModLabel();
  const active = profiles.find((profile) => profile.id === settings.activeProfileId) ?? profiles[0];

  function updateActive(patch: Partial<Profile>) {
    if (!active) return;
    onProfiles(profiles.map((profile) => (profile.id === active.id ? { ...profile, ...patch } : profile)));
  }

  return (
    <DialogFrame label="Settings" title="Settings" closeLabel="Close settings" onClose={onClose}>
        <section>
          <h3>Appearance</h3>
          <div className="segmented" role="radiogroup" aria-label="Theme">
            {(["light", "dark", "system"] as ThemeSetting[]).map((theme) => (
              <button key={theme} type="button" aria-pressed={settings.theme === theme} onClick={() => onSettings({ theme })}>
                {theme === "light" ? "Light" : theme === "dark" ? "Dark" : "System"}
              </button>
            ))}
          </div>
          <div className="swatches">
            {ACCENTS.map((accent) => (
              <button
                key={accent.id}
                type="button"
                aria-label={accent.label}
                aria-pressed={settings.accent === accent.id}
                className={settings.accent === accent.id ? "is-on" : ""}
                onClick={() => onSettings({ accent: accent.id })}
              >
                <i style={{ background: accent.swatch }} />
                {accent.label}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3>Composer</h3>
          <label className="setting-toggle">
            <input
              id="enter-to-send"
              type="checkbox"
              role="switch"
              checked={settings.enterToSend}
              aria-describedby="enter-to-send-help"
              onChange={(event) => onSettings({ enterToSend: event.target.checked })}
            />
            <span className="setting-toggle-track" aria-hidden="true" />
            <span className="setting-toggle-copy">
              <span>Enter to send</span>
              <small id="enter-to-send-help">When on, Enter sends and Shift+Enter adds a line. When off, ⌘/Ctrl+Enter sends.</small>
            </span>
          </label>
          <label className="slider">
            Temperature {settings.temperature.toFixed(2)}
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={settings.temperature}
              onChange={(event) => onSettings({ temperature: Number(event.target.value) })}
            />
          </label>
        </section>
        <section>
          <h3>Profile</h3>
          <div className="profile-row">
            <select
              aria-label="Active profile"
              value={active?.id}
              onChange={(event) => onSettings({ activeProfileId: event.target.value })}
            >
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const profile = { id: uid(), name: "New profile", instructions: "" };
                onProfiles([...profiles, profile]);
                onSettings({ activeProfileId: profile.id });
              }}
            >
              Add
            </button>
          </div>
          {active && (
            <>
              <input aria-label="Profile name" value={active.name} onChange={(event) => updateActive({ name: event.target.value.slice(0, 80) })} />
              <textarea
                aria-label="Profile instructions"
                value={active.instructions}
                placeholder="Preferences for the assistant. They are sent with each request and are not a way to override safety."
                onChange={(event) => updateActive({ instructions: event.target.value.slice(0, 4000) })}
              />
            </>
          )}
        </section>
        <section>
          <h3>Data</h3>
          <div className="button-row">
            <button type="button" onClick={onExportAll}>
              Export history
            </button>
            <label className="file-button">
              Import JSON
              <input
                type="file"
                accept="application/json"
                hidden
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  try {
                    const data = JSON.parse(await file.text()) as unknown;
                    const ok = await onImport(data);
                    setImportError(ok ? "" : "That file is not a Lucent backup.");
                  } catch {
                    setImportError("That file is not valid JSON.");
                  }
                }}
              />
            </label>
            <button type="button" onClick={onRestore}>
              Restore showcase
            </button>
          </div>
          {importError && <p className="file-error">{importError}</p>}
        </section>
        <section>
          <h3>Shortcuts</h3>
          <ul className="shortcut-list">
            <li><kbd>{formatShortcut(mod, "K")}</kbd> Command palette</li>
            <li><kbd>{formatShortcut(mod, "Shift O")}</kbd> New chat</li>
            <li><kbd>{formatShortcut(mod, "B")}</kbd> Toggle sidebar</li>
            <li><kbd>{formatShortcut(mod, ",")}</kbd> Settings</li>
            <li><kbd>{formatShortcut(mod, "Shift E")}</kbd> Export Markdown</li>
            <li><kbd>{formatShortcut(mod, "Shift ]")}</kbd> Next window</li>
            <li><kbd>{formatShortcut(mod, "Shift [")}</kbd> Previous window</li>
            <li><kbd>Esc</kbd> Close or stop</li>
          </ul>
        </section>
    </DialogFrame>
  );
}
