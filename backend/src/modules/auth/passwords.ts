import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const params = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const format = /^scrypt\$131072\$8\$1\$([a-f\d]{32})\$([a-f\d]{128})$/;

@Injectable()
export class PasswordService {
  private pending = 0;

  private async derive(password: string, salt: Buffer): Promise<Buffer> {
    // Cap simultaneous work: these seed-compatible parameters need ~128 MiB per call.
    if (this.pending >= 2) throw new ServiceUnavailableException('Try again shortly');
    this.pending++;
    try {
      return await new Promise<Buffer>((resolve, reject) =>
        scrypt(password, salt, 64, params, (err, key) => err ? reject(err) : resolve(key)));
    } finally {
      this.pending--;
    }
  }

  async hash(password: string) {
    const salt = randomBytes(16);
    const key = await this.derive(password, salt);
    return ['scrypt', 131072, 8, 1, salt.toString('hex'), key.toString('hex')].join('$');
  }

  async verify(password: string, stored?: string) {
    const match = stored && format.exec(stored);
    // An unknown account follows the same expensive path as a known account.
    const key = await this.derive(password, match ? Buffer.from(match[1], 'hex') : Buffer.alloc(16));
    return !!match && timingSafeEqual(key, Buffer.from(match[2], 'hex'));
  }
}
