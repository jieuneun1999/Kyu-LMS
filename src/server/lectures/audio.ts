import { spawn } from "node:child_process";

export class ClipError extends Error {}

function pcmHeader(length: number) {
  const header = Buffer.alloc(44);
  header.write("RIFF");
  header.writeUInt32LE(36 + length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(16000, 24);
  header.writeUInt32LE(32000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(length, 40);
  return header;
}

export function pcmWav(pcm: Buffer) {
  return Buffer.concat([pcmHeader(pcm.length), pcm]);
}

export async function decodeLectureClip(bytes: Buffer, maxSeconds: number, signal: AbortSignal) {
  const isWav = bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WAVE";
  const isWebm = bytes.length >= 4 && bytes.readUInt32BE(0) === 0x1a45dfa3;
  if (!isWav && !isWebm) throw new ClipError("Provide a complete WebM or WAV audio clip.");
  signal.throwIfAborted();

  const pcmLength = bytes.length - 44;
  if (isWav && pcmLength >= 0 && pcmLength % 2 === 0 && bytes.subarray(0, 44).equals(pcmHeader(pcmLength))) {
    if (pcmLength > maxSeconds * 32000) throw new ClipError("The audio exceeds the allowed clip duration.");
    if (pcmLength < 3200) throw new ClipError("The audio file could not be decoded.");
    return { durationMs: Math.ceil(pcmLength / 32), wav: bytes };
  }

  const pcm = await new Promise<Buffer>((resolve, reject) => {
    const child = spawn("ffmpeg", [
      "-nostdin", "-v", "error", "-xerror", "-max_alloc", "16777216",
      "-protocol_whitelist", "pipe", "-threads", "1", "-f", isWav ? "wav" : "matroska",
      "-i", "pipe:0", "-map", "0:a:0", "-vn", "-sn", "-dn",
      "-t", String(maxSeconds + 1), "-ac", "1", "-ar", "16000", "-f", "s16le", "pipe:1",
    ], { stdio: ["pipe", "pipe", "ignore"], windowsHide: true, signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) });
    const chunks: Buffer[] = [];
    let length = 0;
    let tooLong = false;
    child.stdout.on("data", (chunk: Buffer) => {
      length += chunk.length;
      if (length > maxSeconds * 32000) {
        tooLong = true;
        child.kill();
      } else chunks.push(chunk);
    });
    child.stdin.on("error", () => {});
    child.on("error", () => reject(new ClipError("The audio decoder is unavailable or timed out.")));
    child.on("close", code => {
      if (tooLong) reject(new ClipError("The audio exceeds the allowed clip duration."));
      else if (code !== 0 || length < 3200) reject(new ClipError("The audio file could not be decoded."));
      else resolve(Buffer.concat(chunks));
    });
    child.stdin.end(bytes);
  });
  return { durationMs: Math.ceil(pcm.length / 32), wav: pcmWav(pcm) };
}
