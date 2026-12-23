# Kipu

App personal para llevar tus gastos e ingresos. **Sin anuncios, sin cuentas y sin conexión**: todos los datos viven
solo en el teléfono (SQLite) y la app ni siquiera pide el permiso de Internet.

El nombre viene del *quipu* inca, el sistema de cuerdas con nudos que se usaba para llevar las cuentas.

## Qué hace

- **Cuentas, categorías y etiquetas** con color e ícono. Los saldos se calculan, nunca se guardan.
- **Movimientos**: gastos, ingresos y transferencias entre cuentas, con fecha, comentario y etiquetas.
- **Filtros y búsqueda** por texto, mes, tipo, cuenta, categoría y etiqueta, con el total del resultado.
- **Gráficos**: ingresos contra gastos por mes, y gastos o ingresos por categoría (mes, año o todo).
- **Pagos habituales y recordatorios** con avisos a las 9:00; lo vencido aparece como «Pendientes» en Inicio.
- **Respaldo** en un archivo JSON legible, para exportar e importar (cambio de teléfono, reinstalación).
- Moneda única: COP, sin decimales. Idioma: español. Tema claro y oscuro automático.

## Tecnología

Expo SDK 58 · React Native 0.88 · TypeScript · Expo Router · `expo-sqlite`. Pocas dependencias a propósito
(la app debe ser ligera y rápida): gráficos propios con `react-native-svg` solo para la dona.

## Ejecutar en desarrollo

```bash
npm install
npx expo start        # escanea el QR con Expo Go (Android)
npx tsc --noEmit      # tipos
npx expo lint         # lint
```

## Generar el APK (instalable)

Se compila en la nube con [EAS Build](https://docs.expo.dev/build/introduction/) (necesita una cuenta gratuita de Expo):

```bash
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

El perfil `preview` (ver `eas.json`) produce un `.apk`. La compilación usa solo la arquitectura `arm64-v8a`,
minifica el código, reduce recursos y desactiva GIF/WebP (ver `app.json`).

Cada versión se publica como *Release* en GitHub (el `.apk` va como archivo adjunto, nunca dentro del código):
https://github.com/jdrosas/kipu/releases. Para actualizar encima de una versión instalada hace falta la misma
firma (la guarda EAS) y un número de versión mayor (`autoIncrement` en `eas.json`).
Guarda una copia de la keystore con `npx eas-cli credentials` **fuera** del repositorio.

> La app instalada **no comparte datos con Expo Go**: guarda su propia base. Para pasar tus datos, exporta un
> respaldo desde la app de Expo Go (Ajustes → Respaldo) e impórtalo en la app instalada.

## Respaldo y migración desde Money Manager

- **Ajustes → Respaldo** exporta e importa un JSON. Al importar se valida todo antes de tocar la base y los
  datos se reemplazan en una sola transacción: si algo falla, no cambia nada.
- `scripts/mmbackup_a_kipu.py` convierte un respaldo de la app *Money Manager* (`.mmbackup`) en un respaldo de Kipu:

  ```bash
  python -I scripts/mmbackup_a_kipu.py MoneyManager_XXXX.mmbackup
  ```

  El resultado contiene tus finanzas en texto claro: bórralo cuando termines.

## Estructura

```
src/app/          pantallas (Expo Router: un archivo = una ruta)
src/components/   piezas reutilizables
src/db.ts         esquema y migraciones (PRAGMA user_version)
src/*.ts          consultas y lógica (transactions, accounts, stats, schedules, backup…)
assets/branding/  fuentes SVG del logo (los PNG de assets/images salen de aquí)
scripts/          utilidades de línea de comandos
```

Las migraciones de base de datos nunca se editan una vez publicadas: los cambios van al final de `MIGRATIONS`.
