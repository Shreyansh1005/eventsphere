/** Read an image file, shrink it so it fits in a data URL under ~300 KB */
export function imageToDataUrl(file, max = 900) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return reject(new Error('Use a PNG, JPG or WEBP image'));
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      // PNG keeps QR modules crisp; fall back to JPEG for large photos
      let url = c.toDataURL('image/png');
      if (url.length > 380_000) url = c.toDataURL('image/jpeg', 0.85);
      resolve(url);
    };
    img.onerror = () => reject(new Error('Could not read that image'));
    img.src = URL.createObjectURL(file);
  });
}