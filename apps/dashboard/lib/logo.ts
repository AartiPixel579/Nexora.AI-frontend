/**
 * Uploading the company logo (F02, backend B12) in three steps:
 *   1. POST /v1/tenant/logo-upload-url {content_type, size_bytes} -> a one-time upload link
 *   2. PUT the file to that link (straight to file storage, not through our servers)
 *   3. the caller saves the returned object_key with PATCH /v1/tenant/settings
 */
import { api } from "./api";
import { ApiError, unwrap } from "./errors";

export const LOGO_TYPES = ["image/png", "image/jpeg", "image/svg+xml"] as const;
export type LogoType = (typeof LOGO_TYPES)[number];
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

/** A message for the user if the file cannot be a logo, otherwise null. */
export function checkLogoFile(file: File): string | null {
  if (!(LOGO_TYPES as readonly string[]).includes(file.type)) {
    return "The logo must be a PNG, JPEG or SVG image.";
  }
  if (file.size === 0) return "This file is empty.";
  if (file.size > LOGO_MAX_BYTES) return "The logo can be at most 2 MB.";
  return null;
}

/** Steps 1 and 2. Returns the object_key to save in the settings. */
export async function uploadLogo(file: File): Promise<string> {
  const problem = checkLogoFile(file);
  if (problem) throw new ApiError(400, "validation_error", problem);

  const link = unwrap(
    await api.POST("/v1/tenant/logo-upload-url", {
      body: { content_type: file.type as LogoType, size_bytes: file.size },
    }),
  );

  // Plain fetch, without our login token: the link itself is the permission.
  // The link was signed for exactly this type and size.
  const upload = await fetch(link.upload_url, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!upload.ok) {
    throw new ApiError(upload.status, "upload_failed", "The logo upload failed. Please try again.");
  }
  return link.object_key;
}
