/* ==========================================================================
   Image Utility - client-side compression for Firestore-stored images
   ========================================================================== */

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image'));
    img.src = src;
  });
}

export async function fileToCompressedDataUrl(file, options = {}) {
  const { maxSize = 320, quality = 0.8, maxLength = 200000 } = options;
  const original = await readFileAsDataUrl(file);

  if (!original.startsWith('data:image/')) {
    throw new Error('Not an image file');
  }

  let image;
  try {
    image = await loadImage(original);
  } catch {
    if (original.length <= maxLength) return original;
    throw new Error('Image is too large');
  }

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  let size = maxSize;
  let output = original;

  while (true) {
    const scale = Math.min(1, size / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    output = canvas.toDataURL('image/jpeg', quality);

    if (output.length <= maxLength || size <= 160) break;
    size = Math.round(size * 0.7);
  }

  return output;
}
