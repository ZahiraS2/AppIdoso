import { useEffect } from 'react';
import { Alert } from 'react-native';

import { supabase } from './supabase';

/**
 * Mostra um alerta na tela quando uma queda é registrada e o responsável está com o app aberto.
 * Funciona no Expo Go (não depende de push). O RLS garante que só chegam quedas
 * de idosos dos quais o usuário é responsável.
 */
export function useAlertasQueda(ativo: boolean) {
  useEffect(() => {
    if (!ativo) return;

    const canal = supabase
      .channel('alertas-queda')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'quedas' },
        async (payload) => {
          const queda = payload.new as { idoso_id: string; simulada: boolean };

          const { data } = await supabase
            .from('elders')
            .select('name')
            .eq('id', queda.idoso_id)
            .single();

          Alert.alert(
            queda.simulada ? 'Alerta de queda (simulado)' : '⚠️ Possível queda detectada',
            `${data?.name ?? 'Um idoso'} pode ter caído. Verifique agora.`,
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [ativo]);
}
