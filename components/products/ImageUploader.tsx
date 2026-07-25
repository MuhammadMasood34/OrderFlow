"use client"

import { useRef, useState } from "react"
import { upload } from "@imagekit/next"
import { X, Upload, Loader2 } from "lucide-react"

export interface UploadedImage {
  url: string
  fileId: string
}

interface ImageUploaderProps {
  images: UploadedImage[]
  onChange: (images: UploadedImage[]) => void
}

export function ImageUploader({ images, onChange }: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploading(true)
    setError(null)

    try {
      const authRes = await fetch("/api/upload-auth")
      if (!authRes.ok) throw new Error("Could not authorize upload")
      const auth = await authRes.json()

      const uploaded: UploadedImage[] = []
      for (const file of Array.from(files)) {
        const result = await upload({
          file,
          fileName: file.name,
          folder: "/products",
          publicKey: process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY!,
          signature: auth.signature,
          token: auth.token,
          expire: auth.expire,
        })
        uploaded.push({ url: result.url!, fileId: result.fileId! })
      }

      onChange([...images, ...uploaded])
    } catch {
      setError("Upload failed. Please try again.")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  function removeImage(fileId: string) {
    onChange(images.filter((image) => image.fileId !== fileId))
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {images.map((image) => (
          <div key={image.fileId} className="group relative h-20 w-20 overflow-hidden rounded-lg border border-slate-200">
            <img src={image.url} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => removeImage(image.fileId)}
              className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-slate-400 hover:border-blue-400 hover:text-blue-500 disabled:cursor-not-allowed"
        >
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
          <span className="text-xs">{uploading ? "Uploading" : "Add"}</span>
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  )
}