import { inject, Injectable, signal } from '@angular/core';
import { SupabaseService } from '../../services/supabase.service';

export interface StorageUploadResult {
  path: string;
  publicUrl: string;
  bucket: string;
}

export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0.1 - 1.0
  mimeType?: 'image/webp' | 'image/jpeg';
}

@Injectable({
  providedIn: 'root'
})
export class StorageService {
  private supabaseService = inject(SupabaseService);

  public readonly defaultBucket = 'recipe-images';
  public readonly maxFileSizeBytes = 5 * 1024 * 1024; // 5 MB
  public readonly allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];

  uploading = signal<boolean>(false);
  deleting = signal<boolean>(false);
  error = signal<string | null>(null);

  private get supabase() {
    return this.supabaseService.client;
  }

  /**
   * Kompresuje obraz po stronie klienta (oszczędność transferu i limitów Supabase).
   */
  async compressImage(file: File, options: CompressImageOptions = {}): Promise<File> {
    const maxWidth = options.maxWidth ?? 1280;
    const maxHeight = options.maxHeight ?? 1280;
    const quality = options.quality ?? 0.82;
    const mimeType = options.mimeType ?? 'image/webp';

    if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
      return file;
    }

    const bitmap = await createImageBitmap(file);
    try {
      let { width, height } = bitmap;

      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) return file;

      ctx.drawImage(bitmap, 0, 0, width, height);

      const blob = await new Promise<Blob | null>(resolve =>
        canvas.toBlob(resolve, mimeType, quality)
      );

      if (!blob) return file;

      const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      return new File([blob], `${baseName}.${ext}`, {
        type: mimeType,
        lastModified: Date.now()
      });
    } finally {
      bitmap.close();
    }
  }

  /**
   * Wrzuca zdjęcie do folderu użytkownika: <user_id>/<folder>/<plik>
   */
  async uploadImage(
    file: File,
    options?: {
      bucket?: string;
      folder?: string;
      compress?: boolean;
      previousPath?: string | null;
    }
  ): Promise<StorageUploadResult | null> {
    this.error.set(null);

    const bucket = options?.bucket ?? this.defaultBucket;
    const folder = options?.folder ?? 'recipes';
    const shouldCompress = options?.compress ?? true;

    if (!this.allowedMimeTypes.includes(file.type)) {
      this.error.set('Obsługiwane formaty to JPG, PNG oraz WEBP.');
      return null;
    }

    if (file.size > this.maxFileSizeBytes) {
      this.error.set('Plik jest za duży (maksymalnie 5 MB).');
      return null;
    }

    const user = this.supabaseService.user;
    if (!user) {
      this.error.set('Musisz być zalogowany, aby przesłać zdjęcie.');
      return null;
    }

    this.uploading.set(true);
    try {
      const fileToUpload = shouldCompress ? await this.compressImage(file) : file;
      const ext = fileToUpload.name.split('.').pop()?.toLowerCase() || 'webp';
      const uniqueName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
      const path = `${user.id}/${folder}/${uniqueName}`;

      const { error: uploadError } = await this.supabase.storage
        .from(bucket)
        .upload(path, fileToUpload, {
          cacheControl: '3600',
          upsert: false,
          contentType: fileToUpload.type
        });

      if (uploadError) {
        console.error('Błąd uploadu do Storage:', uploadError);
        this.error.set(uploadError.message || 'Nie udało się przesłać zdjęcia.');
        return null;
      }

      // Jeśli podmieniamy istniejący plik, spróbuj usunąć stary
      if (options?.previousPath) {
        await this.deleteFile(options.previousPath, bucket);
      }

      const publicUrl = this.getPublicUrl(path, bucket);
      return { path, publicUrl, bucket };
    } catch (err) {
      console.error('Nieoczekiwany błąd uploadu:', err);
      this.error.set('Wystąpił błąd podczas przesyłania zdjęcia.');
      return null;
    } finally {
      this.uploading.set(false);
    }
  }

  /**
   * Usuwa plik ze Storage (przyjmuje zarówno ścieżkę w buckecie, jak i pełny public URL).
   */
  async deleteFile(pathOrUrl: string, bucket = this.defaultBucket): Promise<boolean> {
    if (!pathOrUrl) return true;

    const cleanPath = this.extractPathFromUrl(pathOrUrl, bucket);
    if (!cleanPath) return true;

    this.deleting.set(true);
    this.error.set(null);
    try {
      const { error } = await this.supabase.storage.from(bucket).remove([cleanPath]);
      if (error) {
        console.error('Błąd usuwania pliku ze Storage:', error);
        this.error.set('Nie udało się usunąć zdjęcia.');
        return false;
      }
      return true;
    } finally {
      this.deleting.set(false);
    }
  }

  /**
   * Zwraca publiczny URL dla ścieżki (lub przepuszcza już gotowy URL).
   */
  getPublicUrl(pathOrUrl?: string | null, bucket = this.defaultBucket): string {
    if (!pathOrUrl) return '';
    if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
      return pathOrUrl;
    }
    return this.supabase.storage.from(bucket).getPublicUrl(pathOrUrl).data.publicUrl;
  }

  /**
   * Podpisany URL dla prywatnych bucketów (np. paragony).
   */
  async createSignedUrl(
    path: string,
    expiresInSeconds = 3600,
    bucket = 'receipts'
  ): Promise<string | null> {
    const { data, error } = await this.supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);

    if (error) {
      console.error('Błąd generowania podpisanego URL:', error);
      return null;
    }
    return data.signedUrl;
  }

  private extractPathFromUrl(pathOrUrl: string, bucket: string): string {
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = pathOrUrl.indexOf(marker);
    if (idx >= 0) {
      return pathOrUrl.slice(idx + marker.length).split('?')[0];
    }
    return pathOrUrl.split('?')[0];
  }
}
