# Telesalud · Centro de Control

Dashboard de gestión institucional para indicadores **agregados**. Interfaz pública vacía; los registros se almacenan en un proyecto privado Supabase del administrador, con autenticación y políticas RLS. **No subir RUT, nombres ni fichas clínicas**.

## Publicar gratuitamente esta web

1. Abrir [Settings → Pages](https://github.com/fabiancorrear/telesalud-centro-control/settings/pages) de este repositorio.
2. En **Build and deployment**, seleccionar **Deploy from a branch**.
3. Configurar rama **main** y carpeta **/(root)**, luego pulsar **Save**.
4. Cuando GitHub Pages termine de publicar, acceder a https://fabiancorrear.github.io/telesalud-centro-control/ .

## Activar base de datos y sincronización entre dispositivos

1. Crear un proyecto en [Supabase](https://supabase.com/dashboard) (puede tener límites de plan gratuito).
2. **No publicar** el archivo `supabase-schema.sql` ni el respaldo `respaldo-inicial-privado-2026-11.json`; ambos se entregaron por separado al propietario.
3. Ejecutar `supabase-schema.sql` desde el **SQL Editor** de Supabase.
4. Configurar **Authentication → Providers → Email** y el flujo de verificación de correo. Activar MFA si está disponible.
5. Abrir la página, pulsar **Configurar nube**, pegar la **Project URL** de Supabase y **anon/publishable key** (son públicas; **nunca** usar `service_role` o `secret`).
6. Registrarse, confirmar correo y acceder.
7. Desde la página, pulsar **Restaurar respaldo completo**, seleccionar `respaldo-inicial-privado-2026-11.json` y después **Subir mis datos locales** para crear el primer registro en Supabase.
8. En otro dispositivo, abrir la URL pública, configurar **la misma** URL/clave pública de Supabase, iniciar sesión con **la misma cuenta** y pulsar **Cargar datos de la nube** si no se cargan automáticamente.
9. Descargar y guardar respaldos JSON periódicos fuera del repositorio público.

### Limitaciones conocidas

- Hasta conectar Supabase y cargar el respaldo privado, la web no contiene cifras reales.
- El almacenamiento y los cambios se sincronizan únicamente después de que Supabase confirme los guardados.
- Si hay conflicto entre dos dispositivos, se detiene la sincronización automática hasta resolverlo. Exportar respaldo antes de reemplazar la nube.
- Una base gratuita puede suspenderse por inactividad o llegar a límites de cuota; no equivale a garantía de disponibilidad o recuperación.
- El histórico de identificación de usuarios que se conoce llega al **03-11-2026**; no se inventaron cifras posteriores.
- Los totales por estamento y totales reportados pueden tener discrepancias y se conservan por separado para fines de auditoría.
- No almacenar información sensible de pacientes en esta aplicación sin una evaluación formal de seguridad, privacidad y cumplimiento institucional.
