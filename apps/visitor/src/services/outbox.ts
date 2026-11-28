import { serverAddress } from '@/services/server';
import { SosOutbox, createHttpTransport } from '@/services/sos-outbox';
import { deviceStore } from '@/services/storage';

/** The phone's single SOS outbox, stored in AsyncStorage. */
export const outbox = new SosOutbox(
  deviceStore,
  createHttpTransport({ baseUrl: () => serverAddress.current, timeoutMs: 10_000 }),
);
