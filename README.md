# Más Bosque Manu

Sistema de seguridad para visitantes del **Bosque La Primavera** (Jalisco), un área con
conectividad limitada. El visitante envía un SOS desde su teléfono, los rescatistas lo
reciben, lo aceptan y registran cada etapa, y la administración del parque lo sigue desde
un panel web. Todo funciona en una red local, sin internet.

**Equipo:** León Daniel Vilchis Arceo, Jorge Cardenas Blanco, Carlos Eduardo López Cuevas y
Carlos Gerardo Gouyonnet Sánchez. Desarrollo Móvil, Tecnológico de Monterrey.

> Los incidentes son **pruebas locales**: llegan al servidor del proyecto y a sus
> rescatistas, nunca al 911. Las apps lo indican en pantalla.

## Qué hace

- **Un mismo folio en las tres apps.** El SOS se guarda en el servidor con un folio
  (`MBM-0252`…) y cada cambio queda registrado con responsable y hora.
- **SOS sin conexión.** Se guarda primero en el teléfono y se reintenta con el mismo
  identificador; solo cuenta como recibido cuando el servidor responde con el folio.
- **Mapas sin internet.** Las APK incluyen un mapa base del bosque (OpenStreetMap) y los
  puntos que publica la administración se guardan en el teléfono.
- **Roles y sesiones.** Cuentas de rescatista y de administración; la API decide quién
  puede hacer qué. Si dos rescatistas aceptan a la vez, solo uno se queda el caso.

## Partes

| Parte | Carpeta | Tecnología | Puerto |
|---|---|---|---|
| API | `apps/api` | Node.js, Express y MySQL/MariaDB (XAMPP) | 4000 |
| Administración | `apps/admin` | React y Vite (navegador) | 5173 |
| Visitante | `apps/visitor` | Expo, React Native (Android) | 8081 |
| Rescatista | `apps/rescuer` | Expo, React Native (Android) | 8082 |

```mermaid
flowchart LR
    V["Visitante"] --> API["API Express"]
    R["Rescatista"] --> API
    A["Administración"] --> API
    API --> DB[("MySQL / MariaDB")]
```

Solo la API accede a la base de datos. Más detalle en
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) y [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Requisitos

- Windows con [XAMPP](https://www.apachefriends.org/) (solo se usa MySQL/MariaDB).
- Node.js 22.18 o más reciente.
- Teléfonos Android con Expo Go (SDK 58) o las APK, o un emulador de Android Studio.
- La laptop y los teléfonos en la **misma red Wi-Fi**. La red no necesita internet.

## Puesta en marcha

1. En XAMPP, inicia **MySQL** y anota su puerto (normalmente 3306).
2. API:

   ```bat
   cd apps\api
   npm install
   copy .env.example .env
   npm run db:setup
   npm run dev
   ```

   Si MySQL no usa el puerto 3306, cambia `DB_PORT` en `.env` antes de `db:setup`.
   Comprueba `http://localhost:4000/api/v1/health`: debe decir `"database":"ok"`.
3. Panel: `cd apps\admin`, `npm install`, `npm run dev` y abre `http://localhost:5173`.
4. Apps: en `apps\visitor` ejecuta `npx expo start`, y en `apps\rescuer`,
   `npx expo start --port 8082`. Escanea el código QR con Expo Go. Sin internet, usa
   `npm run start:offline`.

Atajo: con las dependencias instaladas y MySQL encendido, `scripts\start-local.cmd` inicia
la API y el panel. Antes de una demostración, `npm run preflight` en `apps\api` revisa
base de datos, API, panel, red y firewall.

### Cuentas de prueba

| Cuenta | App | Contraseña |
|---|---|---|
| `admin@bosque.test` | Administración | `Admin-2026` |
| `rescate.alfa@bosque.test` | Rescatista (Equipo Alfa) | `Rescate-2026` |
| `rescate.bravo@bosque.test` | Rescatista (Equipo Bravo) | `Rescate-2026` |

El visitante no necesita cuenta.

### Conectar los teléfonos

| Desde | Dirección de la API |
|---|---|
| La laptop | `http://localhost:4000` |
| Un teléfono en la misma red | `http://<ip-de-la-laptop>:4000` (`npm run urls` la muestra) |
| El emulador de Android | `http://10.0.2.2:4000` |

Para cambiarla: en Visitante, toca la franja amarilla «Prueba local» y entra a *Servidor
del parque*; en Rescatista, *Servidor del parque* en la pantalla de acceso o la pestaña
*Perfil*. Windows debe permitir Node.js en redes **privadas**.

## APK para Android

Las APK se compilan en la laptop con Android Studio. Por el límite de 260 caracteres de
Windows, copia la app a una carpeta corta fuera de OneDrive (por ejemplo `C:\mbm\v`):

```powershell
cd C:\mbm\v
npm install
npx expo prebuild --platform android
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleRelease "-PreactNativeArchitectures=arm64-v8a,x86_64" "-Pexpo.android.cmakeObjectPathMax=250"
```

El archivo queda en `android\app\build\outputs\apk\release\`. Las versiones compiladas se
guardan en `deliverables\` (fuera de git), cada una con su hash SHA-256.

## Pruebas

```bat
node scripts/verify-all.mjs
```

Revisa tipos, lint, pruebas de la API, compilación del panel y de las apps, y que las
pantallas sigan llamando a la API. `npm test` en `apps\api` necesita MySQL encendido y usa
su propia base de datos.

## Pendiente

- Pruebas con teléfonos físicos y un router sin internet.
- Transporte por radio (BLE y LoRa): la arquitectura lo permite, pero no está implementado.
- Reintentos con la app cerrada, notificaciones push, firma para Play Store y HTTPS.
- Validar en campo la ubicación de rutas, botiquines y señales.

## Estructura

```text
apps/api        API, migraciones SQL, datos de prueba y pruebas
apps/admin      Panel web de administración
apps/visitor    App del visitante
apps/rescuer    App del rescatista
design-lab      Comparación de propuestas visuales
docs            Arquitectura y decisiones (en inglés)
references      Exportación de Figma de la etapa 2
scripts         Inicio local y verificaciones
```

La interfaz está en español; el código y la documentación técnica, en inglés. Los caminos
y el mapa base son datos de © OpenStreetMap contributors (ODbL).
