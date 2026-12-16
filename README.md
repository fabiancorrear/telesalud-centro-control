# Telesalud · Centro de Control — CESFAM Vista Hermosa

**Proyecto Firebase:** `telesalud-vh`. **Hosting:** GitHub Pages. **Base:** Cloud Firestore. **Acceso:** Firebase Authentication con lista de usuarios autorizados.

**Página:** https://fabiancorrear.github.io/telesalud-centro-control/

## 1. Configuración necesaria en Firebase Console (obligatoria)

1. Abre https://console.firebase.google.com/project/telesalud-vh/overview .
2. **Build → Authentication → Sign-in method**: habilita **Email/Password**.
3. **Authentication → Users → Add user**: crea un usuario administrador con una contraseña segura. Copia su **UID** (no la contraseña).
4. **Build → Firestore Database**: crea la base de datos en modo **Producción**; elige la región adecuada para tu institución y cumplimiento.
5. **Firestore Database → Rules**: pega TODO el contenido de [firestore.rules](firestore.rules) y pulsa **Publish**. Estas reglas no se publican automáticamente al actualizar GitHub Pages.
6. **Firestore Database → Data → Start collection**:
   - ID de colección: `access`
   - ID de documento: **UID del usuario creado** (idéntico, distingue mayúsculas).
   - Campo: `active` | Tipo: **boolean** | Valor: **true**.
   - Guardar. **No crear `workspaces` manualmente**; lo hará la aplicación al subir el respaldo.
7. Repetir el punto 6 para cada usuario autorizado a consultar/modificar la información, si corresponde. **Todos los usuarios autorizados acceden al mismo dashboard compartido**, no a copias individuales.
8. **Authentication → Settings → Authorized domains**: si Firebase lo requiere, agrega `fabiancorrear.github.io` (sin https ni ruta).

## 2. Primera carga del respaldo privado

1. Abre la página GitHub Pages y **actualiza** para cargar la versión Firebase.
2. Inicia sesión con el usuario creado en Firebase Authentication.
3. Confirma que la aplicación diga que está autorizada y que la nube está vacía.
4. Pulsa **↑ Restaurar JSON privado**. Selecciona `private/respaldo-inicial-privado-2026-11.json` del paquete entregado por separado. **Nunca publiques este archivo en GitHub.**
5. Pulsa **↑ Carga inicial a Firebase**. Se crea `workspaces/vistahermosa` **únicamente si aún no existe**.
6. Verifica en Firebase Console la versión 1, y luego prueba una modificación desde la web. Confirma que aparezca versión 2 y que otro navegador con la misma cuenta vea el cambio mediante escucha en tiempo real.

## 3. Datos y formato

El dashboard usa un JSON completo con `schemaVersion: 1`, `operational`, `demand` y `months`. No se incorporan datos históricos privados dentro del código público. El respaldo completo disponible llega hasta noviembre 2026 y tiene discrepancias históricas de cierre documentadas; no inventar correcciones.

El estado compartido usa `workspaces/vistahermosa`. Cada modificación genera una **revisión secuencial**, el documento previo queda en `history`, y las transacciones cancelan cambios basados en versiones obsoletas. Cuando se detecta un conflicto, exporta el respaldo local antes de recuperar los datos de la nube. Evita cerrar el navegador mientras haya «Cambios sin confirmar».

## 4. Seguridad y límites

- La **configuración web de Firebase es pública**, pero no es una clave de servidor. Las reglas Firestore son la protección principal: **deben publicarse y probarse** antes de cargar datos.
- **No introducir RUT, nombres, diagnósticos, antecedentes clínicos ni fichas de pacientes**. Este proyecto está destinado exclusivamente a indicadores agregados y necesita autorización y evaluación de seguridad institucional antes de uso en producción.
- No incorporar JSON históricos, archivos `.env`, claves privadas ni backups a este repositorio público.
- El diseño guarda el estado en un solo documento y tiene límite de tamaño (aprox. 850 KB recomendado). Si supera este tamaño o el número de revisiones aumenta mucho, migrar a colecciones de documentos normalizadas y planificar retención de historial.
- Los niveles gratuitos de Firebase tienen límites, cuotas y posible facturación según la configuración, uso y servicios habilitados. Configura alertas de presupuesto si habilitas facturación.
- GitHub Pages despliega el HTML/JS. **No** ejecuta ni publica reglas de Firestore.

## 5. Archivos de este repositorio

- `index.html`: dashboard sin datos institucionales precargados; muestra pantalla de acceso.
- `firebase-sync.js`: inicio de sesión Firebase, consulta en tiempo real, escritura transaccional con detección de conflictos, exportación y restauración privada.
- `firestore.rules`: reglas que limitan el acceso a UID autorizados.
- `README.md`: esta guía.

**Estado:** Código en GitHub. La creación real de usuarios, base Firestore, publicación de reglas, permiso por UID e importación privada son pasos independientes pendientes de completar en Firebase Console.
