import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  const [algorithm, cost, blockSize, parallelism, salt, hash] = parts;
  if (
    parts.length !== 6 ||
    algorithm !== 'scrypt' ||
    cost !== '131072' ||
    blockSize !== '8' ||
    parallelism !== '1' ||
    !/^[a-f0-9]{32}$/.test(salt ?? '') ||
    !/^[a-f0-9]{128}$/.test(hash ?? '')
  )
    return false;

  const key = await new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt!,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      },
    );
  });
  return timingSafeEqual(key, Buffer.from(hash!, 'hex'));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const key = await new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      },
    );
  });

  return `scrypt$131072$8$1$${salt}$${key.toString('hex')}`;
}
