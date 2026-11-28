// Prints the addresses to type on phones and other laptops on the same network.
import { config } from '../src/config.ts';
import { lanAddresses } from '../src/lib/network.ts';

const addresses = lanAddresses();
if (addresses.length === 0) {
  console.log('No se encontró una red local. Conecta la laptop al Wi-Fi que usarán los teléfonos.');
} else {
  for (const { name, address } of addresses) {
    console.log(`\n${name}: ${address}`);
    console.log(`  API (salud):        http://${address}:${config.port}/api/v1/health`);
    console.log(`  Panel admin (Vite): http://${address}:5173`);
    console.log(`  Expo visitante:     exp://${address}:8081`);
    console.log(`  Expo rescatista:    exp://${address}:8082`);
  }
}
console.log('\nEmulador de Android: la laptop es http://10.0.2.2 (por ejemplo http://10.0.2.2:4000).');
console.log('En el teléfono, abre primero la URL de salud en el navegador: si no carga, revisa Wi-Fi y firewall.');
