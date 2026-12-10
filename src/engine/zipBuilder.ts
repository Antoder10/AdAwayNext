export interface ZipInputFile {
  path: string;
  content: string;
}

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16LE(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value & 0xffff, true);
}

function writeUint32LE(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value >>> 0, true);
}

export function sanitizeZipEntryPath(rawPath: string): string {
  if (!rawPath.trim() || rawPath.startsWith('/') || rawPath.includes('\0') || rawPath.includes('\\')) {
    throw new Error(`Unsafe ZIP entry path rejected: ${rawPath}`);
  }
  if (/^[a-zA-Z]:/.test(rawPath)) {
    throw new Error(`Unsafe ZIP entry path rejected: ${rawPath}`);
  }
  const segments = rawPath.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') {
      throw new Error(`Unsafe ZIP entry path segment rejected: ${rawPath}`);
    }
  }
  return segments.join('/');
}

/**
 * Creates a standards-compliant PKZIP archive (Store method 0) in pure TypeScript.
 * Compatible with Android Studio, macOS Archive Utility, Windows Explorer, and unzip.
 */
export function buildZipArchive(files: ZipInputFile[]): Uint8Array {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];

  let offset = 0;
  let centralSize = 0;

  for (const file of files) {
    const cleanPath = sanitizeZipEntryPath(file.path);
    const nameBytes = encoder.encode(cleanPath);
    const dataBytes = encoder.encode(file.content);
    const checksum = crc32(dataBytes);

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lhView = new DataView(localHeader.buffer);
    writeUint32LE(lhView, 0, 0x04034b50); // Local file header signature
    writeUint16LE(lhView, 4, 20); // Version needed to extract (2.0)
    writeUint16LE(lhView, 6, 0x0800); // UTF-8 filename flag
    writeUint16LE(lhView, 8, 0); // Compression method: Store
    writeUint16LE(lhView, 10, 0); // Mod time
    writeUint16LE(lhView, 12, 0x5986); // Mod date (2026)
    writeUint32LE(lhView, 14, checksum);
    writeUint32LE(lhView, 18, dataBytes.length);
    writeUint32LE(lhView, 22, dataBytes.length);
    writeUint16LE(lhView, 26, nameBytes.length);
    writeUint16LE(lhView, 28, 0); // Extra field length
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, dataBytes);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cdView = new DataView(centralHeader.buffer);
    writeUint32LE(cdView, 0, 0x02014b50); // Central directory signature
    writeUint16LE(cdView, 4, 20); // Version made by
    writeUint16LE(cdView, 6, 20); // Version needed
    writeUint16LE(cdView, 8, 0x0800); // UTF-8 flag
    writeUint16LE(cdView, 10, 0); // Store
    writeUint16LE(cdView, 12, 0); // Mod time
    writeUint16LE(cdView, 14, 0x5986); // Mod date
    writeUint32LE(cdView, 16, checksum);
    writeUint32LE(cdView, 20, dataBytes.length);
    writeUint32LE(cdView, 24, dataBytes.length);
    writeUint16LE(cdView, 28, nameBytes.length);
    writeUint16LE(cdView, 30, 0); // Extra length
    writeUint16LE(cdView, 32, 0); // Comment length
    writeUint16LE(cdView, 34, 0); // Disk number
    writeUint16LE(cdView, 36, 0); // Internal attrs
    writeUint32LE(cdView, 38, 0); // External attrs
    writeUint32LE(cdView, 42, offset); // Relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
    centralSize += centralHeader.length;
  }

  // End of Central Directory record (22 bytes)
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  writeUint32LE(eocdView, 0, 0x06054b50);
  writeUint16LE(eocdView, 4, 0);
  writeUint16LE(eocdView, 6, 0);
  writeUint16LE(eocdView, 8, files.length);
  writeUint16LE(eocdView, 10, files.length);
  writeUint32LE(eocdView, 12, centralSize);
  writeUint32LE(eocdView, 16, offset);
  writeUint16LE(eocdView, 20, 0);

  const totalSize = offset + centralSize + eocd.length;
  const archive = new Uint8Array(totalSize);
  let cursor = 0;

  for (const chunk of localChunks) {
    archive.set(chunk, cursor);
    cursor += chunk.length;
  }
  for (const chunk of centralChunks) {
    archive.set(chunk, cursor);
    cursor += chunk.length;
  }
  archive.set(eocd, cursor);

  return archive;
}
