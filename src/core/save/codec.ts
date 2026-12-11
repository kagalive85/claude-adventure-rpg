import { SaveFormatError, parseSave } from './migrations';
import type { SaveData } from './schema';

/**
 * Export format (technical_architecture.md §6):
 *   TUS-SAVE:<formatVersion>:<sha256 hex of gzip bytes>:<base64 gzip(JSON)>
 */
const MAGIC = 'TUS-SAVE';
const FORMAT = 1;

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK)
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encodeSave(data: SaveData): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(data));
  const gz = await pipe(json, new CompressionStream('gzip'));
  return `${MAGIC}:${FORMAT}:${await sha256Hex(gz)}:${toBase64(gz)}`;
}

export async function decodeSave(text: string): Promise<SaveData> {
  const parts = text.trim().split(':');
  if (parts.length !== 4 || parts[0] !== MAGIC) throw new SaveFormatError('not a save file');
  const [, format, checksum, payload] = parts as [string, string, string, string];
  if (Number(format) !== FORMAT) throw new SaveFormatError(`unknown save file format ${format}`);
  let gz: Uint8Array;
  try {
    gz = fromBase64(payload);
  } catch {
    throw new SaveFormatError('save file is corrupted (bad encoding)');
  }
  if ((await sha256Hex(gz)) !== checksum)
    throw new SaveFormatError('save file is corrupted (checksum mismatch)');
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(await pipe(gz, new DecompressionStream('gzip'))));
  } catch {
    throw new SaveFormatError('save file is corrupted (cannot decompress)');
  }
  return parseSave(raw);
}
