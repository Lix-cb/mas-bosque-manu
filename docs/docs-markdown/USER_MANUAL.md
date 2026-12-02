# User Manual

**System:** Más Botón Manu (working name), developed for Más Bosque Manu A.C.
**Applies to:** visitor app 1.1.0, rescuer app 1.1.0 and the admin panel, December 2026

This manual is for the people who use the system: visitors of Bosque La Primavera, the
rescue brigade and park coordination. The apps show the name and logo of Más Bosque Manu,
the association that operates the service. Every screen is in Spanish, so this manual quotes
button and screen names exactly as they appear, in *italics*, with an English explanation the
first time they appear.

## Important notices

- **This is a local test system.** Requests go only to the park's own server and its
  rescuers. The apps do **not** contact 911 or any public emergency service. Each screen
  shows a yellow strip or tag with *Prueba local* ("local test").
- **A folio is not an ambulance.** When the visitor app shows a folio (for example
  `MBM-0252`), the park server has received the request. It does not mean that a rescuer is
  on the way until the status says so.
- **The app needs the park network to send an SOS.** Without it, the request is saved on the
  phone and sent later, only while the app is open. If your life is in danger, also use any
  other means available.
- **Map paths are not validated.** Trails come from OpenStreetMap and have not been checked
  in the field. Do not use them to plan an evacuation.
- **No radio connection yet.** The system works over the park's Wi-Fi network. A future
  version may use LoRa radios; that function does **not** exist today.

## Before you start

| Who | What you need |
|---|---|
| Visitor | An Android phone with the visitor app installed, and the park's Wi-Fi network when preparing the visit |
| Rescuer | An Android phone with the rescuer app and an account given by coordination |
| Coordination | A computer with a web browser on the park network and an administrator account |

The park staff will tell you the **server address**, for example `http://192.168.1.20:4000`.

---

## Part 1. Visitor App

### 1.1 First launch and permissions

1. Open the app and tap *Comenzar* ("Start").
2. On *Prepara tu visita* ("Prepare your visit") tap *Conceder permisos* ("Grant
   permissions") and allow location **while using the app**. Location lets your request carry
   your position. Bluetooth and notifications are not used.
3. Tap *Continuar*. If the map is still missing, *Configuración incompleta* ("Setup
   incomplete") appears:
   - *Completar configuración* takes you to the map download (recommended).
   - *Continuar de todos modos* lets you continue. The SOS works without the map or GPS.

### 1.2 Connecting to the park server

The app tries to find the server by itself. If the park staff gives you an address:

1. Tap the yellow strip *Prueba local / No contacta al 911* at the top of any screen.
2. In *Ajustes de la prueba* ("Test settings"), under *Servidor del parque* ("Park server"),
   write the address in *Dirección de la API*.
3. Tap *Guardar* ("Save"), then *Probar conexión* ("Test connection").
4. *Estado* ("Status") must say *Disponible* ("Available"). *Automática* returns to the
   automatic address.

### 1.3 Downloading and updating the map

1. While connected to the park network, tap *Preparar mapa* ("Prepare map") on Home, on the
   *Mapa* tab or on *Consejos* (or *Completar configuración* during the first launch).
2. Tap *Descargar mapa* ("Download map"). When *Mapa guardado* ("Map saved") appears, the
   screen shows the version, the date the park published it and what it contains. Tap *Abrir
   mapa* or *Volver al inicio*.
3. Updates are automatic: while the app is open and reaches the server, it checks for new
   information every few seconds. When the park publishes a change, *Mapa actualizado*
   ("Map updated") appears with what is new, edited or removed. *Ver en el mapa* shows the
   point; *Entendido* hides the notice.
4. On the download screen, *Actualizar ahora* ("Update now") checks for changes immediately.

The base map of the forest is part of the app, so it is visible even before the first
download.

### 1.4 Using the information offline

Once downloaded, the following works with no network at all, including in airplane mode:

- **Home (*Inicio*)**: your distance and direction to the nearest medical kit or risk zone
  (for example *Estás a 160 m de Kit médico*), a small map, GPS and server status.
- **Map (*Mapa*)**: the forest base map, trails, places and signs. Use the tabs *Rutas*,
  *Lugares* and *Señales*, the search box, and the *+* and *−* buttons. Tap a marker to see
  its details; *Cerrar ficha* closes them. Your position is the blue dot.
- **Safety tips (*Consejos*)**: the advice published by the park.

### 1.5 Requesting help (SOS)

1. On *Inicio*, tap the red **SOS** button (*Solicitar ayuda*).
2. On *¿Necesitas ayuda?* tap *Confirmar SOS* (or *Cancelar* to go back).
3. On *Detalles de emergencia* ("Emergency details"):
   - *Tu ubicación* shows your GPS position and its accuracy. The request can be sent
     without GPS.
   - *Descripción (opcional)*: write briefly what happened, for example "Fell off my bike,
     hurt shoulder".
   - *Referencia cercana (opcional)*: choose a nearby trail, place or sign if you know it.
4. Tap *Enviar alerta* ("Send alert").
5. *Alerta recibida* ("Alert received") with a folio means the park server stored your
   request. Stay calm, save battery and, if it is safe, remain in an identifiable place.

### 1.6 Checking the status of your request

Tap *Ver estado* after sending, or tap *Tu solicitud* on Home. *Estado de emergencia* shows
three steps:

| Step | Meaning |
|---|---|
| *Guardada en este teléfono* | The request is stored on your phone with an identifier |
| *Recibida por el servidor* | The park server registered it and gave it a folio |
| *Aceptada por un rescatista* | A rescuer took the case |

The title then follows the rescuer's progress: *Recibida por el servidor*, *Aceptada por un
rescatista*, *Rescatista en camino* ("rescuer on the way"), *Rescatista en sitio* ("rescuer on
site"), *Evacuación registrada* and *Atención cerrada* ("care closed"). There is no estimated
arrival time.

### 1.7 If there is no connection

| What you see | Meaning | What to do |
|---|---|---|
| *Sin conexión con el servidor: el SOS se guardará en este teléfono* (Home) | The phone cannot reach the park server | You can still send the SOS; it will be saved |
| *Alerta pendiente* / *Guardada, sin enviar* | Saved on the phone, not delivered yet | Keep the app open and move toward the park's Wi-Fi. It retries by itself; *Reintentar envío* retries now |
| *Enviada, sin confirmación* | It may have arrived, but the server did not answer | Do not assume help is coming. Wait for a folio and use other means if you can |
| *El servidor no aceptó la solicitud* | The server rejected the data | Send a new request and contact staff by other means |

A request is sent only once, even after several retries. Closing the app keeps the request,
but it is sent again only when the app is open.

### 1.8 Troubleshooting (visitor)

| Problem | Solution |
|---|---|
| *Probar conexión* does not say *Disponible* | Check that you are on the park's Wi-Fi, not mobile data. If Android says the Wi-Fi has no internet, choose to keep the connection |
| No GPS position (*Buscando GPS*) | Go to an open area. The SOS can be sent without GPS; add a nearby reference instead |
| The map has no trails or points | Download the map while connected (*Descargar mapa*) |
| *Mapa actualizado* never appears | Updates arrive only while the app is open and connected to the park server |
| You want to remove old requests | In *Ajustes de la prueba*, use *Quitar solicitudes cerradas* |

---

## Part 2. Rescuer App

### 2.1 Signing in

1. Open the app. On *Acceso del equipo* ("Team access"), if coordination gave you a server
   address, tap *Servidor del parque*, write it and tap *Guardar*.
2. Enter your e-mail in *Usuario* and your password in *Contraseña*.
3. Tap *Ingresar a la central*. The *Alertas* screen opens.

Use only the account assigned to you. Coordination can deactivate it at any time.

### 2.2 Viewing alerts

*Alertas* shows your team, availability and the time of the last server check.

- The dark panel at the top lists every alert **nobody has accepted yet**. The first one
  shows its age, priority, folio, reported place and GPS state, with the red button *Ver y
  aceptar* ("View and accept"). The others appear below it.
- The tabs *Activas*, *Todas* and *Cerradas* filter your incident list.
- *Lista confirmada por el servidor a las …* tells you when the list was last confirmed.
- A red mark on the *Alertas* tab means there are unassigned alerts.

The other tabs are *Mapa* (incidents and park references on the map), *Casos* (search all
the incidents your account can see) and *Perfil*.

### 2.3 Incident details and location

Open an alert to see *Detalle del incidente*: folio, title, *Zona reportada* ("reported
area"), *Descripción*, *Ubicación GPS* with its accuracy, *Asignación* and *Estado actual*.

Tap *Ver ubicación en mapa* to see the person's position with nearby kits, aid points and
risk zones published by the park. The base map works without network. GPS accuracy can be
worse under dense vegetation; confirm the area with the person or by radio when possible.

### 2.4 Accepting a request

1. In the incident, tap *Aceptar incidente*.
2. Confirm with *Sí, aceptar* (*Volver* cancels).
3. The message *Aceptaste MBM-…* confirms the server registered you as responsible. The
   visitor sees *Aceptada por un rescatista*.

If another rescuer accepted the same incident first, the server tells you who took it.

### 2.5 Updating and closing an incident

The response cycle is *Recibido* → *Despachado* ("dispatched") → *En sitio* ("on site") →
*Evacuado* (optional) → closed. Steps cannot be skipped.

1. Tap *Actualizar estado*. Under *Ciclo de respuesta*, tap the next stage (for example
   *Marcar como Despachado*).
2. Optionally add *Notas de atención* (operational notes only, no unnecessary personal data).
3. Tap *Guardar actualización*. *Seguimiento* shows the *Historial de atención* with each
   step and its time.

To close the case:

1. When the incident is *En sitio* or *Evacuado*, tap *Cerrar incidente*.
2. Choose the *Resultado*: *Atendido en sitio*, *Evacuación completada*, *Falsa alarma*,
   *Reporte duplicado* or *Sin contacto*, and add final notes if needed.
3. Confirm the closure. Close a case only after completing the procedure.

### 2.6 Profile and pending changes

In *Perfil* you can set your availability (*En turno*, *Ocupado*, *Fuera de turno*), check
the server address and sign out with *Cerrar sesión*.

If the phone loses the connection while you act, the action waits in *Cambios pendientes*
("pending changes") until the server confirms it. *Reintentar conexión* tries again.

### 2.7 Troubleshooting (rescuer)

| Problem | Solution |
|---|---|
| "Escribe tu correo y tu contraseña" | Both fields are required |
| Sign-in refused | Check the e-mail and password; after several failed attempts, wait a few minutes. Ask coordination if your account was deactivated |
| *Sin conexión* or *Cambios pendientes* | Move within range of the park Wi-Fi; your actions are sent when the server confirms them |
| *Cerrar incidente* is disabled | The incident must first reach *En sitio* or *Evacuado* |
| An incident disappeared from *Activas* | It was closed or assigned to another team; check *Todas* or *Casos* |

---

## Part 3. Admin Panel

### 3.1 Accessing the system

1. On a computer connected to the park network, open the address given by the technical team
   (for example `http://192.168.1.20:5173`; on the server laptop, `http://localhost:5173`).
2. Enter *Correo electrónico* and *Contraseña*, and click *Entrar al panel*.

The left rail gives access to *Panel general*, *Incidentes*, *Rescatistas*, *Mapas y puntos*,
*Contenido*, *Reportes* and *Configuración*. The yellow plate *Prueba local* is always
visible. When you finish, sign out with *Cerrar sesión* in *Configuración*, especially on a
shared computer.

### 3.2 Monitoring emergencies (*Panel general*)

- The red field at the top names the oldest unassigned alert (*MBM-… sin asignar desde
  las …*) with *Asignar equipo* ("assign team").
- The figure strip shows open incidents, unassigned incidents, requests received in the last
  24 hours and rescuers on duty.
- *Mapa operativo* places the incidents on the forest map, and *Incidentes abiertos* lists
  them by priority with status, team and time.
- The bell in the top bar shows the number of unassigned alerts.

### 3.3 Incidents and their history

1. Open *Incidentes*. Filter with *Todos*, *Activos* or *Cerrados*, or search by folio, place
   or rescuer in the top bar.
2. Click a row to open its detail:
   - *Información del registro*: category, priority, reported area, GPS, phone and server
     times, *Asignado a* and the visitor's description.
   - *Acciones*: *Cambiar estado* and *Asignar rescatista* → *Guardar asignación*. Assigning
     a new incident counts as accepting it on the rescuer's behalf.
   - *Ubicación*: the map with the visitor's GPS position.
   - *Historial*: every event with its time and the person responsible.
3. *Nuevo reporte* records a request received by phone or radio. Fill in the form and click
   *Crear registro*; the incident reaches the rescuers' inbox like any other.

### 3.4 Managing geographic points (*Mapas y puntos*)

1. Choose the layer: *Rutas* (trails), *Lugares* (kits, aid points, risk zones, accesses,
   viewpoints, references) or *Señales* (signs).
2. Click *Añadir en el mapa* and then the exact spot on the map, or use *Añadir punto* to type
   the data first.
3. Complete the form: *Nombre*, *Resumen*, *Descripción*, *Tipo* and, for a medical kit, its
   contents and stock. The position appears in *Latitud* and *Longitud*.
4. Keep *Estado* as *Borrador (privado)* ("draft") and click *Guardar*. Drafts never reach
   visitors.
5. To change a point, select it on the map or in the list and use *Editar*, *Publicar*,
   *Retirar* ("retire") or *Eliminar* ("delete"). *Mostrar retirados* shows retired points.

> Enter only positions checked in the field. The server rejects coordinates far from the
> forest. A point mentioned by an incident cannot be deleted, only retired, so the incident
> history keeps its reference.

### 3.5 Publishing updates for visitors

1. The box *Información que descargan los visitantes* shows the current version and when it was
   published.
2. Click *Publicar cambios (N borradores)*, review the list in *¿Publicar cambios?* and click
   *Publicar N*.
3. Phones that are open and connected download the new version within seconds and show *Mapa
   actualizado*. Phones that are offline receive it the next time they connect.

Editing or deleting a published point changes the visitor download immediately.

### 3.6 Other administrative functions

| Section | What you can do |
|---|---|
| *Rescatistas* | Create accounts (*Agregar rescatista*) and teams, set availability, change passwords (minimum 8 characters), choose the role (*Rescatista* or *Administración*), and deactivate or reactivate accounts. Deactivation takes effect immediately |
| *Contenido* | Write, publish and retire the safety tips that visitors download (*Nuevo contenido*); mark one as featured |
| *Reportes* | View incidents by period (*Últimos 30 días*, *Últimos 90 días*, *Año en curso*) and status, see *Incidentes por categoría*, and download the data with *Exportar CSV* |
| *Configuración* | Set the session duration (1 to 72 hours) and which incidents rescuers can see (*Guardar configuración*), review *Auditoría de actividad* (the latest sign-ins, failed sign-ins and changes), and sign out |

Exported files contain locations and personal descriptions. Keep them on park computers and
delete them when no longer needed.

### 3.7 Troubleshooting (admin panel)

| Problem | Solution |
|---|---|
| The page does not open from another computer | Both computers must be on the same network; ask the technical team to check that the server is running |
| "Servidor" errors or empty pages | The server or its database is stopped. Ask the technical team to restart them |
| A rescuer account is refused on the panel | The panel accepts only administrator accounts |
| A published point does not appear on a phone | The phone must open the app while connected to the park network |
| The map shows no background | The panel's map background needs internet; points and paths are still shown |

---

## Appendix. Incident statuses

| Panel and rescuer | Visitor app | Meaning |
|---|---|---|
| *Nueva* | *Recibida por el servidor* | Stored by the server; nobody has accepted it |
| *Recibido* | *Aceptada por un rescatista* | A rescuer took the case |
| *Despachado* | *Rescatista en camino* | The team left toward the person |
| *En sitio* | *Rescatista en sitio* | The team reached the person |
| *Evacuado* | *Evacuación registrada* | The person was moved out (optional) |
| *Cerrado* | *Atención cerrada* | Closed with a result |
