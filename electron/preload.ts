// Preload script — exposes only what's necessary to the renderer
// The app is fully frontend (IndexedDB), so context bridge is minimal
import { contextBridge } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  versions: { node: process.versions.node, chrome: process.versions.chrome, electron: process.versions.electron },
})
