import { inflateRawSync } from 'node:zlib';

// Lê o diretório central e os corpos do ZIP para testar o resultado, não os mocks.
export function readZip(buffer: Buffer): { name: string; content: Buffer }[] {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error('ZIP incompleto.');
  const entries = buffer.readUInt16LE(end + 10);
  let offset = buffer.readUInt32LE(end + 16);
  return Array.from({ length: entries }, () => {
    if (buffer.readUInt32LE(offset) !== 0x02014b50)
      throw new Error('Diretório ZIP inválido.');
    const method = buffer.readUInt16LE(offset + 10);
    const size = buffer.readUInt32LE(offset + 20);
    const nameSize = buffer.readUInt16LE(offset + 28);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameSize);
    const local = buffer.readUInt32LE(offset + 42);
    const start =
      local +
      30 +
      buffer.readUInt16LE(local + 26) +
      buffer.readUInt16LE(local + 28);
    const body = buffer.subarray(start, start + size);
    const content = method === 8 ? inflateRawSync(body) : body;
    offset +=
      46 +
      nameSize +
      buffer.readUInt16LE(offset + 30) +
      buffer.readUInt16LE(offset + 32);
    return { name, content };
  });
}
