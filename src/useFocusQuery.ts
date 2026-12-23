import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';

// Ejecuta `query` y vuelve a ejecutarla cada vez que la pantalla recupera el foco (por ejemplo, al
// volver de un formulario). Devuelve `null` mientras carga. `query` debe ser estable (una función
// de módulo o un useCallback), si no se volvería a ejecutar en cada render.
export function useFocusQuery<T>(query: (db: SQLiteDatabase) => Promise<T>) {
  const db = useSQLiteContext();
  const [data, setData] = useState<T | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      query(db).then((d) => alive && setData(d));
      return () => {
        alive = false;
      };
    }, [db, query]),
  );

  return data;
}
