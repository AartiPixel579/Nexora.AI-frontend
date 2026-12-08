/**
 * Upload a file to file storage with a pre-signed link from the backend (F02 logo, F03
 * documents). Plain fetch without our login token: the link itself is the permission,
 * and it was signed for exactly this file type and size.
 */
import { ApiError } from "./errors";

export async function putToStorage(uploadUrl: string, file: File): Promise<void> {
  const upload = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!upload.ok) {
    throw new ApiError(upload.status, "upload_failed", "The upload failed. Please try again.");
  }
}
