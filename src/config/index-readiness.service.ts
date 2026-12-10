import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { provisionIndexes } from './indexes';

@Injectable()
export class IndexReadinessService implements OnApplicationBootstrap {
  constructor(@InjectConnection() private readonly connection: Connection) {}
  async onApplicationBootstrap(): Promise<void> {
    if (process.env.NODE_ENV !== 'production') return;
    const pending = await provisionIndexes(this.connection);
    if (pending.length)
      throw new Error(
        `Required indexes are missing: ${pending.join(', ')}. Run the reviewed index migration before starting the API.`,
      );
  }
}
