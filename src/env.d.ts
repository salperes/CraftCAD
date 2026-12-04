interface CraftcadDesktopFile { path: string; name: string; bytes: Uint8Array }

/** Present only in the Electron app (electron/preload.cjs). */
interface Window {
  craftcadDesktop?: {
    openDialog(): Promise<CraftcadDesktopFile | null>;
    /** Native Save As; the first filter is preselected. Returns the chosen path or null. */
    saveDialog(name: string, filters: { name: string; extensions: string[] }[]): Promise<string | null>;
    writeFile(path: string, bytes: Uint8Array): Promise<boolean>;
    odaBundled(): Promise<{ installer: boolean; available: boolean }>;
    installOda(): Promise<{ ok: boolean; message: string }>;
    onOpenFile(cb: (f: CraftcadDesktopFile) => void): void;
    /** Reads a drawing by path (recent documents); null if it can't be read. */
    openPath(path: string): Promise<CraftcadDesktopFile | null>;
    recentList(): Promise<{ path: string; time: number; exists: boolean }[]>;
    recentAdd(path: string): Promise<unknown>;
    recentRemove(path: string): Promise<unknown>;
    recentClear(): Promise<unknown>;
  };
}
