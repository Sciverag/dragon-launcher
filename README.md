# Dragon Launcher

Dragon Launcher is the Tauri desktop client for the game library and player
progression experience.

## Steam configuration

Steam data is requested by the Tauri layer, not by the backend. Open
**Settings > Plataformas externas** in the desktop app and enter:

- **Steam Web API Key** for the authenticated library, game details and
  achievements.
- **SteamGridDB API Key** for covers, heroes, logos and icons.

The keys are stored in the Tauri Store for the current desktop installation.
They are not written to `localStorage` or sent to the backend. If the keys are
missing, the launcher keeps showing the locally installed Steam games and the
remote library remains unavailable until the keys are configured.

The backend is still used for authentication, user profiles, titles and
progression updates. In the desktop app, Steam OpenID is completed locally by
Rust through a temporary loopback callback, then the verified Steam account is
stored in the Tauri Store. A backend account is not required to connect Steam
or use the local Steam session. If a backend login has no linked Steam account,
the desktop app reuses the saved local session and links it automatically; if
there is no saved session, it starts the local linking flow.

The browser version keeps the backend-based Steam OpenID redirect flow.
