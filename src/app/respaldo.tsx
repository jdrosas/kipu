import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BackupError, createBackup, parseBackup, restoreBackup } from '@/backup';
import { withAlpha } from '@/color';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SCHEMA_VERSION } from '@/db';
import { showAlert } from '@/dialogs';
import { formatDate, todayISO } from '@/format';
import type { IconName } from '@/icons';
import { withoutLock } from '@/lock';
import { syncNotifications } from '@/reminders';
import { space, typography, useTheme } from '@/theme';

const MAX_BYTES = 25 * 1024 * 1024; // un respaldo real pesa unos pocos MB; esto evita leer archivos gigantes por error

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Tarjeta de una acción: círculo con el ícono (del color de la acción) + título, y debajo su texto y su botón.
function Action({ icon, title, color, children }: { icon: IconName; title: string; color: string; children: React.ReactNode }) {
  const c = useTheme();
  return (
    <Card elevated style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={[styles.circle, { backgroundColor: withAlpha(color, 0.134) }]}>
          <Ionicons name={icon} size={22} color={color} />
        </View>
        <Text style={[typography.heading, styles.cardTitle, { color: c.text }]} numberOfLines={2}>
          {title}
        </Text>
      </View>
      {children}
    </Card>
  );
}

export default function Respaldo() {
  const c = useTheme();
  const db = useSQLiteContext();
  const [busy, setBusy] = useState(false);

  async function exportBackup() {
    setBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        showAlert('No disponible', 'Este teléfono no permite compartir archivos desde Kipu.');
        return;
      }
      const json = await createBackup(db, SCHEMA_VERSION);
      const file = new File(Paths.cache, `kipu-respaldo-${todayISO()}.json`);
      file.create({ overwrite: true });
      await file.write(json);
      await withoutLock(() => Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Guardar respaldo de Kipu' }));
    } catch (e) {
      console.error('exportBackup', e);
      showAlert('No se pudo exportar', `Intenta de nuevo.\n\nDetalle: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function importBackup() {
    setBusy(true);
    try {
      const picked = await withoutLock(() => DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true }));
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (asset.size !== undefined && asset.size > MAX_BYTES) {
        throw new BackupError('El archivo es demasiado grande para ser un respaldo de Kipu.');
      }

      // Se lee y se valida TODO antes de tocar la base de datos.
      // ponytail: fetch en vez de File.text(): el selector copia a una carpeta de caché que el API File de
      // Expo Go rechaza ("Missing READ permission"); fetch lee rutas file:// en Android sin ese filtro.
      const text = await (await fetch(asset.uri)).text();
      const backup = parseBackup(text, SCHEMA_VERSION);
      const now = await db.getFirstAsync<{ accounts: number; transactions: number }>(
        'SELECT (SELECT COUNT(*) FROM accounts) AS accounts, (SELECT COUNT(*) FROM transactions) AS transactions',
      );
      const accounts = backup.tables.accounts.length;
      const transactions = backup.tables.transactions.length;
      const day = backup.exportedAt.slice(0, 10);
      const dated = /^\d{4}-\d{2}-\d{2}$/.test(day) ? `, exportado el ${formatDate(day)}` : '';

      const confirmed = await new Promise<boolean>((resolve) =>
        showAlert(
          '¿Reemplazar tus datos?',
          `El respaldo tiene ${plural(accounts, 'cuenta', 'cuentas')} y ${plural(transactions, 'movimiento', 'movimientos')}${dated}.\n\n` +
            `Ahora tienes ${plural(now?.accounts ?? 0, 'cuenta', 'cuentas')} y ${plural(now?.transactions ?? 0, 'movimiento', 'movimientos')}. ` +
            'Al continuar se reemplazarán por completo y no se puede deshacer.\n\n' +
            'Si no estás seguro, cancela y exporta primero un respaldo de lo que tienes ahora.',
          [
            { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Reemplazar mis datos', style: 'destructive', onPress: () => resolve(true) },
          ],
        ),
      );
      if (!confirmed) return;

      await restoreBackup(db, backup);
      await syncNotifications(db); // los pagos habituales del respaldo traen sus propias fechas: se reprograman los avisos
      showAlert('Respaldo importado', `Se cargaron ${plural(accounts, 'cuenta', 'cuentas')} y ${plural(transactions, 'movimiento', 'movimientos')}.`);
    } catch (e) {
      console.error('importBackup', e);
      showAlert(
        'No se pudo importar',
        e instanceof BackupError
          ? e.message
          : 'No se pudo leer el archivo o tiene datos que Kipu no puede aceptar. Tus datos actuales no se modificaron.\n\n' +
              // ponytail: el detalle técnico (sin datos del usuario) ayuda a diagnosticar fallos propios del dispositivo
              `Detalle: ${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[typography.body, { color: c.textMuted }]}>
        Tus datos viven solo en este teléfono. Si lo pierdes o desinstalas Kipu, se pierden. Haz un respaldo de vez en
        cuando y guárdalo fuera del teléfono.
      </Text>

      <Action icon="cloud-upload-outline" title="Exportar respaldo" color={c.primary}>
        <Text style={[typography.body, { color: c.textMuted }]}>
          Crea un archivo con tus cuentas, categorías, etiquetas y movimientos. Guárdalo en Drive, envíalo a tu correo o
          cópialo a tu computador. Contiene tu información financiera: compártelo solo con lugares de confianza.
        </Text>
        <Button label={busy ? 'Trabajando…' : 'Exportar respaldo'} onPress={exportBackup} disabled={busy} />
      </Action>

      <Action icon="cloud-download-outline" title="Importar respaldo" color={c.expense}>
        <Text style={[typography.body, { color: c.textMuted }]}>
          Reemplaza todos los datos de Kipu por los de un respaldo. Sirve si cambias de teléfono o reinstalas la app.
          Antes de continuar verás qué contiene el archivo y se te pedirá confirmación.
        </Text>
        <Button label={busy ? 'Trabajando…' : 'Importar respaldo'} onPress={importBackup} variant="danger" disabled={busy} />
      </Action>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.md, gap: space.md },
  card: { gap: space.md },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { flex: 1 },
});
