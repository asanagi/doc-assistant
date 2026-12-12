export interface WorkspaceItem {
  id: string;
  name: string;
  description: string;
}

export interface DocumentItem {
  id: string;
  workspaceId: string;
  title: string;
  docType: string;
  excerpt: string;
  updatedAt: string;
}
