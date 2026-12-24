/**
 * Comprime una imagen local en el navegador usando Canvas a formato WebP ligero
 * (fallback a JPEG si el navegador no soporta WebP) para mantenerla < 40 KB
 * y guardarla gratis en Firestore (Plan Spark $0, sin Firebase Storage).
 */
export async function compressImageToWebpDataUrl(
  file: File,
  maxSizePx: number = 320,
  maxBase64Chars: number = 42000
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(bitmapUrl);

    // Recorte cuadrado centrado (aspect 1:1 ideal para tarjetas de menú)
    const side = Math.min(img.width, img.height);
    const sx = Math.floor((img.width - side) / 2);
    const sy = Math.floor((img.height - side) / 2);

    const targetSide = Math.min(maxSizePx, side);
    const canvas = document.createElement('canvas');
    canvas.width = targetSide;
    canvas.height = targetSide;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo inicializar el compresor de imágenes.');

    ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSide, targetSide);

    // Intentar WebP primero con calidades decrecientes hasta cumplir el tope de tamaño
    const qualities = [0.72, 0.58, 0.45, 0.35];
    for (const q of qualities) {
      const webp = canvas.toDataURL('image/webp', q);
      if (webp.startsWith('data:image/webp;base64,') && webp.length <= maxBase64Chars) {
        return webp;
      }
    }

    // Fallback JPEG si el navegador no codifica WebP o superó el tope
    for (const q of qualities) {
      const jpeg = canvas.toDataURL('image/jpeg', q);
      if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= maxBase64Chars) {
        return jpeg;
      }
    }

    // Último intento reduciendo dimensiones a 200x200
    canvas.width = 200;
    canvas.height = 200;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, 200, 200);
    const smallJpeg = canvas.toDataURL('image/jpeg', 0.45);
    if (smallJpeg.length <= maxBase64Chars) {
      return smallJpeg;
    }

    throw new Error('La imagen sigue siendo muy pesada. Prueba con otra foto más sencilla.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    img.src = src;
  });
}

export function isValidImageInput(val: string): boolean {
  if (!val) return true;
  if (val.length > 45000) return false;
  return (
    val.startsWith('https://') ||
    val.startsWith('data:image/webp;base64,') ||
    val.startsWith('data:image/jpeg;base64,') ||
    val.startsWith('data:image/png;base64,')
  );
}
