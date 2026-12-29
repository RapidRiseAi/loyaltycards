let stream,
  timer,
  generation = 0;
export function stopCamera() {
  generation++;
  clearTimeout(timer);
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
}
export async function scan(video, onCode, onError) {
  stopCamera();
  const version = generation;
  try {
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error(
        "Camera unavailable. Use HTTPS or localhost, or enter the card code.",
      );
    const media = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    if (version !== generation) {
      media.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = media;
    video.srcObject = media;
    await video.play();
    const { default: jsQR } = await import("jsqr");
    const buffer = document.createElement("canvas");
    const ctx = buffer.getContext("2d", { willReadFrequently: true });
    const frame = () => {
      if (version !== generation) return;
      if (video.readyState >= 2 && video.videoWidth) {
        buffer.width = Math.min(640, video.videoWidth);
        buffer.height = Math.round(
          (buffer.width * video.videoHeight) / video.videoWidth,
        );
        ctx.drawImage(video, 0, 0, buffer.width, buffer.height);
        const img = ctx.getImageData(0, 0, buffer.width, buffer.height);
        const result = jsQR(img.data, img.width, img.height);
        if (result) {
          stopCamera();
          onCode(result.data);
          return;
        }
      }
      timer = setTimeout(frame, 160);
    };
    frame();
  } catch (err) {
    if (version !== generation) return;
    stopCamera();
    onError(
      err.name === "NotAllowedError"
        ? "Camera access was declined. Enter the code printed on the card."
        : err.message,
    );
  }
}
