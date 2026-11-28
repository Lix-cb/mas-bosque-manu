import { networkInterfaces } from 'node:os';

export type LanAddress = { name: string; address: string };

/** IPv4 addresses other devices on the same network can use to reach this laptop. */
export function lanAddresses(): LanAddress[] {
  const result: LanAddress[] = [];
  for (const [name, entries] of Object.entries(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal && !entry.address.startsWith('169.254.')) {
        result.push({ name, address: entry.address });
      }
    }
  }
  // Wi-Fi first: it is the adapter phones usually share with the laptop.
  return result.sort((a, b) => Number(/wi-?fi|wlan|inal/i.test(b.name)) - Number(/wi-?fi|wlan|inal/i.test(a.name)));
}
