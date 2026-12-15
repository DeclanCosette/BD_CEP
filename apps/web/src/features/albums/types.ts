export type AlbumVisibility = 'all' | 'department';

export interface AlbumOwner {
  id: string;
  name: string;
}

export interface AlbumListItem {
  id: string;
  title: string;
  description: string | null;
  coverUrl: string | null;
  photoCount: number;
  date: string | null;
  visibility: AlbumVisibility;
  owner: AlbumOwner;
  updatedAt: string;
  version: number;
}

export interface AlbumListResponse {
  items: AlbumListItem[];
  nextCursor: string | null;
  total?: number;
  photoTotal?: number;
}

export interface AlbumDetail extends AlbumListItem {
  departmentIds: string[];
  canManage: boolean;
  canDelete: boolean;
  createdAt: string;
}

export interface PhotoItem {
  id: string;
  albumId: string;
  caption: string | null;
  width?: number;
  height?: number;
  urls: { thumb: string; card: string; full: string };
  sort: number;
  uploadedBy: AlbumOwner;
  createdAt: string;
}

export interface PhotoPage {
  items: PhotoItem[];
  nextCursor: string | null;
  total?: number;
}

export type AlbumFilter = 'all' | 'mine' | 'department';
export type AlbumSort = 'latest' | 'oldest';

export interface CreateAlbumInput {
  title: string;
  description?: string;
  date: string;
  visibility: AlbumVisibility;
  departmentIds: string[];
}

export interface UpdateAlbumInput extends Partial<CreateAlbumInput> {
  version: number;
}

export interface PhotoAddResponse {
  id: string;
  albumId: string;
  mediaId: string;
  caption?: string | null;
  sort: number;
  width?: number;
  height?: number;
  photoCount: number;
  createdAt: string;
}

export interface PhotoDeleteResponse {
  photoId: string;
  photoCount: number;
  coverPhotoId: string | null;
  deletedAt?: string;
}

export interface PhotoReorderResponse {
  albumId: string;
  photoCount: number;
  version: number;
  updatedAt: string;
}

export interface AlbumCoverResponse {
  albumId: string;
  coverPhotoId: string;
  coverUrl: string;
  version: number;
}

export interface AlbumCreateResponse {
  id: string;
  title: string;
  visibility: AlbumVisibility;
  photoCount: number;
  owner: AlbumOwner;
  version: number;
  createdAt: string;
}

export interface AlbumUpdateResponse {
  id: string;
  title: string;
  visibility: AlbumVisibility;
  departmentIds: string[];
  version: number;
  updatedAt: string;
}

export interface PresignResult {
  uploadUrl: string;
  key: string;
  mediaId: string;
  expiresIn: number;
  publicUrl?: string;
}
