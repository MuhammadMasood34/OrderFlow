"use client";

import { useRef, useState } from "react";
import { upload } from "@imagekit/next";
import { X, Upload, Loader2, Star } from "lucide-react";

export interface UploadedImage {
  url: string;
  fileId: string;
  isPrimary: boolean;
}

interface ImageUploaderProps {
  images: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
}

export function ImageUploader({ images, onChange }: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);

    try {
      const authRes = await fetch("/api/upload-auth");
      if (!authRes.ok) throw new Error("Could not authorize upload");
      const auth = await authRes.json();

      const uploaded: UploadedImage[] = [];
      for (const file of Array.from(files)) {
        const result = await upload({
          file,
          fileName: file.name,
          folder: "/products",
          publicKey: auth.publicKey,
          signature: auth.signature,
          token: auth.token,
          expire: auth.expire,
        });
        uploaded.push({
          url: result.url!,
          fileId: result.fileId!,
          isPrimary: false,
        });
      }

      const combined = [...images, ...uploaded];
      if (!combined.some((image) => image.isPrimary) && combined.length > 0) {
        combined[0].isPrimary = true;
      }
      onChange(combined);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function removeImage(fileId: string) {
    const remaining = images.filter((image) => image.fileId !== fileId);
    if (remaining.length > 0 && !remaining.some((image) => image.isPrimary)) {
      remaining[0].isPrimary = true;
    }
    onChange(remaining);
  }

  function makePrimary(fileId: string) {
    onChange(
      images.map((image) => ({ ...image, isPrimary: image.fileId === fileId })),
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {images.map((image) => (
          <div
            key={image.fileId}
            className={`group relative h-20 w-20 overflow-hidden rounded-lg border ${
              image.isPrimary
                ? "border-blue-500 ring-2 ring-blue-200"
                : "border-slate-200"
            }`}
          >
            <img
              src={image.url}
              alt=""
              className="h-full w-full object-cover"
            />

            <button
              type="button"
              onClick={() => removeImage(image.fileId)}
              className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => makePrimary(image.fileId)}
              className={`absolute bottom-1 left-1 rounded-full p-1 transition ${
                image.isPrimary
                  ? "bg-blue-600 text-white"
                  : "bg-black/60 text-white opacity-0 group-hover:opacity-100"
              }`}
              aria-label={
                image.isPrimary ? "Primary image" : "Make primary image"
              }
              title={
                image.isPrimary
                  ? "Primary image — shown in product listings"
                  : "Make primary"
              }
            >
              <Star
                className="h-3 w-3"
                fill={image.isPrimary ? "currentColor" : "none"}
              />
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-slate-400 hover:border-blue-400 hover:text-blue-500 disabled:cursor-not-allowed"
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Upload className="h-5 w-5" />
          )}
          <span className="text-xs">{uploading ? "Uploading" : "Add"}</span>
        </button>
      </div>

      <p className="mt-2 text-xs text-slate-400">
        Click the star on an image to set it as the primary photo shown in your
        product list.
      </p>

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}
