"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  haveImageUrlsChanged,
  ImageUploadController,
  type ImageUploadStatus,
} from "@/lib/image-upload-controller";
import { uploadApi } from "@/lib/api";

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface ImageUploaderProps {
  id: string;
  label: string;
  hint?: string;
  value: string[];
  onChange: (urls: string[]) => void;
  maxFiles?: number;
  acceptMultiple?: boolean;
  disabled?: boolean;
  error?: string;
  onStatusChange?: (status: ImageUploadStatus) => void;
}

export function ImageUploader({
  id,
  label,
  hint,
  value,
  onChange,
  maxFiles = 10,
  acceptMultiple = true,
  disabled = false,
  error,
  onStatusChange,
}: ImageUploaderProps) {
  const [controller] = useState(
    () =>
      new ImageUploadController(
        value,
        (file) => uploadApi.uploadImage(file),
        (file) => URL.createObjectURL(file),
        (url) => URL.revokeObjectURL(url)
      )
  );
  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot
  );
  const onChangeRef = useRef(onChange);
  const onStatusChangeRef = useRef(onStatusChange);
  const lastEmittedUrls = useRef<string[]>([...value]);
  const disposalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  useEffect(() => {
    if (disposalTimerRef.current !== null) {
      clearTimeout(disposalTimerRef.current);
      disposalTimerRef.current = null;
    }
    mountedRef.current = true;
    return () => {
      disposalTimerRef.current = setTimeout(() => {
        mountedRef.current = false;
        controller.dispose();
        disposalTimerRef.current = null;
      }, 0);
    };
  }, [controller]);

  useEffect(() => {
    const urls = snapshot.uploadedUrls;
    if (!haveImageUrlsChanged(lastEmittedUrls.current, urls)) return;
    const nextUrls = [...urls];
    lastEmittedUrls.current = nextUrls;
    onChangeRef.current(nextUrls);
  }, [snapshot.uploadedUrls]);

  useEffect(() => {
    onStatusChangeRef.current?.(snapshot.status);
  }, [snapshot.status]);

  function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const availableSlots = Math.max(0, maxFiles - snapshot.images.length);
    const filesToAdd = files.slice(0, availableSlots);
    if (files.length > availableSlots) {
      const message = `You can add up to ${maxFiles} images.`;
      setUploadError(message);
      toast.error(message);
    } else {
      setUploadError(null);
    }

    for (const file of filesToAdd) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        const message = "Only JPEG, PNG, and WebP images are allowed.";
        setUploadError(message);
        toast.error(message);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        const message = "Image file is too large. Maximum size is 2 MB.";
        setUploadError(message);
        toast.error(message);
        continue;
      }
      controller.select(file);
    }
    event.target.value = "";
  }

  async function uploadSelected() {
    setUploadError(null);
    controller.queueSelected();
    await controller.uploadQueued();
    if (!mountedRef.current) return;
    const failed = controller.getSnapshot().images.some((image) => image.state === "failed");
    if (failed) setUploadError("One or more images could not be uploaded. Retry or remove them to continue.");
  }

  async function retryUpload(imageId: string) {
    setUploadError(null);
    await controller.retry(imageId);
    if (!mountedRef.current) return;
    if (controller.getSnapshot().images.some((image) => image.state === "failed")) {
      setUploadError("An image could not be uploaded. Retry or remove it to continue.");
    }
  }

  function removeImage(imageId: string) {
    controller.remove(imageId);
    if (!controller.getSnapshot().status.hasErrors) setUploadError(null);
  }

  const hasSelectedImages = snapshot.status.hasSelected || snapshot.status.hasQueued;

  return (
    <div className="space-y-3">
      <Label htmlFor={`${id}-input`}>{label}</Label>
      {hint ? <p className="text-xs leading-relaxed text-[#718071]">{hint}</p> : null}

      {error ? <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{error}</p> : null}
      {uploadError ? (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <span>{uploadError}</span>
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-[#d9dfd4] bg-[#faf9f4]/50 px-4 py-4 transition-colors hover:border-[#47724f] hover:bg-[#f5f4ed]">
        <input
          id={`${id}-input`}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={acceptMultiple}
          disabled={disabled}
          onChange={handleFileSelect}
          className="sr-only"
          aria-label={label}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || snapshot.status.isUploading || snapshot.images.length >= maxFiles}
          onClick={() => document.getElementById(`${id}-input`)?.click()}
          className="border-[#cbd4c8] text-[#526657] hover:border-[#47724f] hover:text-[#244b36]"
        >
          <Plus className="mr-2 size-4" aria-hidden="true" />
          Select images
        </Button>
        <p className="text-xs text-[#718071]">
          Up to {maxFiles} images, 2 MB each. JPEG, PNG, or WebP.
        </p>
      </div>

      {hasSelectedImages && !disabled ? (
        <Button type="button" size="sm" disabled={snapshot.status.isUploading} onClick={() => void uploadSelected()} className="bg-[#244b36] text-white hover:bg-[#173c2a]">
          <Upload className="mr-2 size-4" aria-hidden="true" />
          Upload selected
        </Button>
      ) : null}

      {snapshot.images.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {snapshot.images.map((image, index) => (
            <div key={image.id} className="relative aspect-[4/3] overflow-hidden rounded-lg border bg-[#fbfaf5]">
              <Image
                src={image.preview}
                alt=""
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                unoptimized
                className="object-cover"
                aria-hidden="true"
              />
              <span className={`absolute bottom-1 left-1 px-2 py-0.5 text-[0.62rem] font-semibold uppercase ${image.state === "uploaded" ? "bg-[#244b36]/90 text-white" : image.state === "failed" ? "bg-[#8f4437]/90 text-white" : "bg-[#faf9f4]/95 text-[#244b36]"}`}>
                {image.state === "selected" ? "Selected" : image.state === "queued" ? "Queued" : image.state === "uploading" ? "Uploading" : image.state === "failed" ? "Upload failed" : "Uploaded"}
              </span>
              {image.state === "uploading" ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm">
                  <RefreshCw className="size-5 animate-spin text-[#244b36]" aria-hidden="true" />
                  <span className="mt-1 text-xs text-[#526657]">Uploading…</span>
                </div>
              ) : null}
              {image.state === "failed" ? (
                <div className="absolute right-1 bottom-1 flex max-w-[75%] items-center gap-1">
                  <Button type="button" variant="outline" size="icon-sm" disabled={disabled} onClick={() => void retryUpload(image.id)} aria-label={`Retry image ${index + 1}`} className="border-[#d9dfd4] bg-[#faf9f4]/95 text-[#a64d3d]">
                    <RefreshCw className="size-4" aria-hidden="true" />
                  </Button>
                  <span className="truncate text-[0.6rem] text-[#a64d3d]">{image.error || "Upload failed"}</span>
                </div>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute top-1 right-1 z-10 bg-destructive/90 p-1.5 text-white hover:bg-destructive"
                disabled={disabled || image.state === "uploading"}
                onClick={() => removeImage(image.id)}
                aria-label={`Remove image ${index + 1}`}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}

      {snapshot.status.isUploading || snapshot.status.hasIdle || snapshot.status.hasErrors ? (
        <p role="status" aria-live="polite" className="text-xs text-[#718071]">
          {snapshot.status.isUploading ? "Uploading images…" : snapshot.status.hasErrors ? "Retry or remove failed images before saving." : snapshot.status.hasIdle ? "Selected images are waiting to upload." : null}
        </p>
      ) : null}
      <p className="text-[0.62rem] leading-relaxed text-[#718071]">
        Images are uploaded securely and stored by GreenBasket. Removing an image removes it from this form.
      </p>
    </div>
  );
}
