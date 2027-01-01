/** Cihazdaki dosyayı indirir; ağ isteği yoktur. */
export function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  // Bazı telefonlar dosyayı tıklamadan sonra okuyor; adres hemen kapatılmıyor.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Dosyayı telefonun paylaş menüsüne verir: "done" | "cancelled" | "unsupported" | "failed". */
export async function shareFile(file) {
  const files = [file];
  if (!navigator.canShare?.({ files })) return "unsupported";
  try {
    await navigator.share({ files });
    return "done";
  } catch (err) {
    return err.name === "AbortError" ? "cancelled" : "failed";
  }
}
