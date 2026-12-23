// Types of base/schemas/files.py for the SDK (`useLive`, `useCommand`, `client.api.call`), written by
// hand: keep them in step with it and with `frontend/generated/operations.json`.

/** How the screen shows a file (`base.schemas.FilePreview`); `''`: it does not, it is downloaded. */
export type FilePreview = 'image' | 'pdf' | 'text' | 'table' | 'json' | 'audio' | 'video' | '';

/** `base.FileFolderOut`: a folder of the business's files and the folders in it. */
export interface FileFolder {
  path: string;
  name: string;
  children: FileFolder[];
}

/** `base.FileItemOut`: a file of the open folder. */
export interface FileItem {
  path: string;
  name: string;
  size: number;
  modified: string | null;
  content_type: string;
  preview: FilePreview;
  opens?: string;
  read?: { operation: string; params: Record<string, string> } | null;
}

/** `base.FileRecentItemOut`: a file of the newest ones, or of a search, in every folder. */
export type RecentFile = Pick<FileItem, 'path' | 'name' | 'size' | 'modified' | 'content_type'>;
/** `base.FileListOut`. */
export interface FilesListing {
  folder: string;
  crumbs: { path: string; name: string }[];
  folders: FileFolder[];
  files: FileItem[];
  space: { used_bytes: number; limit_bytes: number | null };
  can: { upload: boolean; delete: boolean };
  app?: string;
  app_folders?: { app: string; name: string; opens?: string }[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'base.file.list': { input: { folder?: string; shown_by?: string }; output: FilesListing };
    'base.file.recent': { input: { search?: string }; output: { files: RecentFile[] } };
    'base.file.read': {
      input: { path: string; inline?: boolean };
      output: { path: string; name: string; size: number; content_type: string; preview: FilePreview };
    };
    'base.file.upload': {
      input: { folder?: string; name: string; content_base64: string };
      output: { path: string; name: string; size: number };
    };
    'base.file.create_folder': { input: { parent?: string; name: string }; output: { path: string; name: string } };
    'base.file.rename': { input: { path: string; name: string }; output: { path: string; name: string } };
    'base.file.move': { input: { path: string; to?: string }; output: { path: string; name: string } };
    'base.file.delete': { input: { path: string }; output: { path: string; folder: boolean } };
  }
}
