export type ImageUploadState =
  | "selected"
  | "queued"
  | "uploading"
  | "uploaded"
  | "failed";

export interface UploadImageItem {
  id: string;
  file?: File;
  preview: string;
  state: ImageUploadState;
  url?: string;
  error?: string;
}

export interface ImageUploadStatus {
  isUploading: boolean;
  hasIdle: boolean;
  hasErrors: boolean;
  hasSelected: boolean;
  hasQueued: boolean;
}

export interface ImageUploadSnapshot {
  images: readonly UploadImageItem[];
  uploadedUrls: readonly string[];
  status: ImageUploadStatus;
}

type UploadedImageResult = { url: string };

function uniqueUrls(urls: readonly string[]): string[] {
  return [...new Set(urls.filter((url) => typeof url === "string" && url.length > 0))];
}

export function haveImageUrlsChanged(
  previous: readonly string[],
  next: readonly string[]
): boolean {
  return previous.length !== next.length || previous.some((url, index) => url !== next[index]);
}

export function isImageUploadBlocked(
  status: Pick<ImageUploadStatus, "isUploading" | "hasIdle" | "hasErrors">
): boolean {
  return status.isUploading || status.hasIdle || status.hasErrors;
}

export class ImageUploadController {
  private snapshot: ImageUploadSnapshot;
  private readonly listeners = new Set<() => void>();
  private nextId = 0;
  private disposed = false;
  private readonly upload: (file: File) => Promise<UploadedImageResult>;
  private readonly createPreview: (file: File) => string;
  private readonly revokePreview: (url: string) => void;

  constructor(
    initialUrls: readonly string[],
    upload: (file: File) => Promise<UploadedImageResult>,
    createPreview: (file: File) => string,
    revokePreview: (url: string) => void
  ) {
    this.upload = upload;
    this.createPreview = createPreview;
    this.revokePreview = revokePreview;
    const images = uniqueUrls(initialUrls).map((url, index) => ({
      id: `existing-${index}`,
      preview: url,
      state: "uploaded" as const,
      url,
    }));
    this.nextId = images.length;
    this.snapshot = this.makeSnapshot(images);
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = () => this.snapshot;

  select(file: File): void {
    if (this.disposed) return;
    const image: UploadImageItem = {
      id: `selected-${this.nextId++}`,
      file,
      preview: this.createPreview(file),
      state: "selected",
    };
    this.publish([...this.snapshot.images, image]);
  }

  queueSelected(): void {
    if (this.disposed) return;
    const images = this.snapshot.images.map((image) =>
      image.state === "selected" ? { ...image, state: "queued" as const } : image
    );
    this.publish(images);
  }

  async uploadQueued(): Promise<void> {
    const ids = this.snapshot.images
      .filter((image) => image.state === "queued")
      .map((image) => image.id);
    for (const id of ids) await this.uploadOne(id);
  }

  async retry(id: string): Promise<void> {
    if (this.disposed) return;
    const image = this.snapshot.images.find((item) => item.id === id);
    if (!image || image.state !== "failed") return;
    this.publish(
      this.snapshot.images.map((item) =>
        item.id === id ? { ...item, state: "queued" as const, error: undefined } : item
      )
    );
    await this.uploadOne(id);
  }

  remove(id: string): void {
    if (this.disposed) return;
    const image = this.snapshot.images.find((item) => item.id === id);
    if (!image || image.state === "uploading") return;
    this.revokeIfLocal(image.preview);
    this.publish(this.snapshot.images.filter((item) => item.id !== id));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const image of this.snapshot.images) this.revokeIfLocal(image.preview);
    this.listeners.clear();
  }

  private async uploadOne(id: string): Promise<void> {
    const image = this.snapshot.images.find((item) => item.id === id);
    if (!image || image.state !== "queued" || !image.file || this.disposed) return;

    this.publish(
      this.snapshot.images.map((item) =>
        item.id === id ? { ...item, state: "uploading" as const, error: undefined } : item
      )
    );

    try {
      const result = await this.upload(image.file);
      if (this.disposed) return;
      if (typeof result?.url !== "string" || result.url.length === 0) {
        throw new Error("The image upload returned no URL.");
      }

      const duplicate = this.snapshot.images.some(
        (item) => item.id !== id && item.state === "uploaded" && item.url === result.url
      );
      const current = this.snapshot.images.find((item) => item.id === id);
      if (current) this.revokeIfLocal(current.preview);
      const images = duplicate
        ? this.snapshot.images.filter((item) => item.id !== id)
        : this.snapshot.images.map((item) =>
            item.id === id
              ? { ...item, preview: result.url, url: result.url, file: undefined, state: "uploaded" as const }
              : item
          );
      this.publish(images);
    } catch (error) {
      if (this.disposed) return;
      this.publish(
        this.snapshot.images.map((item) =>
          item.id === id
            ? {
                ...item,
                state: "failed" as const,
                error:
                  error instanceof Error
                    ? error.message
                    : "Upload failed. Please try again.",
              }
            : item
        )
      );
    }
  }

  private revokeIfLocal(url: string): void {
    if (url.startsWith("blob:")) this.revokePreview(url);
  }

  private makeSnapshot(images: readonly UploadImageItem[]): ImageUploadSnapshot {
    const uploadedUrls = uniqueUrls(
      images
        .filter((image) => image.state === "uploaded" && image.url)
        .map((image) => image.url!)
    );
    return {
      images,
      uploadedUrls,
      status: {
        isUploading: images.some((image) => image.state === "uploading"),
        hasIdle: images.some((image) => image.state === "selected" || image.state === "queued"),
        hasErrors: images.some((image) => image.state === "failed"),
        hasSelected: images.some((image) => image.state === "selected"),
        hasQueued: images.some((image) => image.state === "queued"),
      },
    };
  }

  private publish(images: readonly UploadImageItem[]): void {
    if (this.disposed) return;
    this.snapshot = this.makeSnapshot(images);
    for (const listener of this.listeners) listener();
  }
}
