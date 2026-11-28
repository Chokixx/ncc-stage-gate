export const OMEGA_MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024;
export const STANDARD_MAX_FILE_BYTES = 100 * 1024 * 1024;

const OMEGA_PRESENTATION_RE = /\.(pdf|ppt|pptx)$/i;

export function omegaPresentationError(
  filename: string | null | undefined,
  size: number | null | undefined,
): string | null {
  if (!filename) return "Adjunta la presentación final en PDF o PowerPoint.";
  if (!OMEGA_PRESENTATION_RE.test(filename.trim())) {
    return "La presentación final debe ser un archivo PDF, PPT o PPTX.";
  }
  if (typeof size !== "number" || !Number.isFinite(size) || size < 0) {
    return "No se pudo comprobar el tamaño de la presentación.";
  }
  if (size > OMEGA_MAX_FILE_BYTES) {
    return "La presentación final no puede superar los 2 GB.";
  }
  return null;
}
